'use client';

import PlayerControlsBar from './player-controls-bar';

interface PokerCenterOverlayProps {
  canJoin: boolean;
  onJoin: () => void;
  onLeave?: () => void;
  winnerMessage?: string | null;
  showPlayerControls: boolean;
  isWaitingForStart: boolean;
  onActionTaken: () => void;
}

export default function PokerCenterOverlay({
  canJoin,
  onJoin,
  onLeave,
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
        <PlayerControlsBar enabled={enabled} onActionTaken={onActionTaken} onLeave={onLeave} onJoin={canJoin ? onJoin : undefined} />
      </div>

      {/* Floating states — rendered absolutely on top */}
      {winnerMessage && (
        <div className='absolute inset-0 flex items-center justify-center'>
          <span className='text-base font-semibold px-4 py-2 rounded-full bg-black/60 text-white'>
            {winnerMessage}
          </span>
        </div>
      )}


    </div>
  );
}
