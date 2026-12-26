'use client';

import Pot from './pot';
import PokerCircle from './poker-circle';
import RadialCountdown from './radial-countdown';

interface Countdown {
  duration: number;
  start: number;
  message?: string | null;
}

interface PokerCenterOverlayProps {
  canJoin: boolean;
  onJoin: () => void;
  countdown?: Countdown;
  timerPercent?: number;
  winnerMessage?: string | null;
}

export default function PokerCenterOverlay({ canJoin, onJoin, countdown, timerPercent, winnerMessage }: PokerCenterOverlayProps) {
  return (
    <div className='absolute inset-0 flex items-center justify-center z-10 pointer-events-none'>
      {countdown ? (
        <RadialCountdown duration={countdown.duration} start={countdown.start} message={countdown.message} />
      ) : winnerMessage ? (
        <span className='text-base font-semibold px-4 py-2 rounded-full bg-black/60 text-white'>
          {winnerMessage}
        </span>
      ) : canJoin ? (
        <PokerCircle variant='green' onClick={onJoin}>
          <span className='text-white text-sm font-semibold'>Play</span>
        </PokerCircle>
      ) : (
        <Pot timerPercent={timerPercent} />
      )}
    </div>
  );
}
