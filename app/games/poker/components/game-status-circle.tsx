'use client';

import { memo } from 'react';
import { useNotifications, useGameState } from '@/app/games/poker/lib/providers/poker-provider';
import { useCountdownPercentage } from '@/app/games/poker/lib/hooks/use-countdown-percentage';
import { useActionTimerPercentage } from '@/app/games/poker/lib/hooks/use-action-timer-percentage';
import { useUser } from '@/app/lib/providers/user-provider';
import PokerCircle from './poker-circle';

interface GameStatusCircleProps {
  potTotal: number;
}

function GameStatusCircle({ potTotal }: GameStatusCircleProps) {
  const { currentNotification } = useNotifications();
  const { locked, actionTimer } = useGameState();
  const { user } = useUser();

  const timerPercent = useActionTimerPercentage(actionTimer, user?.id);

  const isCountdown = !locked && currentNotification?.metadata?.notificationType === 'game_starting';
  const countdownPercent = useCountdownPercentage(
    isCountdown ? currentNotification!.duration : undefined,
    isCountdown ? currentNotification!.timestamp : undefined,
  );
  const secondsLeft = isCountdown
    ? Math.ceil((countdownPercent / 100) * (currentNotification!.duration / 1000))
    : undefined;

  if (secondsLeft !== undefined) {
    return (
      <PokerCircle variant='yellow' timerPercent={countdownPercent}>
        <span className='text-2xl font-bold text-white tabular-nums'>{secondsLeft}</span>
      </PokerCircle>
    );
  }

  return (
    <PokerCircle variant='yellow' timerPercent={timerPercent}>
      {potTotal > 0 && <p className='text-2xl font-bold text-white'>${potTotal}</p>}
    </PokerCircle>
  );
}

export default memo(GameStatusCircle);
