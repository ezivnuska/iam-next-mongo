'use client';

import PokerCircle from './poker-circle';
import RadialCountdown from './radial-countdown';
import PlayerControlsBar from './player-controls-bar';

interface Countdown {
  duration: number;
  start: number;
  message?: string | null;
}

interface PokerCenterOverlayProps {
  canJoin: boolean;
  onJoin: () => void;
  onLeave?: () => void;
  countdown?: Countdown;
  winnerMessage?: string | null;
  showPlayerControls: boolean;
  isWaitingForStart: boolean;
  onActionTaken: () => void;
}

export default function PokerCenterOverlay({
  canJoin,
  onJoin,
  onLeave,
  countdown,
  winnerMessage,
  showPlayerControls,
  isWaitingForStart,
  onActionTaken,
}: PokerCenterOverlayProps) {
  const enabled = !canJoin && !isWaitingForStart && !winnerMessage && showPlayerControls;

  return (
    <div className='absolute inset-0 flex items-center justify-center z-10 pointer-events-none'>

      {/* Controls bar — always centered, always present */}
      <div className='w-full pointer-events-auto'>
        <PlayerControlsBar enabled={enabled} onActionTaken={onActionTaken} />
      </div>

      {/* Floating states — rendered absolutely on top */}
      {countdown ? (
        <div className='absolute inset-0 flex items-center justify-center'>
          <RadialCountdown duration={countdown.duration} start={countdown.start} message={countdown.message} />
        </div>
      ) : winnerMessage ? (
        <div className='absolute inset-0 flex items-center justify-center'>
          <span className='text-base font-semibold px-4 py-2 rounded-full bg-black/60 text-white'>
            {winnerMessage}
          </span>
        </div>
      ) : canJoin ? (
        <div className='absolute inset-0 flex items-center justify-center pointer-events-auto'>
          <div className='flex flex-col items-center gap-3'>
            <PokerCircle variant='green' onClick={onJoin}>
              <span className='text-white text-sm font-semibold'>Play</span>
            </PokerCircle>
            {onLeave && (
              <button
                onClick={onLeave}
                className='text-xs text-white/40 hover:text-white/70 transition-colors'
              >
                Sit out
              </button>
            )}
          </div>
        </div>
      ) : null}

    </div>
  );
}
