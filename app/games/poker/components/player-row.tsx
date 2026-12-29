'use client';

import clsx from 'clsx';
import { useMemo, useState, useEffect } from 'react';
import {
    ChevronDoubleUpIcon,
    CheckIcon,
    ChevronUpIcon,
    ArrowUpIcon,
    XMarkIcon,
} from '@heroicons/react/24/outline';
import { useGameState, usePlayers, usePokerActions } from '@/app/games/poker/lib/providers/poker-provider';
import { useScreenOrientation } from '@/app/games/lib/hooks/use-screen-orientation';
import type { Card, Player } from '@/app/games/poker/lib/definitions/poker';
import Hand from './player-hand';

type ActionBadgeEntry = { icon: React.ComponentType<React.SVGProps<SVGSVGElement>>; badge: string };
const ACTION_BADGE_MAP: Record<string, ActionBadgeEntry> = {
    player_bet:    { icon: ArrowUpIcon,         badge: 'bg-orange-500 ring-orange-400 text-white' },
    player_raise:  { icon: ArrowUpIcon,         badge: 'bg-orange-500 ring-orange-400 text-white' },
    player_call:   { icon: ChevronUpIcon,       badge: 'bg-blue-500 ring-blue-500 text-white' },
    player_check:  { icon: CheckIcon,           badge: 'bg-green-500 ring-green-500 text-white' },
    player_fold:   { icon: XMarkIcon,           badge: 'bg-red-500 ring-red-500 text-white' },
    player_all_in: { icon: ChevronDoubleUpIcon, badge: 'bg-red-500 ring-red-500 text-white' },
};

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
    align?: 'left' | 'center' | 'right';
    actionType?: string | null;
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
    align = 'center',
    actionType,
}: PlayerRowProps) {
    const { winner, locked } = useGameState();
    const { players } = usePlayers();
    const { playSound, scheduleLeaveAfterRound } = usePokerActions();
    const isLandscape = useScreenOrientation() === 'landscape';
    const handScale = isLandscape ? 'scale-[0.81]' : 'scale-90';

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

    const actionBadge = actionType ? ACTION_BADGE_MAP[actionType] ?? null : null;
    const actionBadgePos = align === 'left' ? 'bottom-0 right-0'
        : align === 'right' ? 'bottom-0 left-0'
        : 'bottom-0 left-1/2 -translate-x-1/2';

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
            <div className={clsx(
                'pb-1 min-w-0 w-full gap-1',
                isLandscape
                    ? clsx('flex items-center justify-between', reverse && 'flex-row-reverse')
                    : clsx('flex flex-col', align === 'left' ? 'items-start' : align === 'right' ? 'items-end' : 'items-center'),
            )}>
                <span className='text-sm font-semibold text-white truncate min-w-0'>{player.username}</span>
                <div className={clsx(
                        'flex items-center gap-1',
                        isLandscape ? ['flex-1', !reverse && 'flex-row-reverse'] : 'w-full',
                        isDealer && locked ? 'justify-between' : 'justify-end',
                    )}>
                    {isDealer && locked && (
                        <span className='w-7 h-7 rounded-full bg-orange-500 text-black text-sm font-bold flex items-center justify-center leading-none'>D</span>
                    )}
                    {player.isAllIn && !winner ? (
                        <span className='text-white px-1 bg-red-500 rounded text-[10px] font-bold leading-tight'>ALL-IN</span>
                    ) : (
                        <span className='text-sm font-bold text-yellow-400'>{player.chipCount}</span>
                    )}
                </div>
            </div>
            {/* Row 2: hand + absolutely positioned action badge */}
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

                {actionBadge && (
                    <span className={clsx('absolute w-9 h-9 rounded-full ring-1 flex items-center justify-center', actionBadgePos, actionBadge.badge)}>
                        <actionBadge.icon className='size-5' />
                    </span>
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
