'use client';

import clsx from 'clsx';

interface MessagePillProps {
    message?: string;
}

export default function MessagePill({ message }: MessagePillProps) {
    return (
        <div
            style={{ transform: message ? 'scale(1)' : 'scale(0)' }}
            className={clsx(
                'rounded-full flex items-center justify-center transition-all duration-300 shrink-0',
                message
                    ? 'ring-1 mx-1.5 h-10 pl-2.5 pr-3 bg-white/10 ring-white/20 text-white/70'
                    : 'w-0 h-0 opacity-0 mx-0',
            )}
        >
            <span className='whitespace-nowrap text-sm font-medium'>{message}</span>
        </div>
    );
}
