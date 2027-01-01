'use client';

import { memo, type ReactNode } from 'react';

export const CIRCLE_SIZE = 96;
const STROKE = 7;
const RADIUS = (CIRCLE_SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const CENTER = CIRCLE_SIZE / 2;
export const CIRCLE_INNER = CIRCLE_SIZE - STROKE * 2;

interface TimerRingProps {
  timerPercent?: number;
  onClick?: () => void;
  children?: ReactNode;
  phase?: 'dealer' | 'player' | null;
}

function TimerRing({ timerPercent = 0, onClick, children, phase }: TimerRingProps) {
  const isDealer = phase === 'dealer';
  const trackColor = isDealer ? 'text-blue-500/20' : 'text-yellow-500/20';
  const arcColor = isDealer ? 'text-blue-400 transition-[stroke-dashoffset] duration-100' : 'text-yellow-400 transition-[stroke-dashoffset] duration-100';
  const bgColor = isDealer ? 'bg-blue-500/10' : 'bg-yellow-500/10';

  return (
    <div className='relative flex items-center justify-center' style={{ width: CIRCLE_SIZE, height: CIRCLE_SIZE }}>
      <svg width={CIRCLE_SIZE} height={CIRCLE_SIZE} className='absolute -rotate-90 pointer-events-none'>
        <circle cx={CENTER} cy={CENTER} r={RADIUS} fill='none' stroke='currentColor' strokeWidth={STROKE} className={trackColor} />
        {timerPercent > 0 && (
          <circle
            cx={CENTER} cy={CENTER} r={RADIUS}
            fill='none' stroke='currentColor' strokeWidth={STROKE}
            strokeLinecap='round'
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={CIRCUMFERENCE * (1 - timerPercent / 100)}
            className={arcColor}
          />
        )}
      </svg>
      {onClick ? (
        <button
          onClick={onClick}
          className={`pointer-events-auto rounded-full ${bgColor} hover:brightness-125 active:brightness-75 flex items-center justify-center transition-[filter]`}
          style={{ width: CIRCLE_INNER, height: CIRCLE_INNER }}
        >
          {children}
        </button>
      ) : (
        <div className={`rounded-full ${bgColor} flex items-center justify-center`} style={{ width: CIRCLE_INNER, height: CIRCLE_INNER }}>
          {children}
        </div>
      )}
    </div>
  );
}

export default memo(TimerRing);
