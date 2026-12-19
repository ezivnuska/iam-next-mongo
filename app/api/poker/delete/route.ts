// app/api/poker/delete/route.ts

import { withAuth } from '@/app/games/lib/api/with-auth';
import { deleteGame } from '@/app/games/poker/lib/server/actions/poker-game-controller';
import { PokerSocketEmitter } from '@/app/games/lib/utils/socket-helper';
import { withRateLimit, RATE_LIMITS } from '@/app/lib/api/rate-limiter';
import { UserRole } from '@/app/lib/definitions/user';
import { isValidObjectId } from '@iam/shared-types';

export const DELETE = withRateLimit(RATE_LIMITS.DESTRUCTIVE, withAuth(async (request, context, user) => {
  if (user.role !== UserRole.Admin) {
    return Response.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const { gameId } = await request.json();
    if (!gameId) {
      return Response.json({ error: 'gameId is required' }, { status: 400 });
    }
    if (!isValidObjectId(gameId)) {
      return Response.json({ error: 'Invalid game ID' }, { status: 400 });
    }

    await deleteGame(gameId);
    await PokerSocketEmitter.emitGameDeleted(gameId);
    return Response.json({ success: true });
  } catch (error) {
    console.error('[DeleteGame] Error:', error);
    return Response.json({ error: 'Failed to delete game' }, { status: 500 });
  }
}));
