'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import { useUser } from '@/app/lib/providers/user-provider';
import { usePlayers, useGameState, usePokerActions } from '@/app/games/poker/lib/providers/poker-provider';

interface Spectator {
  userId: string;
  username: string;
}

interface LobbyProps {
  spectators: Spectator[];
}

export default function Lobby({ spectators }: LobbyProps) {
  const { user } = useUser();
  const { players } = usePlayers();
  const { winner, locked } = useGameState();
  const { leaveGame } = usePokerActions();

  const isUserInGame = useMemo(
    () => players.some(p => p.id === user?.id && !p.isAI),
    [players, user?.id]
  );

  const [leaveAfterGame, setLeaveAfterGame] = useState(false);

  const humanCount = useMemo(() => players.filter(p => !p.isAI).length, [players]);

  const prevWinnerIdRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (winner?.winnerId) {
      prevWinnerIdRef.current = winner.winnerId;
    } else if (prevWinnerIdRef.current && !winner && !locked && isUserInGame) {
      prevWinnerIdRef.current = undefined;
      if (humanCount === 1 || leaveAfterGame) {
        setLeaveAfterGame(false);
        leaveGame();
      }
    }
  }, [winner, locked, isUserInGame, humanCount, leaveAfterGame, leaveGame]);

  // Reset leave intent if user leaves the game via another path
  useEffect(() => {
    if (!isUserInGame) setLeaveAfterGame(false);
  }, [isUserInGame]);

  const otherSpectators = spectators.filter(s => s.userId !== user?.id);
  const hasSpectatorContent = otherSpectators.length > 0;

  return (
    <div className='flex flex-col gap-2 px-2 py-2 rounded-lg bg-white/5 border border-white/10'>
      {hasSpectatorContent && (
        <>
          <span className='text-[10px] font-semibold uppercase tracking-widest text-white/30'>Watching</span>
          <ul className='flex flex-wrap gap-x-3 gap-y-0.5'>
            {otherSpectators.map(s => (
              <li key={s.userId}>
                <span className='text-xs text-white/60'>{s.username}</span>
              </li>
            ))}
          </ul>
        </>
      )}

      {isUserInGame && locked && (
        <button
          onClick={() => setLeaveAfterGame(p => !p)}
          className={`self-start text-[10px] font-semibold px-2 py-0.5 rounded-full border transition-colors ${
            leaveAfterGame
              ? 'bg-red-900/40 border-red-500/50 text-red-300 hover:bg-red-900/60'
              : 'bg-white/5 border-white/15 text-white/40 hover:text-white/70 hover:border-white/30'
          }`}
        >
          {leaveAfterGame ? 'Leaving after game' : 'Leave after game'}
        </button>
      )}
    </div>
  );
}
