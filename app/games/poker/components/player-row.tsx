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
import { useGameState, usePlayers } from '@/app/games/poker/lib/providers/poker-provider';
import { useScreenOrientation } from '@/app/games/lib/hooks/use-screen-orientation';
import type { Card, Player } from '@/app/games/poker/lib/definitions/poker';
import Hand from './player-hand';

type ActionBadgeEntry = { icon: React.ComponentType<React.SVGProps<SVGSVGElement>>; badge: string };
export const ACTION_BADGE_MAP: Record<string, ActionBadgeEntry> = {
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
  const isLandscape = useScreenOrientation() === 'landscape';
  const handScale = isLandscape ? 'scale-[0.81]' : 'scale-90';

  const revealHand = showResult && !!winner && !player.folded;
  const faceUp = isCurrentUser || revealHand;
  const hasRealCards = player.hand.length > 0;

  const showHand = (isCurrentUser && locked && cardsDealt && hasRealCards && (!winner || showResult))
    || (!isCurrentUser && locked && cardsDealt && (!winner || showResult))
    || (revealHand && hasRealCards);

  const handCards = faceUp ? player.hand : HIDDEN_HAND;

  const actionBadge = actionType ? ACTION_BADGE_MAP[actionType] ?? null : null;
  const actionBadgePos = align === 'left' ? 'bottom-0 right-0'
    : align === 'right' ? 'bottom-0 left-0'
    : 'bottom-0 left-1/2';

  const [displayActionBadge, setDisplayActionBadge] = useState(actionBadge);
  const [isBadgeExiting, setIsBadgeExiting] = useState(false);

  useEffect(() => {
    if (actionBadge) {
      setDisplayActionBadge(actionBadge);
      setIsBadgeExiting(false);
      return;
    }
    setIsBadgeExiting(true);
    const t = setTimeout(() => { setDisplayActionBadge(null); setIsBadgeExiting(false); }, 300);
    return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actionBadge]);

  const dealDelays = useMemo(() => {
    if (!cardsDealt || revealHand) return undefined;
    return [0, 1].map(i => (i * players.length + seatIndex) * DEAL_INTERVAL_MS);
  }, [cardsDealt, revealHand, players.length, seatIndex]);

  const [handVisible, setHandVisible] = useState(showHand);
  const [isHandExiting, setIsHandExiting] = useState(false);

  useEffect(() => {
    if (showHand) {
      setHandVisible(true);
      setIsHandExiting(false);
    }
  }, [showHand]);

  useEffect(() => {
    if (showHand) return;
    setIsHandExiting(true);
    const t = setTimeout(() => { setHandVisible(false); setIsHandExiting(false); }, DEAL_ANIMATION_MS);
    return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showHand]);

  return (
    <div className={clsx(
      'poker-player-row relative flex flex-col w-fit min-w-0',
      className,
    )}>
      <div className={clsx('flex items-start gap-1 pb-1 min-w-0 w-full', reverse && 'flex-row-reverse')}>
        <div className={clsx('flex flex-wrap items-start gap-1 min-w-0 flex-1', align === 'right' && 'flex-row-reverse', align === 'center' && 'justify-center')}>
          <span className='text-sm font-semibold text-white truncate min-w-0'>{player.username}</span>
          {player.isAllIn && !winner ? (
            <span className='text-white px-1 bg-red-500 rounded text-[10px] font-bold leading-tight'>ALL-IN</span>
          ) : (
            <span className='text-sm font-bold text-yellow-400'>{player.chipCount}</span>
          )}
        </div>
        <div className='shrink-0'>
          {isDealer && !locked && (
            <span className='w-6 h-6 rounded-full bg-orange-500 text-red-900 text-xs font-bold flex items-center justify-center leading-none'>D</span>
          )}
        </div>
      </div>
      <div className={clsx(
        'relative flex items-center justify-center transition-opacity duration-300',
        locked ? 'opacity-100' : 'opacity-60',
      )}>
        <div className={clsx('flex flex-1 items-center', align === 'left' ? 'justify-start' : align === 'right' ? 'justify-end' : 'justify-center')}>
          {(handVisible || isHandExiting) ? (
            <div className={clsx(handScale, 'transition-[opacity,transform] duration-300', isHandExiting && 'opacity-0 -translate-y-2')}>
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

        <span
          className={clsx('absolute w-9 h-9 rounded-full ring-1 flex items-center justify-center transition-all duration-300', actionBadgePos, displayActionBadge?.badge)}
          style={{ transform: `${align === 'left' ? 'translate(50%, 50%)' : 'translate(-50%, 50%)'} scale(${displayActionBadge && !isBadgeExiting ? 1 : 0})`, opacity: displayActionBadge && !isBadgeExiting ? 1 : 0 }}
        >
          {displayActionBadge && <displayActionBadge.icon className='size-5' />}
        </span>
      </div>
    </div>
  );
}
