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
        className='poker-join-btn pointer-events-auto px-8 py-3 rounded-full bg-green-600 hover:bg-green-500 text-white text-base font-semibold tracking-wide transition-colors shadow-lg'
      >
        Play
      </button>
    </div>
  );
}
