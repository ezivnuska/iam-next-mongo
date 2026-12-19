export const dynamic = 'force-dynamic';

import Link from 'next/link';
import { requireAuth } from '@/app/lib/utils/auth';
import { connectToDatabase } from '@/app/lib/mongoose';
import { UserModel } from '@iam/db';
import { getImageUrl } from '@/app/lib/utils/images';

async function getVendorProfile(vendorId: string) {
  await connectToDatabase();
  const doc = await UserModel.findById(vendorId)
    .populate({ path: 'avatar', select: '_id variants' })
    .lean() as any;
  if (!doc) return null;
  return {
    id:       doc._id.toString(),
    username: doc.username,
    bio:      doc.bio ?? '',
    avatar:   doc.avatar ? { id: doc.avatar._id.toString(), variants: doc.avatar.variants ?? [] } : null,
  };
}

export default async function StorefrontPage() {
  const session = await requireAuth();
  const vendor = await getVendorProfile(session.id);
  if (!vendor) return null;

  const imgUrl = getImageUrl(vendor.avatar, 'sm');

  return (
    <div className='flex flex-col'>
      <div className='px-4 py-3 border-b border-gray-800'>
        <h1 className='text-white text-lg font-semibold'>Storefront</h1>
        <p className='text-gray-400 text-sm'>Your public listing</p>
      </div>

      <div className='flex items-center gap-4 px-4 py-6 border-b border-gray-800'>
        {imgUrl ? (
          <img src={imgUrl} alt={vendor.username} className='w-16 h-16 rounded-full object-cover shrink-0' />
        ) : (
          <div className='w-16 h-16 rounded-full bg-gray-700 flex items-center justify-center shrink-0'>
            <span className='text-gray-300 text-xl font-medium'>{vendor.username[0].toUpperCase()}</span>
          </div>
        )}
        <div className='flex flex-col gap-1'>
          <span className='text-white font-semibold text-lg'>{vendor.username}</span>
          {vendor.bio && <span className='text-gray-400 text-sm'>{vendor.bio}</span>}
        </div>
      </div>

      <div className='px-4 py-4'>
        <Link
          href={`/eats/customer/vendors/${vendor.id}`}
          className='text-sm text-blue-400 hover:text-blue-300 transition-colors'
        >
          Preview customer view →
        </Link>
      </div>
    </div>
  );
}
