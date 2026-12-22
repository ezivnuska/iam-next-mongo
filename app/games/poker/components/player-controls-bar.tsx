'use client';

import PlayerActionIcons from './player-action-icons';

interface PlayerControlsBarProps {
  showPlayerControls: boolean;
  onActionTaken: () => void;
  compact?: boolean;
}

export default function PlayerControlsBar({ showPlayerControls, onActionTaken, compact }: PlayerControlsBarProps) {
  return (
    <div className={`${compact ? 'h-8' : 'h-12'} bg-transparent flex items-stretch justify-center rounded-lg px-2`}>
      {showPlayerControls && <PlayerActionIcons onActionTaken={onActionTaken} />}
    </div>
  );
}
