import { requireAuth } from '@/app/lib/utils/auth';
import { connectToDatabase } from '@/app/lib/mongoose';
import { OrderModel } from '@iam/db';
import { serializeOrder, orderPopulate } from '@/app/api/orders/_serialize';
import type { ApiOrder } from '@iam/shared-types';

type SessionLike = { id: string; role: string };

export async function fetchOrders(
  buildFilter: (sessionId: string) => Record<string, unknown>
): Promise<{ session: SessionLike; orders: ApiOrder[] }> {
  const session = await requireAuth();
  await connectToDatabase();

  const docs = await OrderModel.find(buildFilter(session.id))
    .sort({ createdAt: -1 })
    .populate(orderPopulate as any)
    .lean();

  const orders: ApiOrder[] = (docs as any[]).map(serializeOrder);
  return { session, orders };
}
