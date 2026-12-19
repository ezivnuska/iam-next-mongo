export const dynamic = 'force-dynamic';

import Link from 'next/link';
import { requireAuth } from '@/app/lib/utils/auth';
import { connectToDatabase } from '@/app/lib/mongoose';
import { OrderModel, UserModel } from '@iam/db';
import DriverAvailabilityToggle from '@/app/eats/ui/shop/driver-availability-toggle';

async function getDriverTaskCounts(userId: string) {
  await connectToDatabase();
  const [pendingCount, currentCount, userDoc] = await Promise.all([
    OrderModel.countDocuments({ status: 1 }),
    OrderModel.countDocuments({ driver: userId, status: { $in: [2, 3, 4] } }),
    UserModel.findById(userId).select('available').lean(),
  ]);
  return {
    pendingCount,
    currentCount,
    available: (userDoc as any)?.available ?? false,
  };
}

export default async function DriverTasksPage() {
  const session = await requireAuth();
  const { pendingCount, currentCount, available } = await getDriverTaskCounts(session.id);

  return (
    <div className='flex flex-col'>
      <div className='px-4 py-3 border-b border-gray-800 flex items-center justify-between gap-3'>
        <div>
          <h1 className='text-white text-lg font-semibold'>My Tasks</h1>
          <p className='text-gray-400 text-sm'>Driver hub</p>
        </div>
        <DriverAvailabilityToggle initialAvailable={available} />
      </div>

      <div className='flex flex-col gap-2 p-4'>
        <Link
          href='/eats/driver/orders/current'
          className='flex items-center justify-between px-4 py-4 rounded-xl bg-gray-900 border border-gray-800 hover:bg-gray-800 transition-colors'
        >
          <div className='flex flex-col gap-0.5'>
            <span className='text-white font-medium'>Current Deliveries</span>
            <span className='text-gray-400 text-sm'>Your active assignments</span>
          </div>
          <span className={`text-2xl font-bold ${currentCount > 0 ? 'text-blue-400' : 'text-gray-600'}`}>
            {currentCount}
          </span>
        </Link>

        <Link
          href='/eats/driver/orders/pending'
          className='flex items-center justify-between px-4 py-4 rounded-xl bg-gray-900 border border-gray-800 hover:bg-gray-800 transition-colors'
        >
          <div className='flex flex-col gap-0.5'>
            <span className='text-white font-medium'>Pending Deliveries</span>
            <span className='text-gray-400 text-sm'>Available to accept</span>
          </div>
          <span className={`text-2xl font-bold ${pendingCount > 0 ? 'text-amber-400' : 'text-gray-600'}`}>
            {pendingCount}
          </span>
        </Link>
      </div>
    </div>
  );
}
