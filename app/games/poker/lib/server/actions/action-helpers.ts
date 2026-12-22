// app/games/poker/lib/server/actions/action-helpers.ts
// Shared action finalization logic for player actions (bet, fold, etc.)

import { POKER_TIMERS } from '@/app/games/poker/lib/config/poker-constants';
import { PokerSocketEmitter } from '@/app/games/lib/utils/socket-helper';
import type { PokerGameDocument } from '@/app/games/poker/lib/models/poker-game';

/**
 * Clear action timer from game object and cancel server-side setTimeout.
 * Uses clearActionTimer for an atomic DB $unset so a stale setTimeout callback
 * that fires before game.save() completes sees no timer and returns early.
 */
export async function clearGameTimer(game: PokerGameDocument, gameId: string): Promise<void> {
  // Clear on the in-memory doc so the subsequent game.save() doesn't re-write it
  game.actionTimer = undefined;
  game.markModified('actionTimer');

  // Atomically cancel in-memory setTimeout + DB unset in one operation
  const { clearActionTimer } = await import('../timers/poker-timer-controller');
  await clearActionTimer(gameId);
}

/**
 * Finalize player action: clear timer, save game, emit state update
 * Used by bet and fold handlers when game continues (not ending)
 */
export async function finalizeActionAndContinue(
  game: PokerGameDocument,
  gameId: string,
  playerId: string,
  actionType: 'bet' | 'fold'
): Promise<void> {
  // Clear timer
  await clearGameTimer(game, gameId);

  // Keep processing = true while the notification plays out. This prevents
  // concurrent operations (AI timer, client ready signals) from grabbing the
  // lock and double-advancing the round during the notification window.
  await game.save();

  // Emit state update
  await PokerSocketEmitter.emitStateUpdate(game.toObject());

  // Schedule turn advancement after notification completes.
  // The lock (processing=true) is kept held throughout the notification window
  // so no other operation can interleave. We pass the re-fetched game directly
  // to handleReadyForNextTurn, eliminating the release-then-reacquire race window.
  setTimeout(async () => {
    try {
      const { PokerGame } = await import('@/app/games/poker/lib/models/poker-game');
      const freshGame = await PokerGame.findById(gameId);
      if (!freshGame) {
        const { releaseGameLock } = await import('../locking/game-lock-utils');
        await releaseGameLock(gameId);
        return;
      }

      const { handleReadyForNextTurn } = await import('../turn/turn-handler');
      try {
        await handleReadyForNextTurn(gameId, freshGame);
      } catch (error: unknown) {
        const { releaseGameLock } = await import('../locking/game-lock-utils');
        await releaseGameLock(gameId);
        if (error instanceof Error && (error.name === 'VersionError' || error.message?.includes('version'))) {
          // Silent - expected during concurrent operations
        } else {
          console.error(`[${actionType.toUpperCase()}] Turn advancement error:`, error);
        }
      }
    } catch (outerError: unknown) {
      console.error(`[${actionType.toUpperCase()}] Failed to advance turn:`, outerError);
      try {
        const { releaseGameLock } = await import('../locking/game-lock-utils');
        await releaseGameLock(gameId);
      } catch {}
    }
  }, POKER_TIMERS.PLAYER_ACTION_NOTIFICATION_DURATION_MS);
}

/**
 * Finalize action when game ends: save balances, clear timer, save game
 * Used by fold handler when a winner is determined
 */
export async function finalizeActionAndEndGame(
  game: PokerGameDocument,
  gameId: string
): Promise<void> {
  // Save all players' chip balances
  const { savePlayerBalances } = await import('../flow/poker-game-flow');
  await savePlayerBalances(game.players);

  // Clear timer
  await clearGameTimer(game, gameId);

  // Release lock before save to prevent lock timeout issues
  game.processing = false;
  await game.save();

  // Emit full game state update
  await PokerSocketEmitter.emitStateUpdate(game.toObject());
}
