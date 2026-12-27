// app/poker/lib/server/stage-manager.ts

import type { PokerGameDocument } from '../../models/poker-game';
import { PokerGame } from '../../models/poker-game';
import { GameStage, StageStatus, type Player } from '../../definitions/poker';
import { POKER_GAME_CONFIG } from '../../config/poker-constants';
import { ensureCommunalCardsComplete, initializeDeck } from './poker-dealer';
import { determineWinner } from '../../utils/poker';
import { awardPotToWinners, savePlayerBalances } from './poker-game-flow';
import { randomBytes } from 'crypto';
import { ActionHistoryType } from '../../definitions/action-history';
import { getActivePlayers, getPlayersWhoCanAct } from '../../utils/player-helpers';
import { StageValidators } from './stage-validators';
import { TurnManager } from '../turn/turn-manager';
import type { ValidationResult } from '../../definitions/validation';

// Cancellable safety-reset timers keyed by gameId
const pendingResetTimers = new Map<string, NodeJS.Timeout>();
// Guard against concurrent resetGameForNextRound calls (client signal + safety timer)
const resetInProgress = new Set<string>();

function applyRoundResetFields(game: PokerGameDocument, clearCards = true): void {
  if (clearCards) game.winner = undefined;
  game.stage = 0;
  if (clearCards) game.communalCards = [];
  game.playerBets = new Array(game.players.length).fill(0);
  game.currentPlayerIndex = 0;
  game.actionHistory = [];
  game.pot = [];
  game.pots = [];
  game.deck = initializeDeck();
  game.stages = [];
  game.lockTime = undefined;
  game.stageStatus = undefined;
  game.stageCompletionChecks = undefined;
}

function markRoundResetModified(game: PokerGameDocument, full = false): void {
  game.markModified('winner');
  game.markModified('stage');
  game.markModified('communalCards');
  game.markModified('playerBets');
  game.markModified('pot');
  game.markModified('pots');
  game.markModified('actionHistory');
  game.markModified('players');
  game.markModified('stageStatus');
  game.markModified('stageCompletionChecks');
  if (full) {
    game.markModified('currentPlayerIndex');
    game.markModified('deck');
    game.markModified('stages');
  }
}

/**
 * StageManager - Single source of truth for stage lifecycle
 *
 * Responsibilities:
 * - Track stage status (NOT_STARTED, ENTERING, ACTIVE, COMPLETING, COMPLETE)
 * - Enforce stage completion before advancement
 * - Coordinate server/client timing
 * - Handle auto-advancement for all-in scenarios
 * - Validate stage transitions
 */
export class StageManager {
  /**
   * Validate that current stage can be exited
   * Logs validation errors and warnings
   */
  static validateStageExit(game: PokerGameDocument): ValidationResult {
    const validation = StageValidators.validateCanExitStage(game);

    if (!validation.valid) {
      console.error('[StageManager] Stage exit validation FAILED:', validation.errors);
    }

    if (validation.warnings.length > 0) {
      console.warn('[StageManager] Stage exit warnings:', validation.warnings);
    }

    return validation;
  }

  /**
   * Validate that target stage can be entered
   * Logs validation errors and warnings
   */
  static validateStageEntry(game: PokerGameDocument, targetStage: number): ValidationResult {
    const validation = StageValidators.validateCanEnterStage(game, targetStage);

    if (!validation.valid) {
      console.error('[StageManager] Stage entry validation FAILED:', validation.errors);
    }

    if (validation.warnings.length > 0) {
      console.warn('[StageManager] Stage entry warnings:', validation.warnings);
    }

    return validation;
  }

  /**
   * Validate betting round completion using TurnManager
   */
  static validateBettingRound(game: PokerGameDocument): ValidationResult {
    const validation = TurnManager.validateBettingRoundComplete(game);

    if (!validation.valid) {
      console.warn('[StageManager] Betting round validation failed:', validation.errors);
    }

    return validation;
  }

