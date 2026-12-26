'use client';

import { UserAvatar } from '@iam/ui';
import { useUser } from '@/app/lib/providers/user-provider';
import { usePokerBalance } from '@/app/games/poker/lib/hooks/use-poker-balance';

interface PreJoinPlayerRowProps {
  onJoin: () => void;
}

export default function PreJoinPlayerRow({ onJoin }: PreJoinPlayerRowProps) {
  const { user } = useUser();
  const chipCount = usePokerBalance();

  if (!user) return null;

  return (
    <div className='poker-player-row relative flex flex-col w-[144px]'>
      <div className='opacity-60 flex gap-1.5 px-1.5 pt-2 pb-1 flex-row'>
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
      <div className='flex flex-1 flex-row items-center justify-center px-1.5 pb-1'>
        <button
          onClick={onJoin}
          className='px-4 py-1.5 rounded-full bg-green-600 hover:bg-green-500 active:bg-green-700 text-white text-sm font-semibold transition-colors'
        >
          Play
        </button>
      </div>
    </div>
  );
}
