// app/ui/layout/screen/app-shell.tsx

'use client';

import { Suspense, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { ShellScreen, AuthControls, toAuthUser, ChatIcon, PuzzleIcon, PlaceSettingIcon, useHorizontalLayout } from '@iam/ui';
import AuthRedirectHandler from '@/app/ui/auth/auth-redirect-handler';
import { useAuthModal } from '@/app/lib/providers/auth-modal-provider';
import { useUser } from '@/app/lib/providers/user-provider';
import { useTitle } from '@/app/games/lib/providers/title-provider';
import { getBestVariant } from '@iam/shared-types';
import { useSocket } from '@/app/lib/providers/socket-provider';
import { useSocketListener } from '@/app/lib/hooks/use-socket-listener';
import { SOCKET_EVENTS } from '@/app/lib/socket/events';
import { getUnreadCount } from '@/app/lib/actions/messages';
import type { MessageSentPayload } from '@/app/lib/socket/events';

export default function AppShell({ children }: { children: React.ReactNode }) {
    const { user } = useUser();
    const { openAuthModal } = useAuthModal();
    const { screenLayout } = useTitle();
    const authUser = toAuthUser(user);
    const isLoggedIn = !!authUser;
    const [headerReady, setHeaderReady] = useState(false);
    const [unreadMessages, setUnreadMessages] = useState(0);
    const { socket } = useSocket();
    const pathname = usePathname();
    const isLandscape = useHorizontalLayout();

    useEffect(() => {
        if (!isLoggedIn) {
            setHeaderReady(true);
            return;
        }
        const isFullUser = !!(user?.createdAt);
        if (!isFullUser) {
            setHeaderReady(true);
            return;
        }
        const avatarUrl = user?.avatar ? getBestVariant(user.avatar, 40)?.url : null;
        if (!avatarUrl) {
            setHeaderReady(true);
            return;
        }
        setHeaderReady(false);
        const img = new window.Image();
        img.onload = () => setHeaderReady(true);
        img.onerror = () => setHeaderReady(true);
        img.src = avatarUrl;
        return () => { img.onload = null; img.onerror = null; };
    }, [isLoggedIn, user?.createdAt, user?.avatar]);

    useEffect(() => {
        if (!isLoggedIn) return;
        getUnreadCount().then(setUnreadMessages).catch(() => {});
    }, [isLoggedIn]);

    useSocketListener<MessageSentPayload>(socket, SOCKET_EVENTS.MESSAGE_SENT, () => {
        if (pathname !== '/messages') setUnreadMessages((n) => n + 1);
    });

    useEffect(() => {
        if (pathname === '/messages') setUnreadMessages(0);
    }, [pathname]);

    return (
        <ShellScreen
            headerReady={headerReady}
            chromeVisible={true}
            layout={screenLayout}
            userControls={<AuthControls user={authUser} onSignIn={openAuthModal} profileUrl={authUser ? `/users/${authUser.username}?t=profile` : '/profile'} />}
            nav={(
                <div className={isLandscape ? 'flex-1 flex flex-col max-h-[400px] justify-evenly items-center' : 'flex flex-row w-full justify-evenly items-center'}>
                    {authUser && (
                        <Link
                            href='/messages'
                            className='relative flex items-center justify-center text-gray-300 hover:text-white transition-colors'
                            aria-label='Messages'
                        >
                            <ChatIcon className='w-7 h-7' />
                            {unreadMessages > 0 && (
                                <span className='absolute -top-1 -right-1 w-3 h-3 bg-red-500 text-white rounded-full text-[8px] font-bold flex items-center justify-center leading-none'>
                                    {unreadMessages > 9 ? '9+' : unreadMessages}
                                </span>
                            )}
                        </Link>
                    )}
                    <Link
                        href='/games'
                        className='flex items-center justify-center text-gray-300 hover:text-white transition-colors'
                        aria-label='Games'
                    >
                        <PuzzleIcon className='w-7 h-7' />
                    </Link>
                    <Link
                        href='/eats'
                        className='flex items-center justify-center text-gray-300 hover:text-white transition-colors'
                        aria-label='Eats'
                    >
                        <PlaceSettingIcon className='w-7 h-7' />
                    </Link>
                </div>
            )}
            extras={
                <Suspense fallback={null}>
                    <AuthRedirectHandler />
                </Suspense>
            }
            brandHref='/'
        >
            {children}
        </ShellScreen>
    );
}
