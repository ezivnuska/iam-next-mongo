'use client';

import Link from 'next/link';
import UserAvatar from './user-avatar';
import { Button } from './button';
import type { Image as ImageType } from '@iam/shared-types';

export interface AuthUser {
    username: string;
    avatar?: ImageType | null;
}

export function toAuthUser(user: { username: string; avatar?: ImageType | null; isGuest?: boolean } | null | undefined): AuthUser | null {
    if (!user || user.isGuest) return null;
    return { username: user.username, avatar: user.avatar };
}

interface AuthControlsProps {
    user: AuthUser | null;
    onSignIn: () => void;
    profileUrl?: string;
    size?: number;
    fluid?: boolean;
}

export default function AuthControls({ user, onSignIn, profileUrl, size = 40, fluid = false }: AuthControlsProps) {
    if (!user) {
        return (
            <Button
                onClick={onSignIn}
                size='sm'
                className='bg-transparent text-sky-200 enabled:hover:bg-transparent hover:text-white active:bg-transparent'
            >
                Sign in
            </Button>
        );
    }

    if (fluid) {
        return (
            <Link
                href={profileUrl ?? '#'}
                className='block w-full aspect-square'
                title={user.username}
            >
                <UserAvatar username={user.username} avatar={user.avatar} size={80} />
            </Link>
        );
    }

    return (
        <Link
            href={profileUrl ?? '#'}
            style={{ width: size, height: size }}
            className='shrink-0 block'
            title={user.username}
        >
            <UserAvatar username={user.username} avatar={user.avatar} size={size} />
        </Link>
    );
}
