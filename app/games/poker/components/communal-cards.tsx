// app/ui/poker/communal-cards.tsx

'use client';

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
    <div className='relative' style={{ width: `${containerWidth}px`, height: '108px' }}>
        {shouldShowCards && communalCards.map((card, index) => {
            const key = `${card.type}-${card.suit}`;
            const isWinning = winningIds?.has(key);
            const highlight = winningIds
                ? isWinning
                    ? 'shadow-[0_0_10px_rgba(250,204,21,0.9)] ring-1 ring-yellow-400 rounded-lg'
                    : 'opacity-40'
                : '';
            return (
                <div
                    key={`communal-card-${index}`}
                    className={`absolute transition ${highlight}`}
                    style={{ left: `${index * 36}px`, zIndex: index }}
                >
                    <Card card={card} size='md' hidden={false} />
                </div>
            );
        })}
    </div>
  );
}

export default memo(CommunalCards);
