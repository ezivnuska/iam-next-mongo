'use client';

import clsx from 'clsx';

interface BadgeProps {
    count: number;
    max?: number;
    color?: 'red' | 'blue';
    size?: 'sm' | 'md';
    overlay?: boolean;
}

export default function Badge({ count, max = 9, color = 'red', size = 'sm', overlay = false }: BadgeProps) {
    if (count <= 0) return null;
    return (
        <span className={clsx(
            'flex items-center justify-center rounded-full font-bold leading-none text-white',
            size === 'sm' ? 'w-3 h-3 text-[8px]' : 'w-5 h-5 text-xs',
            color === 'red' ? 'bg-red-500' : 'bg-blue-500',
            overlay ? 'absolute -top-1 -right-1' : 'shrink-0',
        )}>
            {count > max ? `${max}+` : count}
        </span>
    );
}
