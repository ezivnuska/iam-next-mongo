'use client';

import { useCountdownPercentage } from '@/app/games/poker/lib/hooks/use-countdown-percentage';

interface RadialCountdownProps {
  duration: number;
  start: number;
  size?: number;
}

const STROKE = 3;

export default function RadialCountdown({ duration, start, size = 80 }: RadialCountdownProps) {
  const percent = useCountdownPercentage(duration, start);
  const radius = (size - STROKE) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - percent / 100);
  const secondsLeft = Math.ceil((percent / 100) * (duration / 1000));

  return (
    <div className='relative flex items-center justify-center' style={{ width: size, height: size }}>
      <svg width={size} height={size} className='absolute -rotate-90'>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill='none'
          stroke='currentColor'
          strokeWidth={STROKE}
          className='text-white/10'
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill='none'
          stroke='currentColor'
          strokeWidth={STROKE}
          strokeLinecap='round'
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className='text-yellow-400 transition-[stroke-dashoffset] duration-100'
        />
      </svg>
      <span className='text-2xl font-bold text-white tabular-nums'>
        {secondsLeft}
      </span>
    </div>
  );
}
