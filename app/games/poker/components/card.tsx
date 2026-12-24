'use client';

import type { Card as CardType } from '@/app/games/poker/lib/definitions/poker';
import clsx from 'clsx';

type CardSize = 'sm' | 'md';

const CARD_SIZE_CLASSES: Record<CardSize, string> = {
    sm: 'w-[36px] h-[54px] items-center justify-center',
    md: 'w-[72px] h-[108px] py-2 justify-start items-start',
};

const CARD_TEXT_CLASSES: Record<CardSize, string> = {
    sm: 'text-lg items-center justify-evenly',
    md: 'text-xl items-center justify-center',
};

interface CardProps {
  card: CardType;
  size?: CardSize;
  hidden?: boolean;
}

export default function Card({ card, size = 'md', hidden = false }: CardProps) {
    return (
        <div
            className={clsx(
                'poker-card flex px-1 bg-white rounded-lg border',
                CARD_SIZE_CLASSES[size],
            )}
        >
            {!hidden && (
                <p className={clsx('flex flex-col', CARD_TEXT_CLASSES[size])}>
                    <span className='text-black'>{card.label}</span>
                    <span className='-mt-2 text-2xl' style={{ color: card.color }}>{card.symbol}</span>
                </p>
            )}
        </div>
    );
}
