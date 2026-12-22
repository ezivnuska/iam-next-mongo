export const dynamic = 'force-dynamic';

import { notFound } from 'next/navigation';
import { isValidObjectId } from 'mongoose';
import { connectToDatabase } from '@/app/lib/mongoose';
import { UserModel, ProductModel } from '@iam/db';
import VendorMenuItem from '@/app/eats/ui/shop/vendor-menu-item';
import { EmptyState } from '@iam/ui';
import type { ApiProduct } from '@iam/shared-types';
import { serializeProduct, productPopulate } from '@/app/api/products/_serialize';

async function getVendorWithProducts(vendorId: string) {
  if (!isValidObjectId(vendorId)) return null;
  await connectToDatabase();
  const vendor = await UserModel.findById(vendorId)
    .populate({ path: 'avatar', select: '_id variants' })
    .lean() as any;
  if (!vendor) return null;

  const productDocs = await ProductModel.find({ vendor: vendorId })
    .populate(productPopulate)
    .lean() as any[];

  const products: ApiProduct[] = productDocs.map(serializeProduct);

  return {
    id:       vendor._id.toString(),
    username: vendor.username,
    bio:      vendor.bio ?? '',
    products,
  };
}

export default async function CustomerVendorPage({ params }: { params: Promise<{ vendorId: string }> }) {
  const { vendorId } = await params;
  const data = await getVendorWithProducts(vendorId);
  if (!data) notFound();

  const { username, bio, products } = data;

  return (
    <div className='flex flex-col pb-32'>
      <div className='px-2 py-3 border-b border-gray-800'>
        <h1 className='text-white text-lg font-semibold'>{username}</h1>
        {bio && <p className='text-gray-400 text-sm'>{bio}</p>}
      </div>

      {products.length === 0 ? (
        <EmptyState message='No items listed.' />
      ) : (
        <div className='flex flex-col'>
          {products.map(p => (
            <VendorMenuItem key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
}
