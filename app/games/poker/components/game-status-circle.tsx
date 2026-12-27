'use client';

import { memo } from 'react';
import { useNotifications, useGameState, usePot } from '@/app/games/poker/lib/providers/poker-provider';
import { useCountdownPercentage } from '@/app/games/poker/lib/hooks/use-countdown-percentage';
import { useActionTimerPercentage } from '@/app/games/poker/lib/hooks/use-action-timer-percentage';
import { useUser } from '@/app/lib/providers/user-provider';
import TimerRing from './timer-ring';

function GameStatusCircle() {
  const { potTotal } = usePot();
  const { currentNotification } = useNotifications();
  const { locked, actionTimer } = useGameState();
  const { user } = useUser();

  const timerPercent = useActionTimerPercentage(actionTimer, user?.id);

  const isCountdown = !locked && currentNotification?.metadata?.notificationType === 'game_starting';
  const countdownPercent = useCountdownPercentage(
    isCountdown ? currentNotification!.duration : undefined,
    isCountdown ? currentNotification!.timestamp : undefined,
  );
  const activePercent = isCountdown ? countdownPercent : timerPercent;

  return (
    <TimerRing timerPercent={activePercent}>
      {isCountdown
        ? <span className='text-2xl font-bold text-white tabular-nums'>{Math.ceil((countdownPercent / 100) * (currentNotification!.duration / 1000))}</span>
        : potTotal > 0 && <p className='text-2xl font-bold text-white'>${potTotal}</p>
      }
    </TimerRing>
  );
}

export default memo(GameStatusCircle);
