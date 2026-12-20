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

    const { id } = await req.json();
    if (!id) return NextResponse.json({ error: 'Missing order id' }, { status: 400 });
    if (!isValidObjectId(id)) return NextResponse.json({ error: 'Invalid order id' }, { status: 400 });

    await connectToDatabase();
    const filter = user.role === 'admin'
      ? { _id: id, status: { $gte: 1, $lt: 4 } }
      : { _id: id, vendor: user.id, status: { $gte: 1, $lt: 4 } };
    const doc = await OrderModel.findOneAndUpdate(
      filter,
      { $set: { ready: new Date() } },
      { new: true },
    ).populate(orderPopulate as any);

    if (!doc) return NextResponse.json({ error: 'Order not found or not yours' }, { status: 404 });

    const order = serializeOrder(doc);
    await emitToRoom('order:updated', order, `order:${id}`);
    return NextResponse.json({ order });
  } catch (err) {
    console.error('[POST /api/orders/ready]', err);
    return NextResponse.json({ error: 'Failed to mark order ready' }, { status: 500 });
  }
})
