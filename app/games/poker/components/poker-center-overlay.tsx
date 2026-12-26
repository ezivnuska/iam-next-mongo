'use client';

import Pot from './pot';
import RadialCountdown from './radial-countdown';

interface PokerCenterOverlayProps {
  canJoin: boolean;
  onJoin: () => void;
  isCountingDown: boolean;
  countdownDuration?: number;
  countdownStart?: number;
  countdownMessage?: string | null;
}

export default function PokerCenterOverlay({
  canJoin,
  onJoin,
  isCountingDown,
  countdownDuration,
  countdownStart,
  countdownMessage,
}: PokerCenterOverlayProps) {
  return (
    <div className='absolute inset-0 flex items-center justify-center z-10 pointer-events-none'>
      {isCountingDown && countdownDuration && countdownStart ? (
        <RadialCountdown duration={countdownDuration} start={countdownStart} message={countdownMessage} />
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
