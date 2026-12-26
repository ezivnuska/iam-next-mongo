// app/api/poker/balance/route.ts

import { NextResponse } from 'next/server';
import { requireAuth, UnauthorizedError } from '@/app/lib/utils/auth';
import { connectToDatabase } from '@/app/lib/mongoose';
import { getPlayerBalanceOrDefault } from '@/app/games/poker/lib/server/actions/balance-manager';

export async function GET() {
  try {
    const { id: userId } = await requireAuth();
    await connectToDatabase();
    const chipCount = await getPlayerBalanceOrDefault(userId, false);
    return NextResponse.json({ chipCount });
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    return NextResponse.json({ error: 'Failed to fetch balance' }, { status: 500 });
  }
}
