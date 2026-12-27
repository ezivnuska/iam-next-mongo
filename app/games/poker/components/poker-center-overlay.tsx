'use client';

import PlayerControlsBar from './player-controls-bar';

interface PokerCenterOverlayProps {
  winnerMessage?: string | null;
  showPlayerControls: boolean;
  isWaitingForStart: boolean;
  onActionTaken: () => void;
}

export default function PokerCenterOverlay({
  winnerMessage,
  showPlayerControls,
  isWaitingForStart,
  onActionTaken,
}: PokerCenterOverlayProps) {
  const enabled = !isWaitingForStart && !winnerMessage && showPlayerControls;

  return (
    <div className='absolute inset-0 flex items-center justify-center z-10 pointer-events-none'>

      {/* Controls bar — always centered, always present */}
      <div className='w-full pointer-events-auto'>
        <PlayerControlsBar enabled={enabled} onActionTaken={onActionTaken} message={winnerMessage ?? undefined} potEnabled={!winnerMessage} />
      </div>



    </div>
  );
}
