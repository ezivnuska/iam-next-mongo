import { redirect } from 'next/navigation';
import { auth } from '@/app/lib/auth';
import { connectToDatabase } from '@/app/lib/mongoose';
import OrderModel from '@/app/lib/models/order';
import ProductModel from '@/app/lib/models/product';
import UserModel from '@/app/lib/models/user';
import OrderCard from '@/app/ui/shop/order-card';
import DriverAvailabilityToggle from '@/app/ui/shop/driver-availability-toggle';
import type { ApiOrder, UserRole } from '@iam/shared-types';

export const dynamic = 'force-dynamic';

const orderPopulate = [
  { path: 'customer', select: '_id username' },
  { path: 'vendor',   select: '_id username' },
  { path: 'driver',   select: '_id username' },
  { path: 'items.product', model: 'Product',
    populate: { path: 'image', select: '_id variants' } },
];

function serializeOrder(o: any): ApiOrder {
  return {
    id:        o._id.toString(),
    customer:  o.customer ? { id: o.customer._id.toString(), username: o.customer.username } : { id: '', username: '[deleted]' },
    vendor:    o.vendor   ? { id: o.vendor._id.toString(),   username: o.vendor.username }   : { id: '', username: '[deleted]' },
    driver:    o.driver   ? { id: o.driver._id.toString(),   username: o.driver.username }   : null,
    items: (o.items ?? []).filter((item: any) => item.product != null).map((item: any) => ({
      quantity: item.quantity,
      product: {
        id:       item.product._id.toString(),
        vendor:   { id: item.product.vendor?.toString() ?? '', username: '' },
        title:    item.product.title,
        blurb:    item.product.blurb,
        desc:     item.product.desc,
        price:    item.product.price,
        category: item.product.category,
        image: item.product.image
          ? { id: item.product.image._id.toString(), variants: item.product.image.variants ?? [] }
          : null,
        createdAt: item.product.createdAt?.toISOString() ?? '',
        updatedAt: item.product.updatedAt?.toISOString() ?? '',
      },
    })),
    address:   o.address,
    total:     o.total,
    status:    o.status,
    confirmed: o.confirmed?.toISOString() ?? null,
    pickup:    o.pickup?.toISOString() ?? null,
    accepted:  o.accepted?.toISOString() ?? null,
    ready:     o.ready?.toISOString() ?? null,
    arrived:   o.arrived?.toISOString() ?? null,
    received:  o.received?.toISOString() ?? null,
    delivered: o.delivered?.toISOString() ?? null,
    closed:    o.closed?.toISOString() ?? null,
    createdAt: o.createdAt?.toISOString() ?? '',
    updatedAt: o.updatedAt?.toISOString() ?? '',
  };
}

async function getOrdersForUser(userId: string, role: string) {
  await connectToDatabase();

  let query: Record<string, unknown>;
  if (role === 'admin') {
    query = {};
  } else if (role === 'vendor') {
    query = { vendor: userId };
  } else if (role === 'driver') {
    query = { $or: [{ driver: userId }, { status: 1 }] };
  } else {
    query = { customer: userId };
  }

  const docs = await OrderModel.find(query)
    .sort({ createdAt: -1 })
    .populate(orderPopulate as any)
    .lean();

  return (docs as any[]).map(serializeOrder);
}

async function getDriverAvailable(userId: string): Promise<boolean> {
  const user = await UserModel.findById(userId).select('available').lean() as any;
  return user?.available ?? false;
}

export default async function OrdersPage() {
  const session = await auth();
  if (!session?.user?.id) redirect('/signin');

  const { id, role } = session.user;
  await connectToDatabase();
  const [orders, driverAvailable] = await Promise.all([
    getOrdersForUser(id, role),
    role === 'driver' ? getDriverAvailable(id) : Promise.resolve(false),
  ]);

  return (
    <div className='flex flex-col'>
      <div className='px-4 py-3 border-b border-gray-800 flex items-center justify-between gap-3'>
        <div>
          <h1 className='text-white text-lg font-semibold'>Orders</h1>
          {role === 'driver' && (
            <p className='text-gray-400 text-sm'>Available deliveries + your assignments</p>
          )}
        </div>
        {role === 'driver' && (
          <DriverAvailabilityToggle initialAvailable={driverAvailable} />
        )}
      </div>

      {orders.length === 0 ? (
        <p className='text-gray-500 text-sm text-center py-12'>No orders yet.</p>
      ) : (
        <div className='flex flex-col gap-3 p-4'>
          {orders.map(order => (
            <OrderCard
              key={order.id}
              order={order}
              currentUserId={id}
              currentUserRole={role as UserRole}
            />
          ))}
        </div>
      )}
    </div>
  );
}
