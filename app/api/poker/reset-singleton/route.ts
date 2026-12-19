// app/api/poker/reset-singleton/route.ts

import { withAuth } from '@/app/games/lib/api/with-auth';
import { resetSingletonGame } from '@/app/games/poker/lib/server/game/singleton-game';
import { PokerSocketEmitter } from '@/app/games/lib/utils/socket-helper';
import { withRateLimit, RATE_LIMITS } from '@/app/lib/api/rate-limiter';
import { UserRole } from '@/app/lib/definitions/user';
import { isValidObjectId } from '@iam/shared-types';

export const POST = withRateLimit(RATE_LIMITS.DESTRUCTIVE, withAuth(async (request, context, user) => {
  if (user.role !== UserRole.Admin) {
    return Response.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const { gameId } = await request.json();

    if (!gameId) {
      return Response.json({ error: 'Game ID is required' }, { status: 400 });
    }
    if (!isValidObjectId(gameId)) {
      return Response.json({ error: 'Invalid game ID' }, { status: 400 });
    }

    console.log(`[ResetSingleton] Resetting game ${gameId} by user ${user.username}`);

    const resetGame = await resetSingletonGame(gameId);

    const gameState = resetGame.toObject();
    await PokerSocketEmitter.emitNotificationCanceled();
    await PokerSocketEmitter.emitTimerCleared();
    await PokerSocketEmitter.emitStateUpdate(gameState);

    return Response.json({ success: true, gameState });
  } catch (error: unknown) {
    console.error('[ResetSingleton] Error:', error);
    return Response.json({ error: 'Failed to reset game' }, { status: 500 });
  }
}));
