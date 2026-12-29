"use client";

import { useEffect, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { useAuthModal } from '@/app/lib/providers/auth-modal-provider';
import { useUser } from '@/app/lib/providers/user-provider';

export default function AuthRedirectHandler() {
  const searchParams = useSearchParams();
  const { openAuthModal } = useAuthModal();
  const { user } = useUser();
  const hasTriggered = useRef(false);

  useEffect(() => {
    const authRequired = searchParams.get('auth') === 'required';
    const callbackUrl = searchParams.get('callbackUrl');

    if (authRequired && !user && callbackUrl && !hasTriggered.current) {
      hasTriggered.current = true;
      sessionStorage.setItem('authCallbackUrl', callbackUrl);
      openAuthModal();

      const url = new URL(window.location.href);
      url.searchParams.delete('auth');
      url.searchParams.delete('callbackUrl');
      window.history.replaceState({}, '', url.toString());
    }
  }, [searchParams, openAuthModal, user]);

  return null;
}
