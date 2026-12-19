'use client';

interface GameCenterDisplayProps {
  canJoin: boolean;
  onJoin: () => void;
}

export default function GameCenterDisplay({ canJoin, onJoin }: GameCenterDisplayProps) {
  if (!canJoin) return null;

  return (
    <div className='absolute inset-0 z-10 flex flex-col items-center justify-center pointer-events-none'>
      <button
        onClick={onJoin}
        className='poker-join-btn pointer-events-auto px-8 py-3 rounded-full bg-white hover:bg-white/90 text-green-900 text-base font-semibold tracking-wide transition-colors shadow-lg'
      >
        Play
      </button>
    </div>
  );
}
