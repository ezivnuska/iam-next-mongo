export const dynamic = 'force-dynamic';

import { redirect } from 'next/navigation';
import { requireAuth } from '@/app/lib/utils/auth';
import EatsTabNav from '@/app/eats/ui/eats-tab-nav';

export default async function DriverLayout({ children }: { children: React.ReactNode }) {
    let session;
    try {
        session = await requireAuth();
    } catch {
        const mainAppUrl = process.env.NEXT_PUBLIC_MAIN_APP_URL;
        redirect(mainAppUrl ? `${mainAppUrl}/signin?callbackUrl=/eats/driver` : '/');
    }

    if (session.role !== 'driver' && session.role !== 'admin') redirect('/');

    return (
        <>
            <EatsTabNav role='driver' />
            {children}
        </>
    );
}
