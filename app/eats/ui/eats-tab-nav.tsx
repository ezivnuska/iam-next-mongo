'use client';

import { usePathname, useRouter } from 'next/navigation';
import { TabBar, StoreIcon, ReceiptIcon, ClipboardIcon, TruckIcon, ClockIcon } from '@iam/ui';

type EatsRole = 'customer' | 'driver';

const ROLE_TABS: Record<EatsRole, { href: string; label: string; icon: React.ComponentType<{ className?: string }> }[]> = {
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

interface EatsTabNavProps {
    role: EatsRole;
    tabActions?: Record<string, React.ReactNode>;
}

export default function EatsTabNav({ role, tabActions }: EatsTabNavProps) {
    const pathname = usePathname();
    const router = useRouter();
    const tabs = ROLE_TABS[role];
    const activeTab = tabs.find(t => pathname.startsWith(t.href))?.href ?? tabs[0].href;

    return (
        <TabBar
            tabs={tabs.map(t => ({ value: t.href, label: t.label, icon: t.icon, action: tabActions?.[t.href] }))}
            activeTab={activeTab}
            onTabChange={router.push}
        />
    );
}
