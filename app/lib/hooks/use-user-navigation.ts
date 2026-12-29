
'use client';

import { useRouter } from 'next/navigation';
import { useUser } from '@/app/lib/providers/user-provider';

export function useUserNavigation() {
  const router = useRouter();
  const { user } = useUser();

  const navigateToUser = (username: string) => {
    if (user?.username === username) {
      router.push('/profile');
    } else {
      router.push(`/users/${username}`);
    }
  };

  return { navigateToUser };
}
