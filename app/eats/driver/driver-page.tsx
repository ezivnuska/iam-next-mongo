'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { TabBar, EmptyState, PageSectionHeader, ClipboardIcon, TruckIcon, ClockIcon } from '@iam/ui';
import OrderCard from '@/app/eats/ui/shop/order-card';
import DriverAvailabilityToggle from '@/app/eats/ui/shop/driver-availability-toggle';
import { useSocket } from '@/app/lib/providers/socket-provider';
import type { ApiOrder, UserRole } from '@iam/shared-types';

type Tab = 'tasks' | 'current' | 'pending';

const TABS = [
    { value: 'tasks' as Tab,   label: 'Tasks',   icon: ClipboardIcon },
    { value: 'current' as Tab, label: 'Current', icon: TruckIcon },
    { value: 'pending' as Tab, label: 'Pending', icon: ClockIcon },
];

const VALID_TABS = new Set(TABS.map(t => t.value));

interface DriverPageProps {
    currentOrders: ApiOrder[];
    initialPendingOrders: ApiOrder[];
    currentCount: number;
    available: boolean;
    currentUserId: string;
    currentUserRole: UserRole;
}

export default function DriverPage({
    currentOrders,
    initialPendingOrders,
    currentCount,
    available,
    currentUserId,
    currentUserRole,
}: DriverPageProps) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const rawTab = searchParams.get('t') as Tab | null;
    const activeTab: Tab = rawTab && VALID_TABS.has(rawTab) ? rawTab : 'tasks';
    const [pendingOrders, setPendingOrders] = useState(initialPendingOrders);
    const { socket, isRegistered } = useSocket();

    useEffect(() => {
        if (!socket || !isRegistered) return;
        socket.emit('driver:watch');
        const handler = (order: ApiOrder) => setPendingOrders(prev =>
            prev.some(o => o.id === order.id) ? prev : [order, ...prev]
        );
        socket.on('order:pending', handler);
        return () => {
            socket.emit('driver:unwatch');
            socket.off('order:pending', handler);
        };
    }, [socket, isRegistered]);

    return (
        <>
            <TabBar tabs={TABS} activeTab={activeTab} onTabChange={t => router.push(`?t=${t}`, { scroll: false })} />

            {activeTab === 'tasks' && (
                <div className='flex flex-col'>
                    <PageSectionHeader
                        title='My Tasks'
                        subtitle='Driver hub'
                        actions={<DriverAvailabilityToggle initialAvailable={available} />}
                    />
                    <div className='flex flex-col gap-2 p-4'>
                        <button
                            onClick={() => router.push('?t=current', { scroll: false })}
                            className='flex items-center justify-between px-4 py-4 rounded-xl bg-gray-900 border border-gray-800 hover:bg-gray-800 transition-colors text-left'
                        >
                            <div className='flex flex-col gap-0.5'>
                                <span className='text-white font-medium'>Current Deliveries</span>
                                <span className='text-gray-400 text-sm'>Your active assignments</span>
                            </div>
                            <span className={`text-2xl font-bold ${currentCount > 0 ? 'text-blue-400' : 'text-gray-600'}`}>
                                {currentCount}
                            </span>
                        </button>
                        <button
                            onClick={() => router.push('?t=pending', { scroll: false })}
                            className='flex items-center justify-between px-4 py-4 rounded-xl bg-gray-900 border border-gray-800 hover:bg-gray-800 transition-colors text-left'
                        >
                            <div className='flex flex-col gap-0.5'>
                                <span className='text-white font-medium'>Pending Deliveries</span>
                                <span className='text-gray-400 text-sm'>Available to accept</span>
                            </div>
                            <span className={`text-2xl font-bold ${pendingOrders.length > 0 ? 'text-amber-400' : 'text-gray-600'}`}>
                                {pendingOrders.length}
                            </span>
                        </button>
                    </div>
                </div>
            )}

            {activeTab === 'current' && (
                <div className='flex flex-col'>
                    <PageSectionHeader title='Current Deliveries' subtitle='Your active assignments' />
                    {currentOrders.length === 0 ? (
                        <EmptyState message='No active deliveries.' />
                    ) : (
                        <div className='flex flex-col gap-3 p-4'>
                            {currentOrders.map(order => (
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

            {activeTab === 'pending' && (
                <div className='flex flex-col'>
                    <PageSectionHeader title='Pending Deliveries' subtitle='Orders available to accept' />
                    {pendingOrders.length === 0 ? (
                        <EmptyState message='No pending deliveries.' />
                    ) : (
                        <div className='flex flex-col gap-3 p-4'>
                            {pendingOrders.map(order => (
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
        </>
    );
}
