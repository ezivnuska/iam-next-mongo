'use client';

import { useCountdownPercentage } from '@/app/games/poker/lib/hooks/use-countdown-percentage';

interface RadialCountdownProps {
  duration: number;
  start: number;
  message?: string | null;
}

const SIZE = 80;
const CENTER = SIZE / 2;
const STROKE = 3;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export default function RadialCountdown({ duration, start, message }: RadialCountdownProps) {
  const percent = useCountdownPercentage(duration, start);
  const offset = CIRCUMFERENCE * (1 - percent / 100);
  const secondsLeft = Math.ceil((percent / 100) * (duration / 1000));

  return (
    <div className='flex flex-col items-center gap-2'>
      <div className='relative flex items-center justify-center' style={{ width: SIZE, height: SIZE }}>
        <svg width={SIZE} height={SIZE} className='absolute -rotate-90'>
          <circle
            cx={CENTER}
            cy={CENTER}
            r={RADIUS}
            fill='none'
            stroke='currentColor'
            strokeWidth={STROKE}
            className='text-white/10'
          />
          <circle
            cx={CENTER}
            cy={CENTER}
            r={RADIUS}
            fill='none'
            stroke='currentColor'
            strokeWidth={STROKE}
            strokeLinecap='round'
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={offset}
            className='text-yellow-400 transition-[stroke-dashoffset] duration-100'
          />
        </svg>
        <span role='timer' aria-live='polite' className='text-2xl font-bold text-white tabular-nums'>
          {secondsLeft}
        </span>
      </div>
      {message && (
        <span className='text-xs font-medium px-3 py-1 rounded-full bg-black/40 text-white/70'>
          {message}
        </span>
      )}
    </div>
  );
}
