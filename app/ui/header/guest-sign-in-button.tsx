'use client';

import { Button } from '@iam/ui';
import { useAuthModal } from '@/app/lib/providers/auth-modal-provider';

export default function GuestSignInButton() {
    const { openAuthModal } = useAuthModal();
    return (
        <Button onClick={openAuthModal} size='sm' className='bg-black text-white border border-white rounded-lg'>
            Sign in
        </Button>
    );
}
