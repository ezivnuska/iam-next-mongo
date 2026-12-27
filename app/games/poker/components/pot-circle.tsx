'use client';

import { memo } from 'react';
import PokerCircle from './poker-circle';

interface PotCircleProps {
  potTotal: number;
  timerPercent?: number;
  secondsLeft?: number;
  countdownPercent?: number;
  onJoin?: () => void;
}

function PotCircle({ potTotal, timerPercent = 0, secondsLeft, countdownPercent = 0, onJoin }: PotCircleProps) {
  if (onJoin) {
    return (
      <PokerCircle variant='green' onClick={onJoin}>
        <span className='text-white text-sm font-semibold'>Play</span>
      </PokerCircle>
    );
  }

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

export default memo(PotCircle);
