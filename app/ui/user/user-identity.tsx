'use client';

import { UserAvatar } from '@iam/ui';
import type { Image as ImageType } from '@/app/lib/definitions/image';

interface UserIdentityProps {
    username: string;
    avatar?: ImageType | null;
    size?: number;
    stacked?: boolean;
    showUsername?: boolean;
}

export default function UserIdentity({ username, avatar, size = 40, stacked = false, showUsername = true }: UserIdentityProps) {
    if (stacked) {
        return (
            <div className='flex flex-col items-center gap-1'>
                <div className='shrink-0' style={{ width: size, height: size }}>
                    <UserAvatar username={username} avatar={avatar} size={size} />
                </div>
                {showUsername && (
                    <span className='font-bold leading-none truncate w-full text-center' style={{ fontSize: '18px' }}>
                        {username}
                    </span>
                )}
            </div>
        );
    }
    return (
        <div className='flex items-center gap-2'>
            <div className='shrink-0' style={{ width: size, height: size }}>
                <UserAvatar username={username} avatar={avatar} size={size} />
            </div>
            {showUsername && (
                <span className='font-bold leading-none whitespace-nowrap' style={{ fontSize: 'clamp(18px, 4vw, 32px)' }}>
                    {username}
                </span>
            )}
        </div>
    );
}
