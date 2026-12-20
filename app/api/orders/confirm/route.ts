import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '@/app/lib/mongoose';
import { getSessionUser } from '@/app/lib/utils/auth';
import { OrderModel } from '@iam/db';
import '@iam/db';
import { emitToRoom } from '@/app/api/socket/io';
import { serializeOrder, orderPopulate } from '../_serialize';
import { withRateLimit, RATE_LIMITS } from '@/app/lib/api/rate-limiter';
import { isValidObjectId } from '@iam/shared-types';

export const POST = withRateLimit(RATE_LIMITS.MUTATION, async (req: NextRequest) => {
  try {
    const user = await getSessionUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'vendor' && user.role !== 'admin')
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const { id, pickup } = await req.json();
    if (!id) return NextResponse.json({ error: 'Missing order id' }, { status: 400 });
    if (!isValidObjectId(id)) return NextResponse.json({ error: 'Invalid order id' }, { status: 400 });

    if (pickup && isNaN(new Date(pickup).getTime()))
      return NextResponse.json({ error: 'Invalid pickup date' }, { status: 400 });

    await connectToDatabase();
    const filter = user.role === 'admin'
      ? { _id: id, status: 0 }
      : { _id: id, vendor: user.id, status: 0 };
    const doc = await OrderModel.findOneAndUpdate(
      filter,
      { $set: { status: 1, confirmed: new Date(), ...(pickup ? { pickup: new Date(pickup) } : {}) } },
      { new: true },
    ).populate(orderPopulate as any);

    if (!doc) return NextResponse.json({ error: 'Order not found or cannot be confirmed' }, { status: 404 });

    const order = serializeOrder(doc);
    await emitToRoom('order:updated', order, `order:${id}`);
    emitToRoom('order:pending', order, 'role:driver').catch((err) => console.warn('[socket] order:pending emit failed:', err instanceof Error ? err.message : err));
    return NextResponse.json({ order });
  } catch (err) {
    console.error('[POST /api/orders/confirm]', err);
    return NextResponse.json({ error: 'Failed to confirm order' }, { status: 500 });
  }
})
