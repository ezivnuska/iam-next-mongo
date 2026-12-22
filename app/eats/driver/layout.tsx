export const dynamic = 'force-dynamic';
export const metadata = { title: 'IAM Eats' };

import { redirect } from 'next/navigation';
import { requireAnyRole, UnauthorizedError } from '@/app/lib/utils/auth';
import { UserRole } from '@/app/lib/definitions/user';

export default async function DriverLayout({ children }: { children: React.ReactNode }) {
    try {
        await requireAnyRole([UserRole.Driver, UserRole.Admin]);
    } catch (e) {
        if (e instanceof UnauthorizedError) redirect('/signin?callbackUrl=/eats/driver');
        redirect('/');
    }

    return <>{children}</>;
}
