'use client';

import clsx from 'clsx';
import { useUser } from '@/app/lib/providers/user-provider';
import { usePokerBalance } from '@/app/games/poker/lib/hooks/use-poker-balance';
import { useScreenOrientation } from '@/app/games/lib/hooks/use-screen-orientation';

export default function PreJoinPlayerRow() {
  const { user } = useUser();
  const chipCount = usePokerBalance();
  const isLandscape = useScreenOrientation() === 'landscape';

  if (!user) return null;

  return (
    <div className='poker-player-row flex flex-col w-[30%] min-w-0 px-2'>
      <div className={clsx(
        'pb-1 min-w-0 w-full',
        isLandscape
          ? 'flex items-center justify-between'
          : 'flex flex-col items-start',
      )}>
        <span className='text-sm font-semibold text-white truncate min-w-0'>{user.username}</span>
        <span className={clsx('text-sm font-bold text-yellow-400', isLandscape && 'flex-1 text-center')}>{chipCount ?? '…'}</span>
      </div>
      <div className='h-28 opacity-60' />
    </div>
  );
}
