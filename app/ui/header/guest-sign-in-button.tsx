'use client';

import { Button } from '@iam/ui';
import { useAuthModal } from '@/app/lib/providers/auth-modal-provider';

export default function GuestSignInButton() {
    const { openAuthModal } = useAuthModal();
    return (
        <Button onClick={openAuthModal} size='sm' className='bg-transparent text-sky-200 enabled:hover:bg-transparent hover:text-white active:bg-transparent'>
            Sign in
        </Button>
    );
}
