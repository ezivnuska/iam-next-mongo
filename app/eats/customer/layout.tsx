export const dynamic = 'force-dynamic';
export const metadata = { title: 'IAM Eats' };

import { redirect } from 'next/navigation';
import { requireAuth } from '@/app/lib/utils/auth';
import { CartProvider } from '@/app/eats/ui/shop/cart-context';
import CartBar from '@/app/eats/ui/shop/cart-bar';
import EatsTabNav from '@/app/eats/ui/eats-tab-nav';

export default async function CustomerLayout({ children }: { children: React.ReactNode }) {
    try {
        await requireAuth();
    } catch {
        redirect('/signin?callbackUrl=/eats/customer');
    }

    return (
        <CartProvider>
            <EatsTabNav />
            {children}
            <CartBar />
        </CartProvider>
    );
}
