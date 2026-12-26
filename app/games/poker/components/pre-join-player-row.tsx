'use client';

import { UserAvatar } from '@iam/ui';
import { useUser } from '@/app/lib/providers/user-provider';
import { usePokerBalance } from '@/app/games/poker/lib/hooks/use-poker-balance';

export default function PreJoinPlayerRow() {
  const { user } = useUser();
  const chipCount = usePokerBalance();

  if (!user) return null;

  return (
    <div className='poker-player-row flex flex-col w-[144px]'>
      <div className='opacity-60 flex gap-3 p-2 rounded-lg shadow-[0_0_8px_3px_rgb(107_114_128_/_0.5)]'>
        <div className='w-12 h-12'>
          <UserAvatar username={user.username} isAI={false} />
        </div>
        <div className='flex flex-col min-w-0 flex-1'>
          <span className='text-base font-medium truncate text-white'>{user.username}</span>
          <span className='text-base font-bold text-yellow-400'>
            {chipCount ?? '…'}
          </span>
        </div>
      </div>
      <div className='h-28' />
    </div>
  );
}
