'use client';

import clsx from 'clsx';
import { useMemo, useState, useEffect } from 'react';
import { useGameState, usePlayers, usePokerActions } from '@/app/games/poker/lib/providers/poker-provider';
import { useScreenOrientation } from '@/app/games/lib/hooks/use-screen-orientation';
import type { Card, Player } from '@/app/games/poker/lib/definitions/poker';
import Hand from './player-hand';
import PlayerRowHeader from './player-row-header';

const HIDDEN_HAND: Card[] = [
    { id: 'ph-0', type: 0, suit: 'spades', color: '', label: '', symbol: '' },
    { id: 'ph-1', type: 0, suit: 'spades', color: '', label: '', symbol: '' },
];

export const DEAL_INTERVAL_MS = 200;
const DEAL_ANIMATION_MS = 250; // must match --animate-card-deal duration in global.css

interface PlayerRowProps {
    player: Player;
    isCurrentUser: boolean;
    isDealer: boolean;
    className?: string;
    reverse?: boolean;
    winningIds?: Set<string>;
    cardsDealt?: boolean;
    seatIndex: number;
}

export default function PlayerRow({
    player,
    isCurrentUser,
    isDealer,
    className,
    reverse,
    winningIds,
    cardsDealt,
    seatIndex,
}: PlayerRowProps) {
    const { winner, locked } = useGameState();
    const { players } = usePlayers();
    const { playSound } = usePokerActions();
    const handScale = useScreenOrientation() === 'landscape' ? 'scale-[0.81]' : 'scale-90';

    const [revealed, setRevealed] = useState(false);

    // Trigger face-up reveal for current user after their last card's animation completes
    useEffect(() => {
        if (!cardsDealt || !isCurrentUser) {
            setRevealed(false);
            return;
        }
        const lastCardDelay = (players.length + seatIndex) * DEAL_INTERVAL_MS;
        const timer = setTimeout(() => {
            setRevealed(true);
            playSound('card-reveal');
        }, lastCardDelay + DEAL_ANIMATION_MS);
        return () => clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cardsDealt]);

    const revealHand = !!winner && !player.folded;
    const faceUp = (isCurrentUser && revealed) || revealHand;
    const hasRealCards = player.hand.length > 0;

    const showHand = (isCurrentUser && cardsDealt && hasRealCards)
        || (!isCurrentUser && locked && cardsDealt)
        || (revealHand && hasRealCards);

    const handCards = faceUp || isCurrentUser ? player.hand : HIDDEN_HAND;

    const dealDelays = useMemo(() => {
        if (!cardsDealt || revealHand) return undefined;
        return [0, 1].map(i => (i * players.length + seatIndex) * DEAL_INTERVAL_MS);
    }, [cardsDealt, revealHand, players.length, seatIndex]);

    return (
        <div className={clsx(
            'poker-player-row relative flex flex-col w-[144px] transition-opacity duration-300',
            className,
        )}>
            <PlayerRowHeader player={player} isDealer={isDealer} reverse={reverse} />
            <div className='flex flex-1 items-center justify-center px-1.5 pb-1'>
                {showHand ? (
                    <div className={handScale}>
                        <Hand
                            cards={handCards}
                            hidden={!faceUp}
                            winningIds={faceUp ? winningIds : undefined}
                            dealDelays={dealDelays}
                        />
                    </div>
                ) : (
                    <div className='h-28' />
                )}
            </div>
        </div>
    );
}
