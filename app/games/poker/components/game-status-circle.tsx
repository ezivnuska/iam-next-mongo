'use client';

import { memo } from 'react';
import { useNotifications, useGameState, usePot, usePlayers, usePokerActions } from '@/app/games/poker/lib/providers/poker-provider';
import { useCountdownPercentage } from '@/app/games/poker/lib/hooks/use-countdown-percentage';
import { useActionTimerPercentage } from '@/app/games/poker/lib/hooks/use-action-timer-percentage';
import { useUser } from '@/app/lib/providers/user-provider';
import TimerRing from './timer-ring';

function GameStatusCircle({ onClick }: { onClick?: () => void }) {
  const { potTotal } = usePot();
  const { players } = usePlayers();
  const { currentNotification } = useNotifications();
  const { locked, actionTimer } = useGameState();
  const { leaveGame } = usePokerActions();
  const { user } = useUser();
  const timerPercent = useActionTimerPercentage(actionTimer);

  const isUserInGame = players.some(p => p.id === user?.id);
  const winner = useGameState().winner;
  const isMidHand = locked && !winner;
  const isCountdown = !locked && currentNotification?.metadata?.notificationType === 'game_starting';
  const countdownPercent = useCountdownPercentage(
    isCountdown ? currentNotification!.duration : undefined,
    isCountdown ? currentNotification!.timestamp : undefined,
  );
  const activePercent = isCountdown ? countdownPercent : timerPercent;

  return (
    <TimerRing timerPercent={activePercent} onClick={isMidHand ? onClick : undefined}>
      {isUserInGame && !isMidHand ? (
        <button onClick={leaveGame} className='text-xs text-white/70 hover:text-white transition-colors font-medium'>
          Leave
        </button>
      ) : isMidHand && potTotal > 0 ? (
        <span className='text-2xl font-bold text-white'>${potTotal}</span>
      ) : null}
    </TimerRing>
  );
}

export default memo(GameStatusCircle);
