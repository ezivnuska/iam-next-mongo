export const dynamic = 'force-dynamic';

import { fetchOrders } from '@/app/eats/lib/server';
import { EmptyState, PageSectionHeader } from '@iam/ui';
import OrderCard from '@/app/eats/ui/shop/order-card';
import type { UserRole } from '@iam/shared-types';

export default async function DriverCurrentOrdersPage() {
  const { session, orders } = await fetchOrders(id => ({ driver: id, status: { $in: [2, 3, 4] } }));

  return (
    <div className='flex flex-col'>
      <PageSectionHeader title='Current Deliveries' subtitle='Your active assignments' />
      {orders.length === 0 ? (
        <EmptyState message='No active deliveries.' />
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
