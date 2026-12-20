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
                    <div className='flex items-center gap-3'>
                        <button
                            onClick={onBack}
                            className='text-gray-400 hover:text-white transition-colors text-sm font-medium shrink-0'
                            aria-label='Go back'
                        >
                            {subtitle || title}
                        </button>
                        {username && (
                            <>
                                <div style={{ width: avatarSize, height: avatarSize }} className='shrink-0'>
                                    <UserAvatar username={username} avatarUrl={avatarUrl} size={avatarSize} />
                                </div>
                                <span className='font-semibold text-white text-sm truncate'>{username}</span>
                            </>
                        )}
                    </div>
                ) : (
                    <div>
                        {title && (
                            <h1 className='leading-none text-xl font-bold text-white'>
                                {title}
                            </h1>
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
