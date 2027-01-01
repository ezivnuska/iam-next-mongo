'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { usePlayers, useGameState, usePokerActions, useViewers } from '@/app/games/poker/lib/providers/poker-provider';
import { useUser } from '@/app/lib/providers/user-provider';
import { useSocket } from '@/app/lib/providers/socket-provider';
import { createGuestUser, saveGuestCredentials, generateGuestUsername } from '@/app/games/poker/lib/utils/guest-utils';

export default function GameTitleOverlay() {
  const { user, setUser } = useUser();
  const { players } = usePlayers();
  const { locked } = useGameState();
  const { joinGame } = usePokerActions();
  const { gameId } = useViewers();
  const { socket, isConnected, isRegistered } = useSocket();

  const pendingUsername = useRef(generateGuestUsername());

  const socketReady = user ? isRegistered : isConnected;
  const isUserInGame = players.some(p => p.id === user?.id);
  const canJoin = !isUserInGame && !!gameId && players.length < 5;

  const [isQueued, setIsQueued] = useState(false);

  useEffect(() => {
    if (isUserInGame || !gameId) setIsQueued(false);
  }, [isUserInGame, gameId]);

  const humanPlayers = players.filter(p => !p.isAI);
  const isGameActive = locked || humanPlayers.length > 0;

  const handleJoin = useCallback(() => {
    if (!gameId) return;
    if (locked) setIsQueued(true);
    if (!user) {
      const username = pendingUsername.current;
      const guestUser = createGuestUser();
      guestUser.username = username;
      saveGuestCredentials(guestUser.id, username);
      setUser(guestUser);
      socket?.emit('register', { userId: guestUser.id, username });
      joinGame(gameId, username);
      return;
    }
    if (user.isGuest) joinGame(gameId, user.username);
    else joinGame(gameId);
  }, [gameId, locked, user, setUser, joinGame, socket]);

  const visible = canJoin && !isQueued;

  return (
    <div
      className={clsx(
        'absolute inset-0 flex items-center justify-center z-20 bg-black/70 transition-opacity duration-300',
        visible ? 'opacity-100' : 'opacity-0 pointer-events-none',
      )}
    >
      <div
        className={clsx(
          'flex flex-col items-center gap-6 px-8 transition-transform duration-300',
          visible ? 'translate-y-0' : 'translate-y-2',
        )}
      >
        <h1 className='text-4xl font-black tracking-wide bg-gradient-to-b from-yellow-200 to-amber-500 bg-clip-text text-transparent drop-shadow-lg'>
          Texas Hold&apos;em
        </h1>
        <button
          onClick={handleJoin}
          disabled={!socketReady}
          className='text-white font-bold px-8 py-3 rounded-full bg-yellow-500/30 hover:bg-yellow-500/50 ring-2 ring-yellow-500/60 transition-colors text-lg disabled:opacity-40 disabled:pointer-events-none'
        >
          {isGameActive ? 'Join Next Round' : 'Play Now'}
        </button>
      </div>
    </div>
  );
}
