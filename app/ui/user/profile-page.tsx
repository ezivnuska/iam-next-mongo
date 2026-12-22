// app/ui/user/profile-page.tsx

'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { PageContent, PageContentList, HeaderBar, Modal, TabBar, ArrowUpTrayIcon, DocumentPlusIcon, MagnifyingGlassIcon } from '@iam/ui';
import { useUser } from '@/app/lib/providers/user-provider';
import EntryList from '@/app/ui/user/entry-list';
import ImagesClient from '@/app/ui/images/images-client';
import FriendsView from '@/app/friends/friends-view';
import FriendshipButton from '@/app/ui/friendship/friendship-button'
import MessageButton from '@/app/ui/messages/message-button';
import UserIdentity from '@/app/ui/user/user-identity';
import FindOrInviteForm from '@/app/ui/find-or-invite-form';
import PendingInvitationsList from '@/app/ui/friends/pending-invitations-list';
import { getPendingRequests } from '@/app/lib/actions/friendships';
import { useFriendshipSocketEvents } from '@/app/lib/hooks/useFriendshipSocketEvents';
import { PostsIcon, ImagesIcon, FriendsIcon, SettingsIcon, ProfileIcon } from '@/app/ui/icons/tab-icons';
import SignOutButton from '@/app/ui/auth/signout-button';
import DeleteAccountSection from '@/app/settings/delete-account-section';
import AdminDeleteButton from '@/app/settings/admin-delete-button';
import { UserRole } from '@iam/shared-types';
import type { ContentItem } from '@/app/lib/definitions/content';
import type { FriendRequestPayload } from '@/app/lib/socket/events';
import type { Image as ImageType } from '@/app/lib/definitions/image';

type Tab = 'posts' | 'images' | 'friends' | 'settings' | 'profile';

const CONTENT_TABS: { value: Tab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { value: 'profile', label: 'Profile', icon: ProfileIcon },
    { value: 'posts', label: 'Posts', icon: PostsIcon },
    { value: 'images', label: 'Images', icon: ImagesIcon },
    { value: 'friends', label: 'Friends', icon: FriendsIcon },
    { value: 'settings', label: 'Settings', icon: SettingsIcon },
];

const ALL_VALID_TABS = new Set(CONTENT_TABS.map(t => t.value));

interface ProfilePageProps {
    username: string;
    userId: string;
    isOwnProfile: boolean;
    initialContent: ContentItem[];
    avatar?: ImageType | null;
    role?: string;
    createdAt?: string;
}

