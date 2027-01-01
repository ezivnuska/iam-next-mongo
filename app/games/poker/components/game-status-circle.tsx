'use client';

import { memo } from 'react';
import { useNotifications, useGameState, usePot } from '@/app/games/poker/lib/providers/poker-provider';
import { useCountdownPercentage } from '@/app/games/poker/lib/hooks/use-countdown-percentage';
import { useActionTimerPercentage } from '@/app/games/poker/lib/hooks/use-action-timer-percentage';
import TimerRing from './timer-ring';

function GameStatusCircle({ onClick }: { onClick?: () => void }) {
  const { potTotal } = usePot();
  const { currentNotification } = useNotifications();
  const { locked, actionTimer, currentPhase } = useGameState();
  const timerPercent = useActionTimerPercentage(actionTimer);

  const winner = useGameState().winner;
  const isMidHand = locked && !winner;
  const isCountdown = !locked && currentNotification?.metadata?.notificationType === 'game_starting';
  const countdownPercent = useCountdownPercentage(
    isCountdown ? currentNotification!.duration : undefined,
    isCountdown ? currentNotification!.timestamp : undefined,
  );
  const activePercent = isCountdown ? countdownPercent : timerPercent;

  if (!isMidHand && !isCountdown) return null;

  return (
    <TimerRing timerPercent={activePercent} onClick={isMidHand ? onClick : undefined} phase={currentPhase}>
      {isMidHand && potTotal > 0 ? (
        <span className='text-2xl font-bold text-white'>${potTotal}</span>
      ) : null}
    </TimerRing>
  );
}

export default memo(GameStatusCircle);
