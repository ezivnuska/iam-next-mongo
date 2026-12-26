'use client';

import clsx from 'clsx';
import { useGameState } from '@/app/games/poker/lib/providers/poker-provider';
import { useScreenOrientation } from '@/app/games/lib/hooks/use-screen-orientation';
import type { Card, Player } from '@/app/games/poker/lib/definitions/poker';
import Hand from './player-hand';
import PlayerRowHeader from './player-row-header';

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
    cardsDealt?: boolean;
}

export default function PlayerRow({
    player,
    isCurrentUser,
    isDealer,
    className,
    reverse,
    winningIds,
    cardsDealt,
}: PlayerRowProps) {
    const { winner, locked } = useGameState();
    const handScale = useScreenOrientation() === 'landscape' ? 'scale-[0.81]' : 'scale-90';

    const revealHand = !!winner && !player.folded;
    const showFaceUp = (isCurrentUser || revealHand) && player.hand.length > 0;

    return (
        <div className={clsx(
            'poker-player-row relative flex flex-col w-[144px] transition-opacity duration-300',
            className,
        )}>
            <PlayerRowHeader player={player} isDealer={isDealer} reverse={reverse} />
            <div className='flex flex-1 items-center justify-center px-1.5 pb-1'>
                {showFaceUp ? (
                    <div className={handScale}><Hand cards={player.hand} hidden={false} winningIds={winningIds} /></div>
                ) : !isCurrentUser && locked && cardsDealt ? (
                    <div className={handScale}><Hand cards={HIDDEN_HAND} hidden={true} /></div>
                ) : (
                    <div className='h-28' />
                )}
            </div>
        </div>
    );
}
