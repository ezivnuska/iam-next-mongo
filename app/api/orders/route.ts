import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/app/lib/mongoose';
import { getSessionUser } from '@/app/lib/utils/auth';
import { OrderModel } from '@iam/db';
import '@iam/db';
import { serializeOrder, orderPopulate } from './_serialize';
import { withRateLimit, RATE_LIMITS } from '@/app/lib/api/rate-limiter';

export const GET = withRateLimit(RATE_LIMITS.READ, async (_req) => {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    await connectToDatabase();

    let query: Record<string, unknown> = {};
    if (user.role === 'admin') {
      query = {};
    } else if (user.role === 'vendor') {
      query = { vendor: user.id };
    } else if (user.role === 'driver') {
      query = { $or: [{ driver: user.id }, { status: 1, driver: null }] };
    } else {
      query = { customer: user.id };
    }

    const docs = await OrderModel.find(query)
      .sort({ createdAt: -1 })
      .limit(100)
      .populate(orderPopulate as any);

    return NextResponse.json({ orders: docs.map(serializeOrder) });
  } catch (err) {
    console.error('[GET /api/orders]', err);
    return NextResponse.json({ error: 'Failed to fetch orders' }, { status: 500 });
  }
})
