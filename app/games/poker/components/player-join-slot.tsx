'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { useUser } from '@/app/lib/providers/user-provider';
import { usePokerBalance } from '@/app/games/poker/lib/hooks/use-poker-balance';
import { useScreenOrientation } from '@/app/games/lib/hooks/use-screen-orientation';
import { usePlayers, useGameState, usePokerActions, useViewers } from '@/app/games/poker/lib/providers/poker-provider';
import { useSocket } from '@/app/lib/providers/socket-provider';
import { createGuestUser, saveGuestCredentials, generateGuestUsername } from '@/app/games/poker/lib/utils/guest-utils';

export default function PlayerJoinSlot() {
  const { user, setUser } = useUser();
  const chipCount = usePokerBalance();
  const isLandscape = useScreenOrientation() === 'landscape';

  const { players } = usePlayers();
  const { locked } = useGameState();
  const { joinGame } = usePokerActions();
  const { gameId } = useViewers();
  const { socket, isConnected, isRegistered } = useSocket();

  const pendingUsername = useRef(generateGuestUsername());

  const socketReady = user ? isRegistered : isConnected;
  const isUserInGame = players.some(p => p.id === user?.id);
  const canJoinNow = !isUserInGame && !!gameId && players.length < 5 && socketReady;

  const [isQueued, setIsQueued] = useState(false);

  useEffect(() => {
    if (isUserInGame || !gameId) setIsQueued(false);
  }, [isUserInGame, gameId]);

  const handleJoin = useCallback(() => {
    if (!gameId) return;
    if (locked) setIsQueued(true);
    if (!user) {
      const username = pendingUsername.current;
      const guestUser = createGuestUser();
      guestUser.username = username;
      saveGuestCredentials(guestUser.id, username);
      setUser(guestUser);
      // Register before joining so socket.data.userId is set when join arrives
      socket?.emit('register', { userId: guestUser.id, username });
      joinGame(gameId, username);
      return;
    }
    if (user.isGuest) joinGame(gameId, user.username);
    else joinGame(gameId);
  }, [gameId, locked, user, setUser, joinGame, socket]);

  return (
    <div className='poker-player-row flex flex-col w-[30%] min-w-0 px-2'>
      <div className={clsx(
        'pb-1 min-w-0 w-full gap-1',
        isLandscape ? 'flex items-center justify-between' : 'flex flex-col items-start',
      )}>
        {user ? (
          <>
            <span className='text-sm font-semibold text-white truncate min-w-0'>{user.username}</span>
            <span className='text-sm font-bold text-yellow-400'>{chipCount ?? '…'}</span>
          </>
        ) : (
          <>
            <span className='text-sm font-semibold text-white/40 truncate min-w-0'>{pendingUsername.current}</span>
            <div className='h-4 w-10 bg-yellow-400/20 rounded animate-pulse' />
          </>
        )}
      </div>

      <div className='h-28 flex items-end justify-center pb-1'>
        {isQueued ? (
          <span className='text-white/40 text-xs font-medium'>Next Round</span>
        ) : canJoinNow ? (
          <button
            onClick={handleJoin}
            className='text-white text-sm font-semibold px-4 py-2 rounded-full bg-yellow-500/20 hover:bg-yellow-500/30 ring-1 ring-yellow-500/40 transition-colors'
          >
            Play
          </button>
        ) : (
          <>
            <div className='w-[42px] h-[58px] bg-white/10 rounded animate-pulse mr-1' />
            <div className='w-[42px] h-[58px] bg-white/10 rounded animate-pulse' />
          </>
        )}
      </div>
    </div>
  );
}
