import { connectToDatabase } from '@/app/lib/mongoose';
import UserModel from '@/app/lib/models/user';
import ImageModel from '@/app/lib/models/image';
import VendorListItem from '@/app/ui/shop/vendor-list-item';
import { UserRole } from '@iam/shared-types';

export const dynamic = 'force-dynamic';

async function getVendors() {
  await connectToDatabase();
  const docs = await UserModel.find({ role: { $in: [UserRole.Vendor, UserRole.Admin] } })
    .populate({ path: 'avatar', select: '_id variants' })
    .lean() as any[];
  return docs.map(u => ({
    id:     u._id.toString(),
    username: u.username,
    bio:    u.bio ?? '',
    avatar: u.avatar ? { id: u.avatar._id.toString(), variants: u.avatar.variants ?? [] } : null,
  }));
}

export default async function ShopPage() {
  const vendors = await getVendors();

  return (
    <div className='flex flex-col'>
      <div className='px-4 py-3 border-b border-gray-800'>
        <h1 className='text-white text-lg font-semibold'>Shop</h1>
        <p className='text-gray-400 text-sm'>Browse vendors</p>
      </div>

      {vendors.length === 0 ? (
        <p className='text-gray-500 text-sm text-center py-12'>No vendors available yet.</p>
      ) : (
        <div className='flex flex-col'>
          {vendors.map(v => (
            <VendorListItem key={v.id} {...v} />
          ))}
        </div>
      )}
    </div>
  );
}
