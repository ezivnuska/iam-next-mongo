'use client';

import { memo, type ReactNode } from 'react';

export const CIRCLE_SIZE = 96;
const STROKE = 7;
const RADIUS = (CIRCLE_SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const CENTER = CIRCLE_SIZE / 2;
export const CIRCLE_INNER = CIRCLE_SIZE - STROKE * 2; // 88 px

interface TimerRingProps {
  timerPercent?: number;
  onClick?: () => void;
  children?: ReactNode;
}

function TimerRing({ timerPercent = 0, onClick, children }: TimerRingProps) {

  return (
    <div className='relative flex items-center justify-center' style={{ width: CIRCLE_SIZE, height: CIRCLE_SIZE }}>
      <svg width={CIRCLE_SIZE} height={CIRCLE_SIZE} className='absolute -rotate-90 pointer-events-none'>
        <circle cx={CENTER} cy={CENTER} r={RADIUS} fill='none' stroke='currentColor' strokeWidth={STROKE} className='text-yellow-500/20' />
        {timerPercent > 0 && (
          <circle
            cx={CENTER} cy={CENTER} r={RADIUS}
            fill='none' stroke='currentColor' strokeWidth={STROKE}
            strokeLinecap='round'
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={CIRCUMFERENCE * (1 - timerPercent / 100)}
            className='text-yellow-400 transition-[stroke-dashoffset] duration-100'
          />
        )}
      </svg>
      {onClick ? (
        <button
          onClick={onClick}
          className='pointer-events-auto rounded-full bg-yellow-500/10 hover:brightness-125 active:brightness-75 flex items-center justify-center transition-[filter]'
          style={{ width: CIRCLE_INNER, height: CIRCLE_INNER }}
        >
          {children}
        </button>
      ) : (
        <div className='rounded-full bg-yellow-500/10 flex items-center justify-center' style={{ width: CIRCLE_INNER, height: CIRCLE_INNER }}>
          {children}
        </div>
      )}
    </div>
  );
}

export default memo(TimerRing);
