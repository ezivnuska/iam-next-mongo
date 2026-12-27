'use client';

import clsx from 'clsx';
import { useMemo, useState, useEffect } from 'react';
import { useGameState, usePlayers, usePokerActions } from '@/app/games/poker/lib/providers/poker-provider';
import { useScreenOrientation } from '@/app/games/lib/hooks/use-screen-orientation';
import type { Card, Player } from '@/app/games/poker/lib/definitions/poker';
import Hand from './player-hand';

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
            'poker-player-row relative flex flex-col w-full min-w-0 overflow-hidden outline outline-2 outline-red-500',
            className,
        )}>
            {/* Row 1: username + chip count; chip count on left for AI/5th slot */}
            <div className={clsx('flex items-center gap-1 px-2 pb-1 min-w-0 outline outline-1 outline-blue-400', reverse && 'flex-row-reverse')}>
                <span className='text-sm font-semibold text-white truncate min-w-0 outline outline-1 outline-pink-400'>{player.username}</span>
                {player.isAllIn && !winner ? (
                    <span className='shrink-0 text-white px-1 bg-red-500 rounded text-[10px] font-bold leading-tight'>ALL-IN</span>
                ) : (
                    <span className='shrink-0 text-sm font-bold text-yellow-400'>{player.chipCount}</span>
                )}
            </div>
            {/* Row 2: hand */}
            <div className={clsx(
                'flex items-center transition-opacity duration-300 outline outline-1 outline-purple-400',
                locked ? 'opacity-100' : 'opacity-60',
            )}>
                <div className='flex flex-1 items-center justify-center outline outline-1 outline-cyan-400'>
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
            {/* Row 3: dealer badge */}
            {isDealer && locked && (
                <div className={clsx(
                    'flex px-2 pt-1 outline outline-1 outline-orange-400',
                    reverse && player.isAI && players.length >= 3 ? 'justify-center'
                    : reverse ? 'justify-start'
                    : 'justify-end',
                )}>
                    <span className='w-5 h-5 rounded-full bg-white text-black text-[10px] font-black flex items-center justify-center leading-none'>D</span>
                </div>
            )}
        </div>
    );
}
