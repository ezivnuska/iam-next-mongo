export const dynamic = 'force-dynamic';
export const metadata = { title: 'IAM Eats' };

import { redirect } from 'next/navigation';
import { requireAuth } from '@/app/lib/utils/auth';

export default async function DriverLayout({ children }: { children: React.ReactNode }) {
    let session;
    try {
        session = await requireAuth();
    } catch {
        redirect('/signin?callbackUrl=/eats/driver');
    }

    if (session.role !== 'driver' && session.role !== 'admin') redirect('/');

    return <>{children}</>;
}
