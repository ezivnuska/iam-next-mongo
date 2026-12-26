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
}

export default function PokerCenterOverlay({ canJoin, onJoin, countdown }: PokerCenterOverlayProps) {
  return (
    <div className='absolute inset-0 flex items-center justify-center z-10 pointer-events-none'>
      {countdown ? (
        <RadialCountdown duration={countdown.duration} start={countdown.start} message={countdown.message} />
      ) : canJoin ? (
        <button
          onClick={onJoin}
          className='pointer-events-auto px-4 py-1.5 rounded-full bg-green-600 hover:bg-green-500 active:bg-green-700 text-white text-sm font-semibold transition-colors'
        >
          Play
        </button>
      ) : (
        <Pot />
      )}
    </div>
  );
}
