'use client';

import PlayerControlsBar from './player-controls-bar';

interface PokerCenterOverlayProps {
  winnerMessage?: string | null;
  blindMessage?: string | null;
  showPlayerControls: boolean;
  isWaitingForStart: boolean;
  onActionTaken: () => void;
}

export default function PokerCenterOverlay({
  winnerMessage,
  blindMessage,
  showPlayerControls,
  isWaitingForStart,
  onActionTaken,
}: PokerCenterOverlayProps) {
  const enabled = !isWaitingForStart && !winnerMessage && showPlayerControls;
  const pillMessage = winnerMessage ?? blindMessage ?? undefined;

  return (
    <div className='absolute inset-0 flex items-center justify-center z-10 pointer-events-none'>
      <div className='w-full pointer-events-auto'>
        <PlayerControlsBar enabled={enabled} onActionTaken={onActionTaken} message={pillMessage} potEnabled={!winnerMessage} />
      </div>
    </div>
  );
}
