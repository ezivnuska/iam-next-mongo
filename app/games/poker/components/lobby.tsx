'use client';

interface Spectator {
  userId: string;
  username: string;
}

interface LobbyProps {
  spectators: Spectator[];
}

export default function Lobby({ spectators }: LobbyProps) {
  if (spectators.length === 0) return null;

  return (
    <div className='flex flex-col gap-1 px-2 py-2 rounded-lg bg-white/5 border border-white/10'>
      <span className='text-[10px] font-semibold uppercase tracking-widest text-white/30'>Watching</span>
      <ul className='flex flex-wrap gap-x-3 gap-y-0.5'>
        {spectators.map(s => (
          <li key={s.userId} className='text-xs text-white/60'>
            {s.username}
          </li>
        ))}
      </ul>
    </div>
  );
}
