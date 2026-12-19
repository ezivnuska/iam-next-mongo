'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { TabBar, StoreIcon, ReceiptIcon, CubeIcon, ClipboardIcon, TruckIcon, ClockIcon, useFooter } from '@iam/ui';

type EatsRole = 'vendor' | 'customer' | 'driver';

const ROLE_TABS: Record<EatsRole, { href: string; label: string; icon: React.ComponentType<{ className?: string }> }[]> = {
    vendor: [
        { href: '/eats/vendor/orders',     label: 'Orders',     icon: ReceiptIcon },
        { href: '/eats/vendor/products',   label: 'Products',   icon: CubeIcon },
        { href: '/eats/vendor/storefront', label: 'Storefront', icon: StoreIcon },
    ],
    customer: [
        { href: '/eats/customer/vendors', label: 'Shop',   icon: StoreIcon },
        { href: '/eats/customer/orders',  label: 'Orders', icon: ReceiptIcon },
    ],
    driver: [
        { href: '/eats/driver/tasks',          label: 'Tasks',   icon: ClipboardIcon },
        { href: '/eats/driver/orders/current', label: 'Current', icon: TruckIcon },
        { href: '/eats/driver/orders/pending', label: 'Pending', icon: ClockIcon },
    ],
};

export default function EatsTabNav({ role }: { role: EatsRole }) {
    const pathname = usePathname();
    const router = useRouter();
    const { setFooter } = useFooter();
    const tabs = ROLE_TABS[role];
    const activeTab = tabs.find(t => pathname.startsWith(t.href))?.href ?? tabs[0].href;

    useEffect(() => {
        setFooter(
            <TabBar
                tabs={tabs.map(t => ({ value: t.href, label: t.label, icon: t.icon }))}
                activeTab={activeTab}
                onTabChange={router.push}
            />
        );
        return () => setFooter(null);
    }, [activeTab, role]);

    return null;
}
