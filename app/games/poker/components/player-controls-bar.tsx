'use client';

import PlayerActionIcons from './player-action-icons';

interface PlayerControlsBarProps {
  showPlayerControls: boolean;
  onActionTaken: () => void;
}

export default function PlayerControlsBar({ showPlayerControls, onActionTaken }: PlayerControlsBarProps) {
  return (
    <div className='h-12 flex items-center w-full rounded-lg px-2 py-1'>
      {showPlayerControls && <PlayerActionIcons onActionTaken={onActionTaken} />}
    </div>
  );
}
