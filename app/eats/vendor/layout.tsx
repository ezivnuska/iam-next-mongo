export const dynamic = 'force-dynamic';
export const metadata = { title: 'IAM Eats' };

import { redirect } from 'next/navigation';
import { requireAuth } from '@/app/lib/utils/auth';

export default async function VendorLayout({ children }: { children: React.ReactNode }) {
    let session;
    try {
        session = await requireAuth();
    } catch {
        redirect('/signin?callbackUrl=/eats/vendor');
    }

    if (session.role !== 'vendor' && session.role !== 'admin') redirect('/');

    return <>{children}</>;
}
