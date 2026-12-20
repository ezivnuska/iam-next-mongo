'use client';

import Link from 'next/link';
import type { ApiAvatar } from '@iam/shared-types';
import { UserAvatar } from '@iam/ui';

interface VendorListItemProps {
  id: string;
  username: string;
  bio?: string;
  avatar: ApiAvatar | null;
}

export default function VendorListItem({ id, username, bio, avatar }: VendorListItemProps) {
  return (
    <Link
      href={`/eats/customer/vendors/${id}`}
      className='flex items-center gap-3 px-4 py-3 border-b border-gray-800 hover:bg-gray-900 transition-colors'
    >
      <div className='w-11 h-11 shrink-0'>
        <UserAvatar username={username} avatar={avatar as any} size={44} />
      </div>
      <div className='flex flex-col flex-1 min-w-0'>
        <span className='text-white font-medium truncate'>{username}</span>
        {bio && <span className='text-gray-400 text-sm truncate'>{bio}</span>}
      </div>
      <span className='text-gray-600 text-sm'>›</span>
    </Link>
  );
}
