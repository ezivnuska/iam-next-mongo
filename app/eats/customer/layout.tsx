export const dynamic = 'force-dynamic';

import { redirect } from 'next/navigation';
import { requireAuth } from '@/app/lib/utils/auth';
import { CartProvider } from '@/app/eats/ui/shop/cart-context';
import CartBar from '@/app/eats/ui/shop/cart-bar';
import EatsTabNav from '@/app/eats/ui/eats-tab-nav';

export default async function CustomerLayout({ children }: { children: React.ReactNode }) {
    try {
        await requireAuth();
    } catch {
        const mainAppUrl = process.env.NEXT_PUBLIC_MAIN_APP_URL;
        redirect(mainAppUrl ? `${mainAppUrl}/signin?callbackUrl=/eats/customer` : '/');
    }

    return (
        <CartProvider>
            <EatsTabNav role='customer' />
            {children}
            <CartBar />
        </CartProvider>
    );
}
