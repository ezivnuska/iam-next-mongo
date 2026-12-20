'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { TabBar, EmptyState, PageSectionHeader, DocumentPlusIcon, ReceiptIcon, CubeIcon, StoreIcon } from '@iam/ui';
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
    orders: ApiOrder[];
    products: ApiProduct[];
    vendor: VendorProfile;
    currentUserId: string;
    currentUserRole: UserRole;
}

export default function VendorPage({ orders, products, vendor, currentUserId, currentUserRole }: VendorPageProps) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const rawTab = searchParams.get('t') as Tab | null;
    const activeTab: Tab = rawTab && VALID_TABS.has(rawTab) ? rawTab : 'orders';
    const [addTrigger, setAddTrigger] = useState(0);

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
                    <PageSectionHeader title='Orders' subtitle='Incoming orders for your products' />
                    {orders.length === 0 ? (
                        <EmptyState message='No orders yet.' />
                    ) : (
                        <div className='flex flex-col gap-3 p-4'>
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
                    <PageSectionHeader title='Storefront' subtitle='Your public listing' />
                    <div className='flex items-center gap-4 px-4 py-6 border-b border-gray-800'>
                        {vendor.imgUrl ? (
                            <img src={vendor.imgUrl} alt={vendor.username} className='w-16 h-16 rounded-full object-cover shrink-0' />
                        ) : (
                            <div className='w-16 h-16 rounded-full bg-gray-700 flex items-center justify-center shrink-0'>
                                <span className='text-gray-300 text-xl font-medium'>{vendor.username[0].toUpperCase()}</span>
                            </div>
                        )}
                        <div className='flex flex-col gap-1'>
                            <span className='text-white font-semibold text-lg'>{vendor.username}</span>
                            {vendor.bio && <span className='text-gray-400 text-sm'>{vendor.bio}</span>}
                        </div>
                    </div>
                    <div className='px-4 py-4'>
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
