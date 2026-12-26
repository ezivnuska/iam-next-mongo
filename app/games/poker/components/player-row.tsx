'use client';

import clsx from 'clsx';
import { UserAvatar } from '@iam/ui';
import { useGameState } from '@/app/games/poker/lib/providers/poker-provider';
import { useScreenOrientation } from '@/app/games/lib/hooks/use-screen-orientation';
import type { Card, Player } from '@/app/games/poker/lib/definitions/poker';
import Hand from './player-hand';

const HIDDEN_HAND: Card[] = [
    { id: 'ph-0', type: 0, suit: 'spades', color: '', label: '', symbol: '' },
    { id: 'ph-1', type: 0, suit: 'spades', color: '', label: '', symbol: '' },
];

interface PlayerRowProps {
    player: Player;
    isCurrentUser: boolean;
    isDealer: boolean;
    className?: string;
    reverse?: boolean;
    winningIds?: Set<string>;
}

export default function PlayerRow({
    player,
    isCurrentUser,
    isDealer,
    className,
    reverse,
    winningIds,
}: PlayerRowProps) {
    const { winner, locked } = useGameState();
    const isLandscape = useScreenOrientation() === 'landscape';
    const handScale = isLandscape ? 'scale-[0.81]' : 'scale-90';

    const chipsRow = (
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
    );

    const revealHand = !!winner && !player.folded;
    const showFaceUp = (isCurrentUser || revealHand) && player.hand.length > 0;
    const handRow = (
        <div className='flex flex-1 flex-row items-center justify-center px-1.5 pb-1'>
            {showFaceUp
                ? <div className={handScale}><Hand cards={player.hand} hidden={false} winningIds={winningIds} /></div>
                : isCurrentUser
                    ? <div className='h-28' />
                    : locked
                        ? <div className={handScale}><Hand cards={HIDDEN_HAND} hidden={true} /></div>
                        : <div className='h-28' />
            }
        </div>
    );

    return (
        <div className={clsx(
            'poker-player-row relative flex flex-col w-[144px] transition-all duration-300',
            className,
        )}>
            <div className={clsx('flex gap-1.5 px-1.5 pt-2 pb-1', reverse ? 'flex-row-reverse' : 'flex-row')}>
                <div className='w-12 h-12'>
                    <UserAvatar username={player.username} isAI={player.isAI} />
                </div>
                <div className={clsx('flex flex-col min-w-0 flex-1', { 'items-end': reverse })}>
                    <span className='text-base font-medium truncate text-white'>{player.username}</span>
                    {chipsRow}
                </div>
            </div>
            {handRow}
        </div>
    );
}
