export const dynamic = 'force-dynamic';

import { redirect } from 'next/navigation';
import { auth } from '@/app/lib/auth';

export default async function EatsPage() {
    const session = await auth();
    const role = session?.user?.role;

    if (role === 'vendor') redirect('/eats/vendor');
    if (role === 'driver') redirect('/eats/driver/tasks');
    redirect('/eats/customer/vendors');
}
