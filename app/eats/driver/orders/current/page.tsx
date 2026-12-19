export const dynamic = 'force-dynamic';

import { requireAuth } from '@/app/lib/utils/auth';
import { connectToDatabase } from '@/app/lib/mongoose';
import { OrderModel } from '@iam/db';
import { serializeOrder, orderPopulate } from '@/app/api/orders/_serialize';
import OrderCard from '@/app/eats/ui/shop/order-card';
import type { ApiOrder, UserRole } from '@iam/shared-types';

export default async function DriverCurrentOrdersPage() {
  const session = await requireAuth();
  await connectToDatabase();

  const docs = await OrderModel.find({ driver: session.id, status: { $in: [2, 3, 4] } })
    .sort({ createdAt: -1 })
    .populate(orderPopulate as any)
    .lean();

  const orders: ApiOrder[] = (docs as any[]).map(serializeOrder);

  return (
    <div className='flex flex-col'>
      <div className='px-4 py-3 border-b border-gray-800'>
        <h1 className='text-white text-lg font-semibold'>Current Deliveries</h1>
        <p className='text-gray-400 text-sm'>Your active assignments</p>
      </div>

      {orders.length === 0 ? (
        <p className='text-gray-500 text-sm text-center py-12'>No active deliveries.</p>
      ) : (
        <div className='flex flex-col gap-3 p-4'>
          {orders.map(order => (
            <OrderCard
              key={order.id}
              order={order}
              currentUserId={session.id}
              currentUserRole={session.role as UserRole}
            />
          ))}
        </div>
      )}
    </div>
  );
}
