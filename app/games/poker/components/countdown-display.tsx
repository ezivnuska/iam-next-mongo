'use client';

import { useState, useEffect } from 'react';

interface CountdownDisplayProps {
  message: string | null;
  duration?: number;
  start?: number;
}

export default function CountdownDisplay({ message, duration, start }: CountdownDisplayProps) {
  const [barPercent, setBarPercent] = useState(100);

  useEffect(() => {
    if (!duration || !start) {
      setBarPercent(100);
      return;
    }
    const tick = () => {
      const elapsed = Date.now() - start;
      setBarPercent(Math.max(0, 100 - (elapsed / duration) * 100));
    };
    tick();
    const id = setInterval(tick, 100);
    return () => clearInterval(id);
  }, [duration, start]);

  if (!message) return null;

  return (
    <div className='flex flex-col items-center justify-center gap-2'>
      <span className='nm-center-text text-white text-sm font-medium text-center'>
        {message}
      </span>
      {duration && (
        <div className='nm-bar-bg w-32 h-1 rounded-full bg-white/15 overflow-hidden'>
          <div
            className='nm-bar-fill h-full bg-white/60 rounded-full transition-none'
            style={{ width: `${barPercent}%` }}
          />
        </div>
      )}
    </div>
  );
}
