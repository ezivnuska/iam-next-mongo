export const dynamic = 'force-dynamic';

import { redirect } from 'next/navigation';
import { requireAuth } from '@/app/lib/utils/auth';

interface Props {
    children: React.ReactNode;
    params: Promise<{ username: string }>;
}

export default async function UserLayout({ children, params }: Props) {
    const { username } = await params;
    try {
        await requireAuth();
    } catch {
        redirect(`/?auth=required&callbackUrl=/users/${username}`);
    }
    return <>{children}</>;
}
