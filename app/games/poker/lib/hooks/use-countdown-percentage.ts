'use client';

import { useState, useEffect } from 'react';

export function useCountdownPercentage(duration?: number, start?: number): number {
  const [percent, setPercent] = useState(0);

  useEffect(() => {
    if (!duration || duration <= 0 || start == null) {
      setPercent(0);
      return;
    }
    const tick = () => setPercent(Math.max(0, Math.min(100, 100 - ((Date.now() - start) / duration) * 100)));
    tick();
    const id = setInterval(tick, 100);
    return () => clearInterval(id);
  }, [duration, start]);

  return percent;
}
