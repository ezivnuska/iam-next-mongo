'use client';

import { memo, useMemo } from 'react';
import { usePot, usePlayers, useGameState, useNotifications } from '@/app/games/poker/lib/providers/poker-provider';
import { calculateSidePots } from '@/app/games/poker/lib/utils/side-pot-calculator';
import { useCountdownPercentage } from '@/app/games/poker/lib/hooks/use-countdown-percentage';
import PokerCircle from './poker-circle';

interface PotProps {
  timerPercent?: number;
}

function Pot({ timerPercent = 0 }: PotProps) {
  const { potTotal } = usePot();
  const { players } = usePlayers();
  const { playerBets, locked } = useGameState();
  const { currentNotification } = useNotifications();

  const isCountdown = !locked && currentNotification?.metadata?.notificationType === 'game_starting';
  const countdownPercent = useCountdownPercentage(
    isCountdown ? currentNotification!.duration : undefined,
    isCountdown ? currentNotification!.timestamp : undefined,
  );
  const secondsLeft = Math.ceil((countdownPercent / 100) * ((isCountdown ? currentNotification!.duration : 0) / 1000));

  const sidePots = useMemo(() => {
    if (!locked || players.length === 0) return null;
    if (!players.some(p => p.isAllIn)) return null;
    return calculateSidePots(players, playerBets);
  }, [players, playerBets, locked]);

  if (isCountdown) {
    return (
      <PokerCircle variant='yellow' timerPercent={countdownPercent}>
        <span className='text-2xl font-bold text-white tabular-nums'>{secondsLeft}</span>
      </PokerCircle>
    );
  }

  if (potTotal === 0) return <div className='min-h-9' />;

  if (sidePots && sidePots.length > 1) {
    return (
      <div className='flex flex-col rounded-xl px-3 py-2 gap-2 border-4 border-yellow-500 bg-yellow-500/10'>
        <div className='text-xs text-gray-300 font-semibold'>POTS</div>
        {sidePots.map((pot, index) => (
          <div key={index} className='flex flex-col gap-0.5'>
            <div className='text-xs text-gray-400'>{index === 0 ? 'Main' : `Side ${index}`}</div>
            <div className='text-lg font-bold text-white'>${pot.amount}</div>
          </div>
        ))}
        <div className='text-xs text-gray-400 border-t border-gray-600 pt-1'>Total: ${potTotal}</div>
      </div>
    );
  }

  return (
    <PokerCircle variant='yellow' timerPercent={timerPercent}>
      <p className='text-2xl font-bold text-white'>${potTotal}</p>
    </PokerCircle>
  );
}

export default memo(Pot);
