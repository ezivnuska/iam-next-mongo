export const dynamic = 'force-dynamic';

import { connectToDatabase } from '@/app/lib/mongoose';
import { UserModel } from '@iam/db';
import { EmptyState } from '@iam/ui';
import VendorListItem from '@/app/eats/ui/shop/vendor-list-item';
import { UserRole } from '@iam/shared-types';

async function getVendors() {
  await connectToDatabase();
  const docs = await UserModel.find({ role: { $in: [UserRole.Vendor, UserRole.Admin] } })
    .populate({ path: 'avatar', select: '_id variants' })
    .lean() as any[];
  return docs.map(u => ({
    id:       u._id.toString(),
    username: u.username,
    bio:      u.bio ?? '',
    avatar:   u.avatar ? { id: u.avatar._id.toString(), variants: u.avatar.variants ?? [] } : null,
  }));
}

export default async function CustomerVendorsPage() {
  const vendors = await getVendors();

  return (
    <div className='flex flex-col'>
      {vendors.length === 0 ? (
        <EmptyState message='No vendors available yet.' />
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
