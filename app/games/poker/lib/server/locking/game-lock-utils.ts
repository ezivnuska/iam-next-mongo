import { PokerGame, type PokerGameDocument } from '@/app/games/poker/lib/models/poker-game';
import { POKER_TIMERS } from '@/app/games/poker/lib/config/poker-constants';

export async function acquireGameLock(gameId: string): Promise<PokerGameDocument> {
  const now = new Date();
  const lockExpiry = new Date(now.getTime() - POKER_TIMERS.GAME_LOCK_TIMEOUT_MS);

  // Try to acquire lock (either processing=false OR processing timestamp is old/stale).
  // { new: true } returns the post-update hydrated doc directly — no separate findById needed.
  const game = await PokerGame.findOneAndUpdate(
    {
      _id: gameId,
      $or: [
        { processing: false },
        { processing: true, processingStartedAt: { $lt: lockExpiry } },
        { processing: true, processingStartedAt: null } // Handle old docs without timestamp
      ]
    },
    {
      processing: true,
      processingStartedAt: now
    },
    { new: true }
  );

  if (!game) {
    const existingGame = (await PokerGame.findById(gameId).lean()) as PokerGameDocument | null;
    if (!existingGame) {
      throw new Error('Game not found');
    }

    const lockAge = existingGame.processingStartedAt
      ? now.getTime() - new Date(existingGame.processingStartedAt).getTime()
      : 0;

    console.warn(`[Game Lock] Failed to acquire lock for game ${gameId}, processing=${existingGame.processing}, lock age=${lockAge}ms`);
    throw new Error('Game is currently being processed');
  }

  return game;
}

export async function releaseGameLock(gameId: string): Promise<void> {
  try {
    await PokerGame.findByIdAndUpdate(gameId, { processing: false });
  } catch (unlockError) {
    console.error('[Game Lock] Failed to release lock:', unlockError);
  }
}

export async function saveGameSafe(game: PokerGameDocument, context?: string): Promise<boolean> {
  try {
    await game.save();
    return true;
  } catch (error: unknown) {
    if (error instanceof Error && (error.name === 'VersionError' || error.message?.includes('version'))) {
      return false;
    }
    throw error;
  }
}