  /**
   * Initialize stage completion tracking
   */
  static initStageTracking(game: PokerGameDocument): void {
    if (!game.stageStatus) {
      game.stageStatus = StageStatus.ACTIVE;
    }
    if (!game.stageCompletionChecks) {
      game.stageCompletionChecks = {
        bettingComplete: false,
        cardsDealt: game.stage === GameStage.Preflop, // Hole cards dealt in preflop
        notificationsSent: false,
      };
    }
    game.markModified('stageStatus');
    game.markModified('stageCompletionChecks');
  }

  /**
   * Check if current stage betting round is complete
   */
  static isBettingComplete(game: PokerGameDocument): boolean {
    const activePlayers = getActivePlayers(game.players);

    // Get players who can still act (not folded, not all-in)
    const playersWhoCanAct = getPlayersWhoCanAct(game.players);

    // If no one can act, betting is complete
    if (playersWhoCanAct.length === 0) {
      return true;
    }

    // If only one player can act, check if all bets are equal
    if (playersWhoCanAct.length === 1) {
      const activePlayerBets = activePlayers.map((p: Player) => {
        const idx = game.players.findIndex((player: Player) => player.id === p.id);
        return game.playerBets[idx] || 0;
      });

      const allBetsEqual = activePlayerBets.length > 0 &&
        activePlayerBets.every((bet: number) => bet === activePlayerBets[0]);

      if (allBetsEqual) {
        return true;
      }
    }

    // Check if we've wrapped around to the betting start position
    // This will be expanded with proper betting round tracking
    // For now, rely on the calling code to determine this

    return false;
  }

  /**
   * Mark current stage as complete
   * Sets stage status to COMPLETING and tracks completion checks
   */
  static completeStage(game: PokerGameDocument): void {

    this.initStageTracking(game);

    game.stageStatus = StageStatus.COMPLETING;
    if (game.stageCompletionChecks) {
      game.stageCompletionChecks.bettingComplete = true;
    }

    game.markModified('stageStatus');
    game.markModified('stageCompletionChecks');
  }

  /**
   * Check if stage is fully complete and ready to advance
   */
  static isStageReadyToAdvance(game: PokerGameDocument): boolean {
    if (!game.stageCompletionChecks) {
      return false;
    }

    const { bettingComplete, cardsDealt, notificationsSent } = game.stageCompletionChecks;

    // All checks must be complete
    return bettingComplete && cardsDealt && notificationsSent;
  }

  /**
   * Determine what should happen next based on game state
   */
  static getNextAction(game: PokerGameDocument): 'advance' | 'auto-advance' | 'end-game' | 'continue-betting' {
    // If stage isn't complete, continue betting
    if (game.stageStatus !== StageStatus.COMPLETING && game.stageStatus !== StageStatus.COMPLETE) {
      return 'continue-betting';
    }

    // If at Showdown, game should end (after showdown completes)
    if (game.stage === GameStage.Showdown) {
      return 'end-game';
    }

    // If at River, advance to Showdown
    if (game.stage === GameStage.River) {
      return 'advance';
    }

    // Check if we should auto-advance (all players all-in)
    if (this.shouldAutoAdvance(game)) {
      return 'auto-advance';
    }

    // Normal advancement to next stage
    return 'advance';
  }

  /**
   * Check if we should auto-advance (all active players are all-in)
   */
  static shouldAutoAdvance(game: PokerGameDocument): boolean {
    const activePlayers = getActivePlayers(game.players);
    const playersWithChips = activePlayers.filter((p: Player) => !p.isAllIn && p.chipCount > 0);

    const shouldAuto = playersWithChips.length === 0;

    return shouldAuto;
  }

