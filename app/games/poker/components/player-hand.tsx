import clsx from 'clsx';
import Card, { CARD_MD } from './card';
import type { Card as CardType } from '@/app/games/poker/lib/definitions/poker';

const STAGGER_Y = 4;

interface HandProps {
    cards: CardType[];
    hidden?: boolean;
    winningIds?: Set<string>;
    dealDelays?: number[];
}

export default function Hand({ cards, hidden = true, winningIds, dealDelays }: HandProps) {
    const staggerX = hidden ? 8 : 30;

    return (
        <div className='flex relative mx-2' style={{ width: CARD_MD.width + staggerX, height: CARD_MD.height + STAGGER_Y }}>
            {cards.map((card, index) => {
                const isWinning = winningIds?.has(`${card.type}-${card.suit}`);
                return (
                    <div
                        key={card.id ?? `${card.type}-${card.suit}`}
                        className={clsx('absolute rounded-lg', dealDelays ? 'animate-card-deal' : 'transition', {
                            'shadow-[0_0_10px_rgba(250,204,21,0.9)] ring-1 ring-yellow-400': !hidden && winningIds && isWinning,
                        })}
                        style={{
                            top: `${index * STAGGER_Y}px`,
                            left: `${index * staggerX}px`,
                            zIndex: index + 1,
                            animationDelay: dealDelays ? `${dealDelays[index] ?? 0}ms` : undefined,
                        }}
                    >
                        <Card card={card} size='md' hidden={hidden} />
                        {!hidden && winningIds && !isWinning && (
                            <div className='absolute inset-0 bg-black/50 rounded-lg transition' />
                        )}
                    </div>
                );
            })}
        </div>
    );
}
