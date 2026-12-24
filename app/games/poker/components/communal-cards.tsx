'use client';

import clsx from 'clsx';
import { memo } from 'react';
import { useGameState, usePlayers } from '@/app/games/poker/lib/providers/poker-provider';
import Card from './card';

interface CommunalCardsProps {
  winningIds?: Set<string>;
}

function CommunalCards({ winningIds }: CommunalCardsProps) {
  const { communalCards, locked } = useGameState();
  const { players } = usePlayers();
  const cardWidth = 72;

  const hasHumanPlayers = players.some(p => !p.isAI);
  const shouldShowCards = communalCards.length > 0 && (locked || hasHumanPlayers);
  const containerWidth = shouldShowCards ? cardWidth + (communalCards.length - 1) * (cardWidth / 2) : 0;

  return (
    <div className='relative h-[108px]' style={{ width: `${containerWidth}px` }}>
        {shouldShowCards && communalCards.map((card, index) => {
            const cardKey = `${card.type}-${card.suit}`;
            const isWinning = winningIds?.has(cardKey);
            return (
                <div
                    key={card.id ?? cardKey}
                    className={clsx('absolute transition rounded-lg', {
                        'shadow-[0_0_10px_rgba(250,204,21,0.9)] ring-1 ring-yellow-400': winningIds && isWinning,
                    })}
                    style={{ left: `${index * (cardWidth / 2)}px`, zIndex: index }}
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
