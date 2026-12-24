// app/ui/poker/player-hand.tsx

'use client';

import Card from './card';
import type { Card as CardType } from '@/app/games/poker/lib/definitions/poker';

interface HandProps {
    cards: CardType[];
    hidden?: boolean;
    winningIds?: Set<string>;
}

export default function Hand({ cards, hidden = true, winningIds }: HandProps) {
    const staggerOffsetX = hidden ? 8 : 30;
    const staggerOffsetY = 4;

    return (
        <div className='flex relative w-[102px] h-28 mx-2'>
            {cards.map((card, index) => {
                const key = `${card.type}-${card.suit}`;
                const isWinning = winningIds?.has(key);
                const highlight = !hidden && winningIds
                    ? isWinning
                        ? 'shadow-[0_0_10px_rgba(250,204,21,0.9)] ring-1 ring-yellow-400'
                        : 'opacity-40'
                    : '';
                return (
                    <div
                        key={`${card.id}-${index}`}
                        className={`absolute transition rounded-lg ${highlight}`}
                        style={{
                            top: `${index * staggerOffsetY}px`,
                            left: `${index * staggerOffsetX}px`,
                            zIndex: index + 1,
                        }}
                    >
                        <Card card={card} size='md' hidden={hidden} />
                    </div>
                );
            })}
        </div>
    );
}
