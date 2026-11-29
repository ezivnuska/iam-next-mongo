'use client';

import { useEffect, useRef } from 'react';
import { useAuthModal } from '@/app/lib/providers/auth-modal-provider';

export default function AutoOpenAuthModal() {
    const { openAuthModal } = useAuthModal();
    const fired = useRef(false);
    useEffect(() => {
        if (!fired.current) {
            fired.current = true;
            openAuthModal();
        }
    }, [openAuthModal]);
    return null;
}
