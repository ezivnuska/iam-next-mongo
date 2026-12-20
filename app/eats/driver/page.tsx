export const dynamic = 'force-dynamic';

import { Suspense } from 'react';
import { requireAuth } from '@/app/lib/utils/auth';
import { connectToDatabase } from '@/app/lib/mongoose';
import { OrderModel, UserModel } from '@iam/db';
import { serializeOrder, orderPopulate } from '@/app/api/orders/_serialize';
import DriverPage from './driver-page';
import type { ApiOrder, UserRole } from '@iam/shared-types';

async function getDriverData(driverId: string) {
    await connectToDatabase();

    const [currentDocs, pendingDocs, userDoc] = await Promise.all([
        OrderModel.find({ driver: driverId, status: { $in: [2, 3, 4] } }).sort({ createdAt: -1 }).populate(orderPopulate as any).lean(),
        OrderModel.find({ status: 1 }).sort({ createdAt: -1 }).populate(orderPopulate as any).lean(),
        UserModel.findById(driverId).select('available').lean(),
    ]);

    const currentOrders: ApiOrder[] = (currentDocs as any[]).map(serializeOrder);
    const pendingOrders: ApiOrder[] = (pendingDocs as any[]).map(serializeOrder);
    const available = (userDoc as any)?.available ?? false;

    return {
        currentOrders,
        pendingOrders,
        currentCount: currentOrders.length,
        pendingCount: pendingOrders.length,
        available,
    };
}

export default async function Page() {
    const session = await requireAuth();
    const data = await getDriverData(session.id);

    return (
        <Suspense fallback={null}>
            <DriverPage
                {...data}
                currentUserId={session.id}
                currentUserRole={session.role as UserRole}
            />
        </Suspense>
    );
}
