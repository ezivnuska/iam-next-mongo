import { redirect } from 'next/navigation';
import { auth } from '@/app/lib/auth';
import { connectToDatabase } from '@/app/lib/mongoose';
import ProductModel from '@/app/lib/models/product';
import '@/app/lib/models/user';
import VendorProducts from '@/app/ui/shop/vendor-products';
import type { ApiProduct } from '@iam/shared-types';

export const dynamic = 'force-dynamic';

async function getVendorProducts(vendorId: string): Promise<ApiProduct[]> {
  await connectToDatabase();
  const docs = await ProductModel.find({ vendor: vendorId })
    .populate({ path: 'vendor', select: '_id username' })
    .populate({ path: 'image',  select: '_id variants' })
    .sort({ createdAt: -1 })
    .lean() as any[];

  return docs.map(p => ({
    id:       p._id.toString(),
    vendor:   { id: p.vendor._id.toString(), username: p.vendor.username },
    title:    p.title,
    blurb:    p.blurb,
    desc:     p.desc,
    price:    p.price,
    category: p.category,
    image:    p.image ? { id: p.image._id.toString(), variants: p.image.variants ?? [] } : null,
    createdAt: p.createdAt?.toISOString() ?? '',
    updatedAt: p.updatedAt?.toISOString() ?? '',
  }));
}

export default async function ProductsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect('/signin');

  const { role } = session.user;
  if (role !== 'vendor' && role !== 'admin') redirect('/');

  const products = await getVendorProducts(session.user.id);

  return (
    <div className='flex flex-col'>
      <div className='px-4 py-3 border-b border-gray-800'>
        <h1 className='text-white text-lg font-semibold'>My Products</h1>
        <p className='text-gray-400 text-sm'>Manage your listings</p>
      </div>
      <VendorProducts initialProducts={products} />
    </div>
  );
}
