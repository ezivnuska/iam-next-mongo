'use client';

import PlayerControlsBar from './player-controls-bar';

interface PokerCenterOverlayProps {
  winnerMessage?: string | null;
  blindMessage?: string | null;
  showPlayerControls: boolean;
  isWaitingForStart: boolean;
  onActionTaken: () => void;
  showPlayAgain?: boolean;
  onPlayAgain?: () => void;
}

export default function PokerCenterOverlay({
  winnerMessage,
  blindMessage,
  showPlayerControls,
  isWaitingForStart,
  onActionTaken,
  showPlayAgain,
  onPlayAgain,
}: PokerCenterOverlayProps) {
  const enabled = !isWaitingForStart && !winnerMessage && showPlayerControls;
  const pillMessage = winnerMessage ?? blindMessage ?? undefined;

  return (
    <div className='absolute inset-0 flex items-center justify-center z-10 pointer-events-none'>
      <div className='flex flex-col items-center w-full pointer-events-auto'>
        <PlayerControlsBar enabled={enabled} onActionTaken={onActionTaken} message={pillMessage} />
        {showPlayAgain && onPlayAgain && (
          <button
            onClick={onPlayAgain}
            className='mt-2 px-6 py-2 rounded-full bg-green-500/30 hover:bg-green-500/50 ring-1 ring-green-400/60 text-green-200 text-sm font-semibold transition-colors'
          >
            Play Again
          </button>
        )}
      </div>
    </div>
  );
}
