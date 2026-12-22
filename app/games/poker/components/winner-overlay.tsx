'use client';

import { useState, useEffect } from 'react';
import type { Card as CardType } from '@/app/games/poker/lib/definitions/poker';
import Card from './card';

const cardKey = (c: CardType) => `${c.type}-${c.suit}`;
const STAGGER_X = 22;

export interface WinnerCards {
  communal: CardType[];
  hole: CardType[];
  winningIds: Set<string>;
}

interface WinnerOverlayProps {
  message: string | null;
  winnerCards?: WinnerCards;
}

function FannedCards({ cards, winningIds }: { cards: CardType[]; winningIds: Set<string> }) {
  const containerWidth = STAGGER_X * (cards.length - 1) + 36;
  return (
    <div className='relative h-[54px]' style={{ width: containerWidth }}>
      {cards.map((card, index) => (
        <div
          key={cardKey(card)}
          className={`absolute rounded-lg transition-all ${
            winningIds.has(cardKey(card))
              ? 'shadow-[0_0_10px_rgba(250,204,21,0.9)] ring-1 ring-yellow-400'
              : 'opacity-40'
          }`}
          style={{ left: index * STAGGER_X, zIndex: index + 1 }}
        >
          <Card card={card} size='sm' hidden={false} />
        </div>
      ))}
    </div>
  );
}

export default function WinnerOverlay({ message, winnerCards }: WinnerOverlayProps) {
  const isActive = message !== null;

  const [displayedMessage, setDisplayedMessage] = useState<string | null>(message);
  const [displayedCards, setDisplayedCards] = useState<WinnerCards | undefined>(winnerCards);
  const [shouldRender, setShouldRender] = useState(isActive);

  useEffect(() => {
    if (isActive) {
      setShouldRender(true);
      setDisplayedMessage(message);
      setDisplayedCards(winnerCards);
    } else {
      // Remove from DOM after fade-out completes (matches duration-500)
      const t = setTimeout(() => setShouldRender(false), 500);
      return () => clearTimeout(t);
    }
  }, [isActive, message, winnerCards]);

  if (!shouldRender) return null;

  const showCards = !!displayedCards
    && displayedCards.communal.length > 0
    && displayedCards.hole.length > 0;

  return (
    <div className={`absolute inset-0 z-20 pointer-events-none flex flex-col items-center justify-center gap-4 transition-opacity duration-500 ${
      isActive ? 'opacity-100' : 'opacity-0'
    }`}>
      {displayedMessage && (
        <span className='text-white text-lg font-semibold text-center px-4'>
          {displayedMessage}
        </span>
      )}
      {showCards && (
        <div className='flex items-center gap-4'>
          <FannedCards cards={displayedCards!.communal} winningIds={displayedCards!.winningIds} />
          <div className='w-px h-10 bg-white/20' />
          <FannedCards cards={displayedCards!.hole} winningIds={displayedCards!.winningIds} />
        </div>
      )}
    </div>
  );
}
