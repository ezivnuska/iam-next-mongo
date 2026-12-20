export const dynamic = 'force-dynamic';

import { requireAuth } from '@/app/lib/utils/auth';
import { connectToDatabase } from '@/app/lib/mongoose';
import { ProductModel } from '@iam/db';
import { PageSectionHeader } from '@iam/ui';
import VendorProducts from '@/app/eats/ui/shop/vendor-products';
import type { ApiProduct } from '@iam/shared-types';
import { serializeProduct, productPopulate } from '@/app/api/products/_serialize';

async function getVendorProducts(vendorId: string): Promise<ApiProduct[]> {
  await connectToDatabase();
  const docs = await ProductModel.find({ vendor: vendorId })
    .populate(productPopulate)
    .sort({ createdAt: -1 })
    .lean() as any[];

  return docs.map(serializeProduct);
}

export default async function VendorProductsPage() {
  const session = await requireAuth();
  const products = await getVendorProducts(session.id);

  return (
    <div className='flex flex-col'>
      <PageSectionHeader title='My Products' subtitle='Manage your listings' />
      <VendorProducts initialProducts={products} />
    </div>
  );
}
