// app/poker/lib/hooks/use-action-timer-percentage.ts

'use client';

import { useState, useEffect } from 'react';
import type { SerializedActionTimer } from '../definitions/poker';

const TIMER_UPDATE_INTERVAL = 100; // ms

export function useActionTimerPercentage(
  actionTimer: SerializedActionTimer | undefined,
  targetPlayerId?: string
): number {
  const [timePercentage, setTimePercentage] = useState(0);

  useEffect(() => {
    // Reset percentage if timer is not active or paused
    if (!actionTimer || actionTimer.isPaused) {
      setTimePercentage(0);
      return;
    }

    // If targetPlayerId is provided, only show timer for matching player
    if (targetPlayerId && actionTimer.targetPlayerId !== targetPlayerId) {
      setTimePercentage(0);
      return;
    }

    // Calculate initial percentage
    if (!actionTimer.duration || actionTimer.duration <= 0) {
      setTimePercentage(0);
      return;
    }

    const startTime = new Date(actionTimer.startTime).getTime();
    const calculatePercentage = () => {
      const elapsed = (Date.now() - startTime) / 1000;
      const remaining = Math.max(0, actionTimer.duration - elapsed);
      const percentage = (remaining / actionTimer.duration) * 100;
      return Math.max(0, Math.min(100, percentage));
    };

    setTimePercentage(calculatePercentage());

    const interval = setInterval(() => {
      const newPercentage = calculatePercentage();
      setTimePercentage(newPercentage);

      // Stop updating when time runs out
      if (newPercentage <= 0) {
        clearInterval(interval);
      }
    }, TIMER_UPDATE_INTERVAL);

    return () => clearInterval(interval);
  }, [actionTimer, targetPlayerId]);

  return timePercentage;
}
