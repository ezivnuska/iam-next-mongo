import { notFound } from 'next/navigation';
import { isValidObjectId } from 'mongoose';
import { connectToDatabase } from '@/app/lib/mongoose';
import UserModel from '@/app/lib/models/user';
import ProductModel from '@/app/lib/models/product';
import VendorMenuItem from '@/app/ui/shop/vendor-menu-item';
import type { ApiProduct } from '@iam/shared-types';

export const dynamic = 'force-dynamic';

async function getVendorWithProducts(vendorId: string) {
  if (!isValidObjectId(vendorId)) return null;
  await connectToDatabase();
  const vendor = await UserModel.findById(vendorId)
    .populate({ path: 'avatar', select: '_id variants' })
    .lean() as any;
  if (!vendor) return null;

  const productDocs = await ProductModel.find({ vendor: vendorId })
    .populate({ path: 'image', select: '_id variants' })
    .lean() as any[];

  const products: ApiProduct[] = productDocs.map(p => ({
    id:       p._id.toString(),
    vendor:   { id: vendor._id.toString(), username: vendor.username },
    title:    p.title,
    blurb:    p.blurb,
    desc:     p.desc,
    price:    p.price,
    category: p.category,
    image:    p.image ? { id: p.image._id.toString(), variants: p.image.variants ?? [] } : null,
    createdAt: p.createdAt?.toISOString() ?? '',
    updatedAt: p.updatedAt?.toISOString() ?? '',
  }));

  return {
    id:       vendor._id.toString(),
    username: vendor.username,
    bio:      vendor.bio ?? '',
    products,
  };
}

export default async function VendorPage({ params }: { params: Promise<{ vendorId: string }> }) {
  const { vendorId } = await params;
  const data = await getVendorWithProducts(vendorId);
  if (!data) notFound();

  const { username, bio, products } = data;

  return (
    <div className='flex flex-col pb-32'>
      <div className='px-4 py-3 border-b border-gray-800'>
        <h1 className='text-white text-lg font-semibold'>{username}</h1>
        {bio && <p className='text-gray-400 text-sm'>{bio}</p>}
      </div>

      {products.length === 0 ? (
        <p className='text-gray-500 text-sm text-center py-12'>No items listed.</p>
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
