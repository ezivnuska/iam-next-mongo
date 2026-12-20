export const dynamic = 'force-dynamic';

import { fetchOrders } from '@/app/eats/lib/server';
import { EmptyState, PageSectionHeader } from '@iam/ui';
import OrderCard from '@/app/eats/ui/shop/order-card';
import type { UserRole } from '@iam/shared-types';

export default async function VendorOrdersPage() {
  const { session, orders } = await fetchOrders(id => ({ vendor: id }));

  return (
    <div className='flex flex-col'>
      <PageSectionHeader title='Orders' subtitle='Incoming orders for your products' />
      {orders.length === 0 ? (
        <EmptyState message='No orders yet.' />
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
