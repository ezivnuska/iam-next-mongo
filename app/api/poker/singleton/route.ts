// app/api/poker/singleton/route.ts

import { NextResponse } from 'next/server';
import { getOrCreateSingletonGame } from '@/app/games/poker/lib/server/game/singleton-game';
import { serializeGame } from '@/app/games/lib/utils/game-serialization';

export async function GET() {
  try {
    const { connectToDatabase } = await import('@/app/lib/mongoose');
    await connectToDatabase();

    const game = await getOrCreateSingletonGame();
    const serialized = serializeGame(game);

    // Strip the deck (card order is exploitable) and every player's hole cards.
    // Hole cards are delivered to the owning player via authenticated socket state
    // updates — they must never be broadcast to unauthenticated callers.
    const publicGame = {
      ...serialized,
      deck: [],
      players: serialized.players.map(p => ({ ...p, hand: [] })),
    };

    return NextResponse.json({ game: publicGame });
  } catch (error) {
    console.error('Error fetching singleton game:', error);
    return NextResponse.json({ error: 'Failed to fetch game' }, { status: 500 });
  }
}