  /**
   * End the game and determine winner
   */
  static async endGame(game: PokerGameDocument): Promise<void> {

    const { PokerSocketEmitter } = await import('@/app/games/lib/utils/socket-helper');

    // Determine winner from active players only (exclude folded players)
    const activePlayers = getActivePlayers(game.players);

    // Ensure we have all 5 communal cards for Showdown.
    // When only one player remains (others left/folded), communal cards are irrelevant
    // but determineWinner still needs them, so fill silently.
    if (game.communalCards.length < 5) {
      if (activePlayers.length > 1) {
        console.error(`[Dealer] Missing communal cards at showdown: ${game.communalCards.length} / 5 — dealing ${5 - game.communalCards.length} more`);
      }
      ensureCommunalCardsComplete(game.deck, game.communalCards, 5);
      game.markModified('deck');
      game.markModified('communalCards');
    }

    const winnerInfo = determineWinner(
      activePlayers.map((p: Player) => ({
        id: p.id,
        username: p.username,
        hand: p.hand,
      })),
      game.communalCards
    );

    game.winner = winnerInfo;
    awardPotToWinners(game, winnerInfo);
    game.markModified('players'); // Mark players array as modified so Mongoose saves chip count changes

    // Clear pot after distribution
    game.pot = [];
    game.pots = [];
    game.markModified('pot');
    game.markModified('pots');

    // Save player balances
    await savePlayerBalances(game.players);

    // Clear currentPlayerIndex to remove white border (round is complete, no more turns)
    game.currentPlayerIndex = -1;
    game.markModified('currentPlayerIndex');

    // Add action history for game end (for UI display only, not notifications)
    game.actionHistory.push({
      id: randomBytes(8).toString('hex'),
      timestamp: new Date(),
      stage: game.stage,
      actionType: ActionHistoryType.GAME_ENDED,
      winnerId: winnerInfo.winnerId,
      winnerName: winnerInfo.winnerName,
      handRank: winnerInfo.handRank,
      isTie: winnerInfo.isTie,
      tiedPlayers: winnerInfo.tiedPlayers,
    });
    game.markModified('actionHistory');

    await game.save();

    // Emit state update FIRST to show hands and pot distribution
    // This allows clients to see the final hands while winner notification displays
    await PokerSocketEmitter.emitStateUpdate(game);


    // Emit winner notification (event-based)
    // Note: This is called after Showdown stage notification completes,
    // ensuring all previous action notifications have finished displaying
    if (winnerInfo.isTie) {
      await PokerSocketEmitter.emitNotification({
        notificationType: 'game_tied',
        category: 'info',
        isTie: true,
        tiedPlayers: winnerInfo.tiedPlayers,
      });
    } else {
      await PokerSocketEmitter.emitNotification({
        notificationType: 'winner_determined',
        category: 'info',
        winnerId: winnerInfo.winnerId,
        winnerName: winnerInfo.winnerName,
        handRank: winnerInfo.handRank,
      });
    }

    const gameId = String(game._id);
    StageManager.scheduleSafetyReset(gameId);
  }

  /**
   * Schedule a server-side safety reset after winner notification duration.
   * Called by both endGame (normal path) and fold-handler (fold-win path) so that
   * the game resets even if the client never sends POKER_WINNER_NOTIFICATION_COMPLETE.
   * The timer is tracked in pendingResetTimers so resetGameForNextRound can cancel it
   * when the client signals first, eliminating any double-reset race.
   */
  static scheduleSafetyReset(gameId: string): void {
    const resetDelay = POKER_GAME_CONFIG.WINNER_NOTIFICATION_DURATION_MS + 2000;
    const timerId = setTimeout(async () => {
      pendingResetTimers.delete(gameId);
      try {
        const freshGame = await PokerGame.findById(gameId);
        if (!freshGame?.winner) return; // already reset by client signal
        if (freshGame.players.length >= 2) {
          await StageManager.resetGameForNextRound(freshGame);
        } else {
          // Fewer than 2 players remain — reset cleanly without StaleGameModal
          const { resetSingletonGame } = await import('../game/singleton-game');
          const { PokerSocketEmitter } = await import('@/app/games/lib/utils/socket-helper');
          const resetGame = await resetSingletonGame(gameId);
          await PokerSocketEmitter.emitStateUpdate(resetGame);
        }
      } catch (err) {
        console.error('[StageManager] Safety reset failed:', err);
      }
    }, resetDelay);
    pendingResetTimers.set(gameId, timerId);
  }

