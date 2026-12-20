'use client';

import { clsx } from 'clsx';
import HeaderBar from './header-bar';
import UserAvatar from './user-avatar';

interface PageHeaderProps {
    title?: string;
    subtitle?: string;
    className?: string;
    actions?: React.ReactNode;
    onBack?: () => void;
    username?: string;
    avatarUrl?: string;
    avatarSize?: number;
}

export default function PageHeader({
    title,
    subtitle,
    className,
    actions,
    onBack,
    username,
    avatarUrl,
    avatarSize = 32,
}: PageHeaderProps) {
    return (
        <header className={clsx('bg-gray-900', className)}>
            <HeaderBar className='px-4 justify-between'>
                {onBack ? (
                    <div className='flex items-center gap-4'>
                        <button
                            onClick={onBack}
                            className='text-gray-400 hover:text-white transition-colors text-lg font-semibold shrink-0 cursor-pointer'
                            aria-label='Messages'
                        >
                            {subtitle || title}
                        </button>
                        {username && (
                            <>
                                <div style={{ width: avatarSize, height: avatarSize }} className='shrink-0'>
                                    <UserAvatar username={username} avatarUrl={avatarUrl} size={avatarSize} />
                                </div>
                                <span className='font-semibold text-white text-md text-lg truncate'>{username}</span>
                            </>
                        )}
                    </div>
                ) : (
                    <div>
                        {title && (
                            <p className='leading-none text-lg font-semibold text-white'>
                                {title}
                            </p>
                        )}
                        {subtitle && (
                            <p className='text-lg font-semibold text-white'>
                                {subtitle}
                            </p>
                        )}
                    </div>
                )}
                {actions && <div className='shrink-0'>{actions}</div>}
            </HeaderBar>
        </header>
    );
}
