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

    const { id } = await req.json();
    if (!id) return NextResponse.json({ error: 'Missing order id' }, { status: 400 });
    if (!isValidObjectId(id)) return NextResponse.json({ error: 'Invalid order id' }, { status: 400 });

    await connectToDatabase();
    const existing = await OrderModel.findById(id).select('customer status').lean() as any;
    if (!existing) return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    if (existing.customer.toString() !== user.id && user.role !== 'admin')
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    if (user.role !== 'admin' && existing.status !== 0 && existing.status !== 5)
      return NextResponse.json({ error: 'Order cannot be closed at this stage' }, { status: 409 });

    // Re-check status atomically in the update filter to prevent concurrent double-close
    const closeFilter = user.role === 'admin'
      ? { _id: id }
      : { _id: id, status: { $in: [0, 5] } };

    const doc = await OrderModel.findOneAndUpdate(
      closeFilter,
      { $set: { status: 6, closed: new Date() } },
      { new: true },
    ).populate(orderPopulate as any);

    if (!doc) return NextResponse.json({ error: 'Order cannot be closed at this stage' }, { status: 409 });

    const order = serializeOrder(doc);
    await emitToRoom('order:updated', order, `order:${id}`);
    return NextResponse.json({ order });
  } catch (err) {
    console.error('[POST /api/orders/close]', err);
    return NextResponse.json({ error: 'Failed to close order' }, { status: 500 });
  }
})
