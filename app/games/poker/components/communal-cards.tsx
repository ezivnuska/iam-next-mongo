'use client';

import clsx from 'clsx';
import { memo, useState, useEffect } from 'react';
import { useGameState } from '@/app/games/poker/lib/providers/poker-provider';
import Card, { CARD_MD } from './card';

const CARD_WIDTH = CARD_MD.width;
const CARD_OVERLAP = CARD_WIDTH / 2;
const EXIT_MS = 300;

interface CommunalCardsProps {
  winningIds?: Set<string>;
  showWinnerCards?: boolean;
}

function CommunalCards({ winningIds, showWinnerCards = false }: CommunalCardsProps) {
  const { communalCards, locked, winner } = useGameState();

  const shouldShowCards = communalCards.length > 0 && locked && (!winner || showWinnerCards);

  const [displayCards, setDisplayCards] = useState(communalCards);
  const [isExiting, setIsExiting] = useState(false);

  // Keep displayCards in sync while visible (handles flop/turn/river additions)
  useEffect(() => {
    if (shouldShowCards) {
      setDisplayCards(communalCards);
      setIsExiting(false);
    }
  }, [shouldShowCards, communalCards]);

  // Animate out when hidden
  useEffect(() => {
    if (shouldShowCards) return;
    setIsExiting(true);
    const t = setTimeout(() => { setDisplayCards([]); setIsExiting(false); }, EXIT_MS);
    return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shouldShowCards]);

  const showContainer = shouldShowCards || isExiting;
  const containerWidth = showContainer ? CARD_WIDTH + (displayCards.length - 1) * CARD_OVERLAP : 0;

  return (
    <div
      className='relative transition-[width] duration-300'
      style={{ width: containerWidth, height: CARD_MD.height }}
    >
      {showContainer && displayCards.map((card, index) => {
        const cardKey = `${card.type}-${card.suit}`;
        const isWinning = winningIds?.has(cardKey);
        return (
          <div
            key={card.id ?? cardKey}
            className={clsx(
              'absolute rounded-lg transition-[opacity,transform] duration-300',
              isExiting && 'opacity-0 -translate-y-2',
              {
                'shadow-[0_0_10px_rgba(250,204,21,0.9)] ring-1 ring-yellow-400': winningIds && isWinning,
              },
            )}
            style={{ left: `${index * CARD_OVERLAP}px`, zIndex: index }}
          >
            <Card card={card} size='md' hidden={false} />
            {winningIds && !isWinning && (
              <div className='absolute inset-0 bg-black/50 rounded-lg transition' />
            )}
          </div>
        );
      })}
    </div>
  );
}

export default memo(CommunalCards);
