'use client';

import clsx from 'clsx';
import { UserAvatar } from '@iam/ui';
import { useGameState } from '@/app/games/poker/lib/providers/poker-provider';
import type { Player } from '@/app/games/poker/lib/definitions/poker';

interface PlayerRowProps {
    player: Player;
    index: number;
    currentPlayerIndex: number;
    isCurrentUser: boolean;
    isDealer: boolean;
    isPendingLeave?: boolean;
    isBlindPosting?: boolean;
    vertical?: boolean;
}

export default function PlayerRow({
    player,
    index,
    currentPlayerIndex,
    isCurrentUser,
    isDealer,
    isPendingLeave,
    isBlindPosting,
    vertical,
}: PlayerRowProps) {
    const { winner, locked } = useGameState();
    const isCurrentPlayer = index === currentPlayerIndex;
    const isWinner = player.id === winner?.winnerId;
    const isActive = isCurrentPlayer && !player.folded;

    const stateClasses = {
        'opacity-50': player.isAway || player.folded || isPendingLeave,
        'nm-active bg-black/30 shadow-[0_0_16px_rgba(74,222,128,0.65)] ring-1 ring-green-400': isActive && !isWinner,
        'nm-blind bg-green-900 ring-1 ring-blue-300': !isActive && !isWinner && !!isBlindPosting,
        'bg-green-900 ring-1 ring-white/15': !isActive && !isWinner && !isBlindPosting,
        'nm-winner ring-2 ring-yellow-400': isWinner,
    };

    if (vertical) {
        return (
            <div className={clsx(
                'poker-player-row relative flex flex-col items-center gap-1 px-1.5 pt-2 pb-2 w-[80px] overflow-hidden rounded-lg transition-all duration-300',
                stateClasses,
            )}>
                <div className='w-[36px] h-[36px] shrink-0'>
                    <UserAvatar username={player.username} isAI={player.isAI} />
                </div>

                <span className='text-[11px] font-medium truncate w-full text-center text-white leading-none'>
                    {player.username}
                </span>

                <div className='flex items-center justify-center gap-0.5'>
                    {player.isAllIn && !winner ? (
                        <span className='text-white px-1 py-0 bg-red-500 rounded text-[10px] font-bold leading-tight'>ALL-IN</span>
                    ) : (
                        <span className='text-[11px] text-gray-400'>{player.chipCount}</span>
                    )}
                    {isDealer && locked && !winner && (
                        <span className='flex items-center justify-center w-3.5 h-3.5 rounded-full bg-yellow-500 text-black text-[9px] font-bold shrink-0'>D</span>
                    )}
                </div>

            </div>
        );
    }

    return (
        <div className={clsx(
            'poker-player-row relative flex items-center gap-3 px-3 py-2 h-[76px] overflow-hidden rounded-lg transition-all duration-300',
            stateClasses,
        )}>
            <div className='w-[50px] h-[50px] shrink-0'>
                <UserAvatar username={player.username} isAI={player.isAI} />
            </div>

            <div className='flex flex-col min-w-0 flex-1'>
                <span className='text-base font-medium truncate text-white'>{player.username}</span>
                <div className='flex items-center gap-1'>
                    {player.isAllIn && !winner ? (
                        <span className='text-white px-1 py-0.5 bg-red-500 rounded text-xs font-bold'>ALL-IN</span>
                    ) : (
                        <span className='text-sm text-gray-400'>{player.chipCount}</span>
                    )}
                    {isDealer && locked && !winner && (
                        <span className='flex items-center justify-center w-4 h-4 rounded-full bg-yellow-500 text-black text-[10px] font-bold shrink-0'>D</span>
                    )}
                </div>
            </div>

        </div>
    );
}