  /**
   * Reset game state after End stage
   * All cleanup and reset logic lives here
   */
  static async resetGameForNextRound(game: PokerGameDocument): Promise<void> {
    const gameId = String(game._id);
    if (resetInProgress.has(gameId)) return;
    resetInProgress.add(gameId);

    try {
    // Cancel the safety reset timer — client signal arrived first
    const pendingTimer = pendingResetTimers.get(gameId);
    if (pendingTimer) {
      clearTimeout(pendingTimer);
      pendingResetTimers.delete(gameId);
    }

    const { PokerSocketEmitter } = await import('@/app/games/lib/utils/socket-helper');
    const { POKER_GAME_CONFIG } = await import('../../config/poker-constants');

    // ADVANCE DEALER BUTTON FIRST (before reset) - standard poker rules
    // Use findByIdAndUpdate to avoid VersionError from concurrent saves between fetch and here
    const newDealerPos = ((game.dealerButtonPosition || 0) + 1) % game.players.length;
    await PokerGame.findByIdAndUpdate(gameId, {
      $set: { dealerButtonPosition: newDealerPos, locked: false },
    });

    // Process any queued players now that the game is unlocked
    try {
      const { processQueuedPlayers } = await import('../actions/poker-game-controller');
      await processQueuedPlayers(String(game._id));
    } catch (queueError) {
      console.error('[StageManager] Failed to process queued players:', queueError);
      // Don't fail game completion if queue processing fails
    }

    // Clear any existing action timer (game ended)
    try {
      const { clearActionTimer } = await import('../timers/poker-timer-controller');
      const gameId = String(game._id);
      await clearActionTimer(gameId);
    } catch (timerError) {
      console.error('[StageManager] Failed to clear timer:', timerError);
      // Don't fail game completion if timer clear fails
    }

    // Reset game for next round - refetch to get latest version after save
    let gameToReset = await PokerGame.findById(game._id);
    if (gameToReset) {
      // Keep winner, communalCards, and player hands in DB through the countdown so clients
      // can display them until the winner message dismisses. They're cleared in initializeGameAtLock.
      applyRoundResetFields(gameToReset, false);

      // Remove players with insufficient balance or who are away
      const { BIG_BLIND } = POKER_GAME_CONFIG;
      const playersBeforeRemoval = gameToReset.players.length;

      // Reset player state for next game BEFORE filtering
      gameToReset.players = gameToReset.players.map((p: Player) => ({
        ...p,
        // hand kept as-is — cleared when game locks so cards remain visible during countdown
        folded: false,
        isAllIn: false,       // explicit false so the field is present in JSON (not omitted like undefined)
        allInAmount: undefined,
        // IMPORTANT: Keep existing chipCount - balances persist across games
      }));

      // Filter out players who can't afford the big blind or are away (navigated away from /poker route)
      gameToReset.players = gameToReset.players.filter((p: Player) => {
        // Check chip count first (applies to all players including AI)
        if (p.chipCount < BIG_BLIND) {
          return false;
        }
        // Don't check away status for AI players
        if (p.isAI) {
          return true;
        }
        if (p.isAway) {
          return false;
        }
        return true;
      });

      const playersRemoved = playersBeforeRemoval - gameToReset.players.length;
      if (playersRemoved > 0) {

        // Adjust dealer button position if it's now out of range
        if (gameToReset.players.length > 0 && gameToReset.dealerButtonPosition >= gameToReset.players.length) {
          gameToReset.dealerButtonPosition = gameToReset.dealerButtonPosition % gameToReset.players.length;
          gameToReset.markModified('dealerButtonPosition');
        }

        // Save and emit granular player_left events so clients see removed players immediately
        gameToReset.markModified('players');
        await gameToReset.save();

        // Emit player_left for each removed player (granular update)
        for (let i = 0; i < playersBeforeRemoval; i++) {
          const removedPlayer = game.players[i];
          const stillInGame = gameToReset.players.some((p: Player) => p.id === removedPlayer.id);
          if (!stillInGame) {
            await PokerSocketEmitter.emitPlayerLeft({
              playerId: removedPlayer.id,
              players: gameToReset.players,
              playerCount: gameToReset.players.length,
              gameReset: false,
              actionHistory: gameToReset.actionHistory || [],
            });
          }
        }

      }

      // Emit final dealer button position after player filter may have adjusted it
      await PokerSocketEmitter.emitDealerButtonMoved({
        dealerButtonPosition: gameToReset.dealerButtonPosition,
      });

      // Check if we have enough players to continue (need at least 2)
      if (gameToReset.players.length < 2) {

        // Reset AI player chip count to 100 when all other players leave
        gameToReset.players = gameToReset.players.map((p: Player) => {
          if (p.isAI) {
            return {
              ...p,
              chipCount: POKER_GAME_CONFIG.DEFAULT_STARTING_CHIPS, // Reset to 100
            };
          }
          return p;
        });

        // Reset dealer button to 0 when only AI remains
        gameToReset.dealerButtonPosition = 0;
        gameToReset.markModified('dealerButtonPosition');

        // Unlock the game and save
        gameToReset.locked = false;

        markRoundResetModified(gameToReset);
        await gameToReset.save();

        // Process any queued players now that the game is unlocked
        try {
          const { processQueuedPlayers } = await import('../actions/poker-game-controller');
          await processQueuedPlayers(String(gameToReset._id));
        } catch (queueError) {
          console.error('[StageManager] Failed to process queued players:', queueError);
          // Don't fail game completion if queue processing fails
        }

        // Cancel any pending notifications on clients
        await PokerSocketEmitter.emitNotificationCanceled();

        // Emit full state update to sync all reset fields (communalCards, pot, hands, etc.)
        // This ensures clients clear all game state when restart is cancelled
        await PokerSocketEmitter.emitStateUpdate(gameToReset);

        return; // Exit early - no restart
      }

      // Check if any human players remain and are connected - if not, reset without restarting
      // isAway may not yet be set when a player just disconnected (race condition), so also
      // check actual socket connectivity to catch disconnected-but-not-marked-away players.
      const { isPlayerConnected } = await import('@/app/games/lib/utils/socket-helper');
      // Use socket connectivity as the source of truth — isAway can be stale for
      // a player who reconnected before their socket disconnect event fired.
      const humanCount = gameToReset.players.filter(
        (p: Player) => !p.isAI && isPlayerConnected(p.id, p.username)
      ).length;
      if (humanCount === 0) {
        // Reset AI chips and unlock; don't restart the game
        // Human chip counts are intentionally left as-is — they reload from PokerBalance on rejoin
        gameToReset.players = gameToReset.players.map((p: Player) => ({
          ...p,
          chipCount: p.isAI ? POKER_GAME_CONFIG.DEFAULT_STARTING_CHIPS : p.chipCount,
        }));
        gameToReset.dealerButtonPosition = 0;
        gameToReset.markModified('dealerButtonPosition');
        gameToReset.locked = false;
        markRoundResetModified(gameToReset);
        await gameToReset.save();
        await PokerSocketEmitter.emitNotificationCanceled();
        await PokerSocketEmitter.emitStateUpdate(gameToReset);
        return;
      }

      markRoundResetModified(gameToReset, true);

      // Retry save with version conflict handling
      let saveAttempts = 0;
      const MAX_SAVE_ATTEMPTS = 3;
      let savedGame = null;

      while (saveAttempts < MAX_SAVE_ATTEMPTS) {
        try {
          await gameToReset.save();
          savedGame = gameToReset;
          break;
        } catch (error: unknown) {
          saveAttempts++;
          if (error instanceof Error && error.name === 'VersionError' && saveAttempts < MAX_SAVE_ATTEMPTS) {
            // Refetch the document with latest version
            const freshGame = await PokerGame.findById(gameToReset._id);
            if (freshGame) {
              // Reapply all the reset changes to the fresh document
              applyRoundResetFields(freshGame, false);
              freshGame.players = gameToReset.players; // Keep the filtered players
              markRoundResetModified(freshGame, true);
              gameToReset = freshGame;
            } else {
              throw new Error('Game not found during retry');
            }
          } else {
            throw error;
          }
        }
      }

      if (!savedGame) {
        throw new Error('Failed to save game after retries');
      }

      // Emit full state update to sync all reset fields with clients
      // This ensures clients clear communal cards, hands, pot, etc. BEFORE game_starting notification
      await PokerSocketEmitter.emitStateUpdate(savedGame);

      // Auto-start for any number of human players — the "Leave after game" and "Sit out"
      // buttons provide exit paths without requiring a manual Play click between rounds.
      const { queueGameStartingNotification } = await import('../notifications/notification-queue-manager');
      await queueGameStartingNotification(gameId);
    }
    } finally {
      resetInProgress.delete(gameId);
    }
  }
}
