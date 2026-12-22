export const dynamic = 'force-dynamic';

import { Suspense } from 'react';
import { requireAuth } from '@/app/lib/utils/auth';
import { connectToDatabase } from '@/app/lib/mongoose';
import { ProductModel, OrderModel, UserModel } from '@iam/db';
import { getImageUrl } from '@/app/lib/utils/images';
import { serializeProduct, productPopulate } from '@/app/api/products/_serialize';
import { serializeOrder, orderPopulate } from '@/app/api/orders/_serialize';
import VendorPage from './vendor-page';
import type { ApiProduct, ApiOrder, UserRole } from '@iam/shared-types';

async function getVendorData(vendorId: string) {
    await connectToDatabase();

    const [productDocs, orderDocs, userDoc] = await Promise.all([
        ProductModel.find({ vendor: vendorId }).populate(productPopulate).sort({ createdAt: -1 }).lean() as Promise<any[]>,
        OrderModel.find({ vendor: vendorId }).sort({ createdAt: -1 }).populate(orderPopulate as any).lean(),
        UserModel.findById(vendorId).populate({ path: 'avatar', select: '_id variants' }).lean() as Promise<any>,
    ]);

    const products: ApiProduct[] = productDocs.map(serializeProduct);
    const orders: ApiOrder[] = (orderDocs as any[]).map(serializeOrder);
    const vendor = userDoc ? {
        id:       userDoc._id.toString(),
        username: userDoc.username,
        bio:      userDoc.bio ?? '',
        avatar:   userDoc.avatar ? { id: userDoc.avatar._id?.toString() ?? '', variants: userDoc.avatar.variants ?? [] } : null,
        imgUrl:   getImageUrl(userDoc.avatar ?? null, 'sm'),
    } : null;

    return { products, orders, vendor };
}

export default async function Page() {
    const session = await requireAuth();
    const { products, orders, vendor } = await getVendorData(session.id);
    if (!vendor) return null;

    return (
        <Suspense fallback={null}>
            <VendorPage
                initialOrders={orders}
                products={products}
                vendor={vendor}
                currentUserId={session.id}
                currentUserRole={session.role as UserRole}
            />
        </Suspense>
    );
}
