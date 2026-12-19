'use client';

import { useState } from 'react';
import { EyeIcon } from '@heroicons/react/24/outline';
import { useScreenOrientation } from '@/app/games/lib/hooks/use-screen-orientation';

interface Watcher {
  userId: string;
  username: string;
}

interface WatcherCountProps {
  count: number;
  isWatching?: boolean;
  watchers?: Watcher[];
}

export default function WatcherCount({ count, isWatching = false, watchers = [] }: WatcherCountProps) {
  const [hovering, setHovering] = useState(false);
  const [pinned, setPinned] = useState(false);
  const isLandscape = useScreenOrientation() === 'landscape';
  const open = hovering || pinned;

  if (count === 0 && !isWatching) return null;

  return (
    <div
      className={`relative flex items-center gap-1 select-none cursor-pointer ${isWatching ? 'text-white' : 'text-white/40'}`}
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
      onClick={() => setPinned(p => !p)}
    >
      <EyeIcon className={isLandscape ? 'w-9 h-9' : 'w-7 h-7'} />
      {count > 0 && <span className='text-sm'>{count}</span>}

      {open && (
        <div className='absolute top-full right-0 mt-1 bg-zinc-900 border border-white/10 rounded-lg px-3 py-2 min-w-[120px] z-50 shadow-lg'>
          {watchers.length > 0 ? (
            <ul className='space-y-0.5'>
              {watchers.map(w => (
                <li key={w.userId} className='text-sm text-white/80 whitespace-nowrap'>
                  {w.username}
                </li>
              ))}
            </ul>
          ) : (
            <span className='text-xs text-white/40'>No viewers</span>
          )}
        </div>
      )}
    </div>
  );
}
