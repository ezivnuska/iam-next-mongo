export const dynamic = 'force-dynamic';

import { redirect } from 'next/navigation';
import { requireAuth } from '@/app/lib/utils/auth';
import EatsTabNav from '@/app/eats/ui/eats-tab-nav';

export default async function VendorLayout({ children }: { children: React.ReactNode }) {
    let session;
    try {
        session = await requireAuth();
    } catch {
        const mainAppUrl = process.env.NEXT_PUBLIC_MAIN_APP_URL;
        redirect(mainAppUrl ? `${mainAppUrl}/signin?callbackUrl=/eats/vendor` : '/');
    }

    if (session.role !== 'vendor' && session.role !== 'admin') redirect('/');

    return (
        <>
            <EatsTabNav role='vendor' />
            {children}
        </>
    );
}
