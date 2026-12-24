'use client';

import clsx from 'clsx';
import { UserAvatar } from '@iam/ui';
import { useGameState } from '@/app/games/poker/lib/providers/poker-provider';
import type { Player } from '@/app/games/poker/lib/definitions/poker';
import Hand from './player-hand';

interface PlayerRowProps {
    player: Player;
    isCurrentUser: boolean;
    isDealer: boolean;
    className?: string;
    vertical?: boolean;
}

export default function PlayerRow({
    player,
    isCurrentUser,
    isDealer,
    className,
    vertical,
}: PlayerRowProps) {
    const { winner, locked } = useGameState();

    const usernameRow = (
        <div className='flex items-center gap-1 min-w-0'>
            <span className='text-base font-medium truncate text-white'>{player.username}</span>
            {isDealer && locked && !winner && (
                <span className='flex items-center justify-center w-3.5 h-3.5 rounded-full bg-yellow-500 text-black text-[9px] font-bold shrink-0'>D</span>
            )}
        </div>
    );

    const chipsRow = (
        <div className='flex items-center'>
            {player.isAllIn && !winner ? (
                <span className='text-white px-1 py-0 bg-red-500 rounded text-[10px] font-bold leading-tight'>ALL-IN</span>
            ) : (
                <span className='text-base font-bold text-yellow-400'>{player.chipCount}</span>
            )}
        </div>
    );

    const handRow = isCurrentUser && (
        <div className='flex flex-1 flex-row items-center justify-center px-1.5 pb-1 border border-white'>
            {player.hand.length > 0
                ? <Hand cards={player.hand} hidden={false} />
                : <div className='h-28' />
            }
        </div>
    );

    return (
        <div className={clsx(
            'poker-player-row relative flex flex-col w-full flex-1 overflow-hidden rounded-lg transition-all duration-300',
            className,
        )}>
            <div className={`flex flex-row pt-2 pb-1 ${vertical ? 'gap-1.5 px-1.5' : 'gap-3 px-3'}`}>
                <div className='w-12 h-12'>
                    <UserAvatar username={player.username} isAI={player.isAI} />
                </div>
                <div className='flex flex-col min-w-0 flex-1'>
                    {usernameRow}
                    {chipsRow}
                </div>
            </div>
            {handRow}
        </div>
    );
}
