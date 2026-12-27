// app/lib/server/poker/game-lock-manager.ts

import { PokerGame } from '@/app/games/poker/lib/models/poker-game';
import type { Player } from '@/app/games/poker/lib/definitions/poker';
import { initializeBets } from '@/app/games/poker/lib/utils/betting-helpers';
import { withRetry } from '@/app/games/lib/utils/retry';
import { POKER_RETRY_CONFIG } from '@/app/games/poker/lib/config/poker-constants';
import { acquireGameLock } from './game-lock-utils';
import { logGameStartedAction } from '@/app/games/poker/lib/utils/action-history-helpers';

// Store timeout references for cancellation
const lockTimers = new Map<string, NodeJS.Timeout>();

// Store restart timer references for cancellation (used during game restart flow)
const restartTimers = new Map<string, NodeJS.Timeout>();

/**
 * Initialize game when it's locked (2+ players ready to play)
 * Uses distributed locking to prevent race conditions with manual "Start Now" clicks
 */
async function initializeGameAtLock(gameId: string): Promise<void> {
  try {
    await withRetry(async () => {
      // ATOMIC LOCK ACQUISITION
      const gameToLock = await acquireGameLock(gameId);

      try {
        // Check if game is already locked - if so, operation already succeeded (idempotent)
        if (gameToLock.locked) {
          gameToLock.processing = false;
          await gameToLock.save();
          return;
        }

        // CRITICAL: Check if we have enough players before locking
        // A player may have left during the countdown timer, so we need to verify
        if (gameToLock.players.length < 2) {
          gameToLock.processing = false;
          gameToLock.lockTime = undefined; // Clear lock time since we're not locking
          await gameToLock.save();

          const { PokerSocketEmitter } = await import('@/app/games/lib/utils/socket-helper');
          // Cancel any active game_starting countdown on clients — the lock attempt raced
          // with a player leaving, so manageLockTimerAfterRemoval may not have cleared it yet.
          await PokerSocketEmitter.emitNotificationCanceled();
          await PokerSocketEmitter.emitStateUpdate(gameToLock);

          return;
        }

        gameToLock.locked = true;
        gameToLock.lockedAt = new Date();
        gameToLock.lockTime = undefined; // Clear lock time since we're locking now
        gameToLock.stage = 0; // Preflop
        gameToLock.playerBets = initializeBets(gameToLock.players.length);

        // Clear previous round's cards now that the new round is starting.
        // These were kept alive through the countdown so clients could display them.
        gameToLock.winner = undefined;
        gameToLock.markModified('winner');
        gameToLock.communalCards = [];
        gameToLock.markModified('communalCards');
        gameToLock.players = gameToLock.players.map((p: Player) => ({ ...p, hand: [] }));
        gameToLock.markModified('players');

        // Initialize dealer button position if not set (first hand starts at position 0)
        if (gameToLock.dealerButtonPosition === undefined) {
          gameToLock.dealerButtonPosition = 0;
          gameToLock.markModified('dealerButtonPosition');
        }
        const buttonPosition = gameToLock.dealerButtonPosition;
        const isHeadsUp = gameToLock.players.length === 2;

        // Add action history for game start
        logGameStartedAction(gameToLock);

        // Players start with empty hands - cards will be dealt after first blind betting round

        // Release lock before save
        gameToLock.processing = false;
        await gameToLock.save();

        // Migrate players from old chips array format if needed
        const { getChipTotal } = await import('@/app/games/poker/lib/utils/poker');
        let migrationNeeded = false;
        type LegacyPlayer = typeof gameToLock.players[number] & { chips?: import('../../definitions/poker').Chip[] };
        for (const player of gameToLock.players) {
          const legacyPlayer = player as LegacyPlayer;
          if (legacyPlayer.chips && Array.isArray(legacyPlayer.chips)) {
            const oldChipTotal = getChipTotal(legacyPlayer.chips);
            player.chipCount = oldChipTotal;
            delete legacyPlayer.chips;
            migrationNeeded = true;
          } else if (typeof player.chipCount !== 'number') {
            // No chipCount set, default to starting chips
            const { POKER_GAME_CONFIG } = await import('@/app/games/poker/lib/config/poker-constants');
            player.chipCount = POKER_GAME_CONFIG.DEFAULT_STARTING_CHIPS;
            migrationNeeded = true;
          }
        }
        if (migrationNeeded) {
          gameToLock.markModified('players');
          await gameToLock.save();
        }

        // Validate players have enough chips before placing blinds
        const { PokerSocketEmitter } = await import('@/app/games/lib/utils/socket-helper');
        const { getBlindConfig } = await import('../actions/blinds-manager');
        const { smallBlind, bigBlind } = getBlindConfig();

        // Calculate which players will post blinds based on button position (already declared above)
        const smallBlindPos = isHeadsUp ? buttonPosition : (buttonPosition + 1) % gameToLock.players.length;
        const bigBlindPos = isHeadsUp ? (buttonPosition + 1) % gameToLock.players.length : (buttonPosition + 2) % gameToLock.players.length;

        const smallBlindPlayerChips = gameToLock.players[smallBlindPos]?.chipCount || 0;
        const bigBlindPlayerChips = gameToLock.players[bigBlindPos]?.chipCount || 0;

        // Players need at least SOME chips to post blinds (can go all-in with less than blind amount)
        if (smallBlindPlayerChips === 0 || bigBlindPlayerChips === 0) {
          // At least one player has no chips at all - can't start game
          console.error(`[Auto Lock] Player with zero chips - SB Player ${smallBlindPos}: ${smallBlindPlayerChips}, BB Player ${bigBlindPos}: ${bigBlindPlayerChips}`);

          // Unlock game and release lock
          gameToLock.locked = false;
          gameToLock.processing = false;
          await gameToLock.save();

          throw new Error(`Cannot start game - players have zero chips`);
        }

        // Calculate initial current player index for first-to-act
        // Betting cycle will use this to determine who acts first
        const initialPosition = gameToLock.players.length === 2
          ? buttonPosition  // Heads-up: button (small blind) acts first preflop
          : (bigBlindPos + 1) % gameToLock.players.length;  // 3+: player after big blind (UTG)

        gameToLock.currentPlayerIndex = initialPosition;
        gameToLock.markModified('currentPlayerIndex');

        await gameToLock.save();

        // Emit game locked event
        // NOTE: pot and playerBets are intentionally omitted here as they're empty at lock time.
        // Blinds will be posted via step flow and synced via blind notifications + state updates.
        await PokerSocketEmitter.emitGameLocked({
          locked: true,
          stage: gameToLock.stage,
          players: gameToLock.players,
          currentPlayerIndex: gameToLock.currentPlayerIndex,
          lockTime: undefined,
          actionHistory: gameToLock.actionHistory,
        });


        const { startStepFlow } = await import('../flow/step-orchestrator');
        await startStepFlow(gameId);
      } catch (error) {
        // Release lock on error — also clear `locked` in case startStepFlow threw after it was persisted
        await PokerGame.findByIdAndUpdate(gameId, { locked: false, processing: false });
        throw error;
      }
    }, POKER_RETRY_CONFIG);
  } catch (error) {
    console.error('[Auto Lock] Error auto-locking game:', error);
  }
}

