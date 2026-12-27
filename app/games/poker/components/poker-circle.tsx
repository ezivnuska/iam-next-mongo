'use client';

import { memo, type ReactNode } from 'react';

export const CIRCLE_SIZE = 96;
const STROKE = 7;
const RADIUS = (CIRCLE_SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const CENTER = CIRCLE_SIZE / 2;
export const CIRCLE_INNER = CIRCLE_SIZE - STROKE * 2; // 88 px

interface PokerCircleProps {
  variant?: 'yellow' | 'green';
  timerPercent?: number;
  onClick?: () => void;
  children?: ReactNode;
}

function PokerCircle({ variant = 'yellow', timerPercent = 0, onClick, children }: PokerCircleProps) {
  const isGreen = variant === 'green';
  const ringBg  = isGreen ? 'text-green-500/20'  : 'text-yellow-500/20';
  const ringFg  = isGreen ? 'text-green-400'      : 'text-yellow-400';
  const bg      = isGreen ? 'bg-green-600/20'     : 'bg-yellow-500/10';
  const hover   = isGreen ? 'hover:bg-green-500/30 active:bg-green-700/30' : '';

  return (
    <div className='relative flex items-center justify-center' style={{ width: CIRCLE_SIZE, height: CIRCLE_SIZE }}>
      <svg width={CIRCLE_SIZE} height={CIRCLE_SIZE} className='absolute -rotate-90 pointer-events-none'>
        <circle cx={CENTER} cy={CENTER} r={RADIUS} fill='none' stroke='currentColor' strokeWidth={STROKE} className={ringBg} />
        {timerPercent > 0 && (
          <circle
            cx={CENTER} cy={CENTER} r={RADIUS}
            fill='none' stroke='currentColor' strokeWidth={STROKE}
            strokeLinecap='round'
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={CIRCUMFERENCE * (1 - timerPercent / 100)}
            className={`${ringFg} transition-[stroke-dashoffset] duration-100`}
          />
        )}
      </svg>
      {onClick ? (
        <button
          onClick={onClick}
          className={`pointer-events-auto rounded-full ${bg} ${hover} flex items-center justify-center transition-colors`}
          style={{ width: CIRCLE_INNER, height: CIRCLE_INNER }}
        >
          {children}
        </button>
      ) : (
        <div className={`rounded-full ${bg} flex items-center justify-center`} style={{ width: CIRCLE_INNER, height: CIRCLE_INNER }}>
          {children}
        </div>
      )}
    </div>
  );
}

export default memo(PokerCircle);
