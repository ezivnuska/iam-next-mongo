'use client';

import { Button } from '@iam/ui';
import { useAuthModal } from '@/app/lib/providers/auth-modal-provider';

export default function GuestSignInButton() {
    const { openAuthModal } = useAuthModal();
    return (
        <Button onClick={openAuthModal} size='sm' className='bg-sky-200 text-gray-900 hover:bg-sky-300'>
            Sign in
        </Button>
    );
}
