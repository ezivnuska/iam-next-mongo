'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useSocket } from '@/app/lib/providers/socket-provider';
import { TabBar, EmptyState, DocumentPlusIcon, ReceiptIcon, CubeIcon, StoreIcon, UserAvatar } from '@iam/ui';
import Link from 'next/link';
import VendorProducts from '@/app/eats/ui/shop/vendor-products';
import OrderCard from '@/app/eats/ui/shop/order-card';
import type { ApiOrder, ApiProduct, UserRole } from '@iam/shared-types';

type Tab = 'orders' | 'products' | 'storefront';

const TABS = [
    { value: 'orders' as Tab,     label: 'Orders',     icon: ReceiptIcon },
    { value: 'products' as Tab,   label: 'Products',   icon: CubeIcon },
    { value: 'storefront' as Tab, label: 'Storefront', icon: StoreIcon },
];

const VALID_TABS = new Set(TABS.map(t => t.value));

interface VendorProfile {
    id: string;
    username: string;
    bio: string;
    avatar: { id: string; variants: Array<{ size: string; url: string; width: number; height: number }> } | null;
    imgUrl: string | null;
}

interface VendorPageProps {
    initialOrders: ApiOrder[];
    products: ApiProduct[];
    vendor: VendorProfile;
    currentUserId: string;
    currentUserRole: UserRole;
}

export default function VendorPage({ initialOrders, products, vendor, currentUserId, currentUserRole }: VendorPageProps) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const rawTab = searchParams.get('t') as Tab | null;
    const activeTab: Tab = rawTab && VALID_TABS.has(rawTab) ? rawTab : 'orders';
    const [addTrigger, setAddTrigger] = useState(0);
    const [orders, setOrders] = useState(initialOrders);
    const { socket } = useSocket();

    useEffect(() => {
        if (!socket) return;
        const handler = (order: ApiOrder) => setOrders(prev => [order, ...prev]);
        socket.on('order:new', handler);
        return () => { socket.off('order:new', handler); };
    }, [socket]);

    const tabs = TABS.map(t => ({
        ...t,
        action: t.value === 'products' ? (
            <button
                onClick={() => setAddTrigger(n => n + 1)}
                className='flex items-center text-sky-200 hover:text-white transition-colors cursor-pointer'
                aria-label='Add product'
            >
                <DocumentPlusIcon className='w-7 h-7' />
            </button>
        ) : undefined,
    }));

    return (
        <>
            <TabBar tabs={tabs} activeTab={activeTab} onTabChange={t => router.push(`?t=${t}`, { scroll: false })} />

            {activeTab === 'orders' && (
                <div className='flex flex-col'>
                    {orders.length === 0 ? (
                        <EmptyState message='No orders yet.' />
                    ) : (
                        <div className='flex flex-col gap-3 px-2 py-4'>
                            {orders.map(order => (
                                <OrderCard
                                    key={order.id}
                                    order={order}
                                    currentUserId={currentUserId}
                                    currentUserRole={currentUserRole}
                                />
                            ))}
                        </div>
                    )}
                </div>
            )}

            {activeTab === 'products' && (
                <VendorProducts initialProducts={products} triggerAdd={addTrigger} />
            )}

            {activeTab === 'storefront' && (
                <div className='flex flex-col'>
                    <div className='flex items-center gap-4 px-2 py-6 border-b border-gray-800'>
                        <div className='shrink-0 w-16 h-16'>
                            <UserAvatar username={vendor.username} avatarUrl={vendor.imgUrl ?? undefined} size={64} />
                        </div>
                        <div className='flex flex-col gap-1'>
                            <span className='text-white font-semibold text-lg'>{vendor.username}</span>
                            {vendor.bio && <span className='text-gray-400 text-sm'>{vendor.bio}</span>}
                        </div>
                    </div>
                    <div className='px-2 py-4'>
                        <Link
                            href={`/eats/customer/vendors/${vendor.id}`}
                            className='text-sm text-blue-400 hover:text-blue-300 transition-colors'
                        >
                            Preview customer view →
                        </Link>
                    </div>
                </div>
            )}
        </>
    );
}
