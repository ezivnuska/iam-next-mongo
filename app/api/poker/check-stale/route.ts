// app/api/poker/check-stale/route.ts

import { NextRequest, NextResponse } from 'next/server';
import { timingSafeEqual } from 'crypto';
import { PokerGame } from '@/app/games/poker/lib/models/poker-game';
import { connectToDatabase } from '@/app/lib/mongoose';

const STALE_THRESHOLD_MS = 60 * 1000;

let timersRestored = false;

export async function POST(request: NextRequest) {
  const secret = request.headers.get('x-internal-secret')
  const expected = Buffer.from(process.env.INTERNAL_SECRET ?? '')
  const provided = Buffer.from(secret ?? '')
  if (expected.length === 0 || expected.length !== provided.length || !timingSafeEqual(expected, provided)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  try {
    await connectToDatabase();

    if (!timersRestored) {
      timersRestored = true;
      const { restoreActiveTimers } = await import('@/app/games/poker/lib/server/timers/poker-timer-controller');
      restoreActiveTimers().catch(err => console.error('[CheckStale] Timer restore failed:', err));
    }

    const game = await PokerGame.findOne({ code: 'MAIN' });

    if (!game) {
      return NextResponse.json({ error: 'No singleton game found' }, { status: 404 });
    }

    const lastUpdate = game.updatedAt.getTime();
    const now = Date.now();
    const timeSinceUpdate = now - lastUpdate;

    const isStale =
      (timeSinceUpdate > STALE_THRESHOLD_MS && game.locked && game.players?.length > 0) ||
      (!game.locked && game.players?.length > 0 && timeSinceUpdate > STALE_THRESHOLD_MS);

    if (!isStale) {
      return NextResponse.json({
        message: 'Game is not stale',
        timeSinceUpdate: Math.round(timeSinceUpdate / 1000),
        isLocked: game.locked,
        playerCount: game.players?.length || 0,
      });
    }

    const gameId = String(game._id);
    console.log('[CheckStale] Stale game detected, triggering reset:', {
      gameId,
      timeSinceUpdate: Math.round(timeSinceUpdate / 1000) + 's',
    });

    const { resetSingletonGame } = await import('@/app/games/poker/lib/server/game/singleton-game');
    await resetSingletonGame(gameId);

    const { PokerSocketEmitter } = await import('@/app/games/lib/utils/socket-helper');
    await PokerSocketEmitter.emitGameStaleReset();

    return NextResponse.json({
      message: 'Stale game reset successfully',
      timeSinceUpdate: Math.round(timeSinceUpdate / 1000),
      wasLocked: game.locked,
      playerCount: game.players?.length || 0,
    });
  } catch (error: unknown) {
    console.error('[CheckStale] Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

