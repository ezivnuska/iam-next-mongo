'use client';

import clsx from 'clsx';
import { UserAvatar } from '@iam/ui';
import { useGameState } from '@/app/games/poker/lib/providers/poker-provider';
import type { Player } from '@/app/games/poker/lib/definitions/poker';

interface PlayerRowHeaderProps {
    player: Player;
    isDealer: boolean;
    reverse?: boolean;
}

export default function PlayerRowHeader({ player, isDealer, reverse }: PlayerRowHeaderProps) {
    const { winner, locked } = useGameState();

    return (
        <div className={clsx('flex gap-3 px-1.5 pt-2 pb-1 rounded-lg transition-opacity duration-300 shadow-[0_0_8px_3px_rgb(107_114_128_/_0.5)]', { 'flex-row-reverse': reverse, 'opacity-60': !locked })}>
            <div className='w-12 h-12'>
                <UserAvatar username={player.username} isAI={player.isAI} />
            </div>
            <div className={clsx('flex flex-col min-w-0 flex-1', { 'items-end': reverse })}>
                <span className='text-base font-medium truncate text-white'>{player.username}</span>
                <div className={clsx('flex items-center gap-1', { 'flex-row-reverse': reverse })}>
                    {player.isAllIn && !winner ? (
                        <span className='text-white px-1 py-0 bg-red-500 rounded text-[10px] font-bold leading-tight'>ALL-IN</span>
                    ) : (
                        <span className='text-base font-bold text-yellow-400'>{player.chipCount}</span>
                    )}
                    {isDealer && locked && !winner && (
                        <span className='flex items-center justify-center w-3.5 h-3.5 rounded-full bg-yellow-500 text-black text-[9px] font-bold shrink-0'>D</span>
                    )}
                </div>
            </div>
        </div>
    );
}