export default function ProfilePage({ username, userId, isOwnProfile, initialContent, avatar, role, createdAt }: ProfilePageProps) {
    const router = useRouter();
    const { user: currentUser } = useUser();
    const isAdmin = currentUser?.role === UserRole.Admin;
    const searchParams = useSearchParams();
    const rawTab = searchParams.get('t') as Tab | null;
    const activeTab: Tab = isOwnProfile && rawTab && ALL_VALID_TABS.has(rawTab) ? rawTab : 'profile';
    const [entryTrigger, setEntryTrigger] = useState(0);
    const [uploadTrigger, setUploadTrigger] = useState(0);
    const [pendingCount, setPendingCount] = useState(0);
    const [findModalOpen, setFindModalOpen] = useState(false);
    const [inviteRefreshTrigger, setInviteRefreshTrigger] = useState(0);

    useEffect(() => {
        if (!isOwnProfile) return;
        getPendingRequests().then(r => setPendingCount(r.length)).catch(() => {});
    }, [isOwnProfile]);

    useFriendshipSocketEvents({
        isCurrentUser: isOwnProfile,
        onFriendRequestSent: (_payload: FriendRequestPayload) => setPendingCount(n => n + 1),
    });


    const headerTabs = [
        {
            value: 'profile' as const,
            label: 'Profile',
            icon: ProfileIcon,
        },
        {
            value: 'posts' as const,
            label: 'Posts',
            icon: PostsIcon,
            action: (
                <button
                    onClick={() => setEntryTrigger(n => n + 1)}
                    className='flex items-center text-sky-200 hover:text-white transition-colors cursor-pointer'
                    aria-label='Add entry'
                >
                    <DocumentPlusIcon className='w-7 h-7' />
                </button>
            ),
        },
        {
            value: 'images' as const,
            label: 'Images',
            icon: ImagesIcon,
            action: (
                <button
                    onClick={() => setUploadTrigger(n => n + 1)}
                    className='flex items-center text-white hover:text-sky-300 transition-colors cursor-pointer'
                    aria-label='Upload image'
                >
                    <ArrowUpTrayIcon className='w-6 h-6' />
                </button>
            ),
        },
        {
            value: 'friends' as const,
            label: 'Friends',
            icon: FriendsIcon,
            badge: pendingCount,
            action: (
                <button
                    onClick={() => setFindModalOpen(true)}
                    className='flex items-center text-sky-200 hover:text-white transition-colors cursor-pointer'
                    aria-label='Find users'
                >
                    <MagnifyingGlassIcon className='w-6 h-6' />
                </button>
            ),
        },
        {
            value: 'settings' as const,
            label: 'Settings',
            icon: SettingsIcon,
            action: <SignOutButton variant='labeled' />,
        },
    ];

    return (
        <>
        {isOwnProfile ? (
            <TabBar tabs={headerTabs} activeTab={activeTab} onTabChange={(t) => router.push(`?t=${t}`, { scroll: false })} />
        ) : (
            <HeaderBar className='px-4 justify-between text-white border-b border-gray-700'>
                <UserIdentity username={username} avatar={avatar} size={40} />
                <div className='flex items-center gap-2'>
                    <MessageButton userId={userId} username={username} />
                    <FriendshipButton userId={userId} username={username} />
                </div>
            </HeaderBar>
        )}
        <PageContent key={activeTab}>
            {activeTab === 'posts' && (
                <PageContentList>
                    <EntryList
                        initialContent={initialContent}
                        editable={isOwnProfile}
                        triggerAdd={entryTrigger}
                    />
                </PageContentList>
            )}
            {activeTab === 'images' && (
                <PageContentList>
                    <ImagesClient
                        userId={userId}
                        authorized={isOwnProfile}
                        triggerUpload={uploadTrigger}
                    />
                </PageContentList>
            )}
            {activeTab === 'friends' && (
                <PageContentList>
                    {isOwnProfile && <PendingInvitationsList refreshTrigger={inviteRefreshTrigger} />}
                    <FriendsView userId={userId} isOwnProfile={isOwnProfile} />
                </PageContentList>
            )}
            {activeTab === 'settings' && (
                <PageContentList>
                    <div className='flex flex-col gap-2 py-2 px-2'>
                        <h3 className='text-sm font-semibold text-gray-500 uppercase tracking-wide'>Delete Account</h3>
                        <DeleteAccountSection />
                    </div>
                </PageContentList>
            )}
            {activeTab === 'profile' && (
                <PageContentList>
                    <div className='flex flex-col items-center gap-6 py-8 px-2'>
                        <UserIdentity username={username} avatar={avatar} size={80} stacked />
                        <div className='flex flex-col gap-3 w-full max-w-xs'>
                            <div className='flex justify-between text-sm'>
                                <span className='text-gray-500'>Username</span>
                                <span className='text-white font-medium'>{username}</span>
                            </div>
                            {role && (
                                <div className='flex justify-between text-sm'>
                                    <span className='text-gray-500'>Role</span>
                                    <span className='text-white font-medium capitalize'>{role}</span>
                                </div>
                            )}
                            {createdAt && (
                                <div className='flex justify-between text-sm'>
                                    <span className='text-gray-500'>Member since</span>
                                    <span className='text-white font-medium'>
                                        {new Date(createdAt).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                                    </span>
                                </div>
                            )}
                        </div>
                    </div>
                </PageContentList>
            )}
        </PageContent>
        {isOwnProfile && (
            <Modal
                isOpen={findModalOpen}
                onClose={() => setFindModalOpen(false)}
                className='bg-black/80'
                contentClassName='relative w-full max-w-[375px]'
            >
                <FindOrInviteForm
                    dark
                    onClose={() => setFindModalOpen(false)}
                    onInviteSent={() => setInviteRefreshTrigger(n => n + 1)}
                />
            </Modal>
        )}
        </>
    );
}
