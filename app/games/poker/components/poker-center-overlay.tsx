'use client';

import Pot from './pot';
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
        <button
          onClick={onJoin}
          className='pointer-events-auto w-16 h-16 rounded-full border-4 border-green-500 bg-green-600/20 hover:bg-green-500/30 active:bg-green-700/30 text-white text-sm font-semibold transition-colors'
        >
          Play
        </button>
      ) : (
        <Pot timerPercent={timerPercent} />
      )}
    </div>
  );
}
