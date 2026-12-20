'use client';

import { usePathname, useRouter } from 'next/navigation';
import { TabBar, StoreIcon, ReceiptIcon } from '@iam/ui';

const TABS = [
    { href: '/eats/customer/vendors', label: 'Shop',   icon: StoreIcon },
    { href: '/eats/customer/orders',  label: 'Orders', icon: ReceiptIcon },
];

export default function EatsTabNav() {
    const pathname = usePathname();
    const router = useRouter();
    const activeTab = TABS.find(t => pathname.startsWith(t.href))?.href ?? TABS[0].href;

    return (
        <TabBar
            tabs={TABS.map(t => ({ value: t.href, label: t.label, icon: t.icon }))}
            activeTab={activeTab}
            onTabChange={router.push}
        />
    );
}
