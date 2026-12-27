import type { Card as CardType } from '@/app/games/poker/lib/definitions/poker';
import clsx from 'clsx';

type CardSize = 'sm' | 'md';

export const CARD_MD = { width: 60, height: 90 } as const;
const CARD_SM = { width: 36, height: 54 } as const;
const CARD_DIMS: Record<CardSize, { width: number; height: number }> = { sm: CARD_SM, md: CARD_MD };

const CARD_TEXT_CLASSES: Record<CardSize, { label: string; symbol: string }> = {
    sm: { label: 'text-lg text-black',         symbol: 'text-2xl' },
    md: { label: 'text-3xl text-black',         symbol: 'text-4xl' },
};

interface CardProps {
  card: CardType;
  size?: CardSize;
  hidden?: boolean;
}

export default function Card({ card, size = 'md', hidden = false }: CardProps) {
    const { width, height } = CARD_DIMS[size];
    return (
        <div
            style={{ width, height }}
            className='poker-card flex items-center justify-center px-1 bg-white rounded-lg border'
        >
            {!hidden && (
                <p className='flex flex-col items-center justify-center'>
                    <span className={CARD_TEXT_CLASSES[size].label}>{card.label}</span>
                    <span className={CARD_TEXT_CLASSES[size].symbol} style={{ color: card.color }}>{card.symbol}</span>
                </p>
            )}
        </div>
    );
}
