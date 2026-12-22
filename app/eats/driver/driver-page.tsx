'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { TabBar, EmptyState, TruckIcon, ClockIcon } from '@iam/ui';
import OrderCard from '@/app/eats/ui/shop/order-card';
import DriverAvailabilityToggle from '@/app/eats/ui/shop/driver-availability-toggle';
import { useSocket } from '@/app/lib/providers/socket-provider';
import type { ApiOrder, UserRole } from '@iam/shared-types';

type Tab = 'current' | 'pending';

const TABS = [
    { value: 'current' as Tab, label: 'Current', icon: TruckIcon },
    { value: 'pending' as Tab, label: 'Pending', icon: ClockIcon },
];

const VALID_TABS = new Set(TABS.map(t => t.value));

interface DriverPageProps {
    currentOrders: ApiOrder[];
    initialPendingOrders: ApiOrder[];
    available: boolean;
    currentUserId: string;
    currentUserRole: UserRole;
}

export default function DriverPage({
    currentOrders,
    initialPendingOrders,
    available,
    currentUserId,
    currentUserRole,
}: DriverPageProps) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const rawTab = searchParams.get('t') as Tab | null;
    const activeTab: Tab = rawTab && VALID_TABS.has(rawTab) ? rawTab : 'current';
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
            <div className='flex items-center pr-4'>
                <div className='flex-1 min-w-0'>
                    <TabBar tabs={TABS} activeTab={activeTab} onTabChange={t => router.push(`?t=${t}`, { scroll: false })} />
                </div>
                <DriverAvailabilityToggle initialAvailable={available} />
            </div>

            {activeTab === 'current' && (
                <div className='flex flex-col'>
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
