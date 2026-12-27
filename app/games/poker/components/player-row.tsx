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
    showResult?: boolean;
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
    showResult = false,
}: PlayerRowProps) {
    const { winner, locked } = useGameState();
    const { players } = usePlayers();
    const { playSound, scheduleLeaveAfterRound } = usePokerActions();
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

    const revealHand = showResult && !!winner && !player.folded;
    const faceUp = (isCurrentUser && revealed) || revealHand;
    const hasRealCards = player.hand.length > 0;

    const showHand = (isCurrentUser && cardsDealt && hasRealCards && (!winner || showResult))
        || (!isCurrentUser && locked && cardsDealt)
        || (revealHand && hasRealCards);

    const handCards = faceUp || isCurrentUser ? player.hand : HIDDEN_HAND;

    const dealDelays = useMemo(() => {
        if (!cardsDealt || revealHand) return undefined;
        return [0, 1].map(i => (i * players.length + seatIndex) * DEAL_INTERVAL_MS);
    }, [cardsDealt, revealHand, players.length, seatIndex]);

    return (
        <div className={clsx(
            'poker-player-row relative flex flex-col w-full min-w-0 overflow-hidden',
            className,
        )}>
            {/* Row 1: username + chip count; chip count on left for AI/5th slot */}
            <div className={clsx('flex items-center justify-between pb-1 min-w-0 w-full', reverse && 'flex-row-reverse')}>
                <span className='text-sm font-semibold text-white truncate min-w-0'>{player.username}</span>
                {player.isAllIn && !winner ? (
                    <span className='flex-1 text-center text-white px-1 bg-red-500 rounded text-[10px] font-bold leading-tight'>ALL-IN</span>
                ) : (
                    <span className='flex-1 text-center text-sm font-bold text-yellow-400'>{player.chipCount}</span>
                )}
            </div>
            {/* Row 2: hand + absolutely positioned dealer badge */}
            <div className={clsx(
                'relative flex items-center justify-center transition-opacity duration-300',
                locked ? 'opacity-100' : 'opacity-60',
            )}>
                <div className='flex flex-1 items-center justify-center'>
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
                {isDealer && locked && (
                    <span className={clsx(
                        'absolute bottom-0 w-7 h-7 rounded-full bg-orange-500 text-black text-sm font-bold flex items-center justify-center leading-none',
                        reverse && player.isAI && players.length >= 3 ? 'left-1/2 -translate-x-1/2'
                        : reverse ? 'left-0'
                        : 'right-0',
                    )}>D</span>
                )}
            </div>
            {isCurrentUser && (
                <button
                    onClick={scheduleLeaveAfterRound}
                    className='mt-1 text-[10px] text-white/30 hover:text-white/70 transition-colors self-center'
                >
                    Leave
                </button>
            )}
        </div>
    );
}
