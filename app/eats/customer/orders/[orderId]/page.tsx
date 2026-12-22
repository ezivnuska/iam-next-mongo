export const dynamic = 'force-dynamic';

import { notFound, redirect } from 'next/navigation';
import { isValidObjectId } from 'mongoose';
import Link from 'next/link';
import { requireAuth } from '@/app/lib/utils/auth';
import { connectToDatabase } from '@/app/lib/mongoose';
import { OrderModel } from '@iam/db';
import { serializeOrder, orderPopulate } from '@/app/api/orders/_serialize';
import OrderCard from '@/app/eats/ui/shop/order-card';
import type { UserRole } from '@iam/shared-types';

export default async function CustomerOrderDetailPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = await params;
  if (!isValidObjectId(orderId)) notFound();

  const session = await requireAuth();
  await connectToDatabase();

  const doc = await OrderModel.findById(orderId)
    .populate(orderPopulate as any)
    .lean();

  if (!doc) notFound();

  const order = serializeOrder(doc);

  if (order.customer.id !== session.id && session.role !== 'admin') {
    redirect('/eats/customer/orders');
  }

  return (
    <div className='flex flex-col'>
      <div className='px-2 py-3 border-b border-gray-800 flex items-center gap-3'>
        <Link href='/eats/customer/orders' className='text-gray-400 hover:text-white transition-colors text-sm'>
          ← Orders
        </Link>
        <h1 className='text-white text-lg font-semibold'>Order Detail</h1>
      </div>
      <div className='px-2 py-4'>
        <OrderCard
          order={order}
          currentUserId={session.id}
          currentUserRole={session.role as UserRole}
        />
      </div>
    </div>
  );
}