/**
 * Schedule auto-lock when second player joins
 * Game will lock after 10 seconds to allow more players to join
 */
export function scheduleGameLock(gameId: string, lockTime: Date): void {
  // Cancel any existing timer for this game
  cancelGameLock(gameId);

  const delay = lockTime.getTime() - Date.now();

  const timeoutId = setTimeout(async () => {
    lockTimers.delete(gameId); // Clean up reference after execution
    await initializeGameAtLock(gameId);
  }, delay);

  // Store timeout reference for cancellation
  lockTimers.set(gameId, timeoutId);
}

/**
 * Cancel a scheduled game lock
 * Called when a player leaves and player count drops below 2
 */
export function cancelGameLock(gameId: string): void {
  const timeoutId = lockTimers.get(gameId);
  if (timeoutId) {
    clearTimeout(timeoutId);
    lockTimers.delete(gameId);
  }
}

/**
 * Check if game should start lock timer (2 players joined)
 */
export function shouldStartLockTimer(playerCount: number, hasLockTime: boolean): boolean {
  return playerCount === 2 && !hasLockTime;
}

/**
 * Schedule auto-lock after game restart countdown
 * This creates a cancellable timer for the restart flow
 */
export function scheduleGameRestart(gameId: string, delayMs: number): void {
  // Cancel any existing restart timer for this game
  cancelGameRestart(gameId);

  const timeoutId = setTimeout(async () => {
    restartTimers.delete(gameId); // Clean up reference after execution


    // Automatically lock and start the game using internal function (bypasses auth)
    const { lockGameInternal } = await import('./lock-game-internal');
    await lockGameInternal(gameId);
  }, delayMs);

  // Store timeout reference for cancellation
  restartTimers.set(gameId, timeoutId);
}

/**
 * Cancel a scheduled game restart
 * Called when a player leaves during the restart countdown
 */
export function cancelGameRestart(gameId: string): void {
  const timeoutId = restartTimers.get(gameId);
  if (timeoutId) {
    clearTimeout(timeoutId);
    restartTimers.delete(gameId);
  }
}
