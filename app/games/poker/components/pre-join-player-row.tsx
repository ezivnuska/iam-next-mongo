'use client';

import { useState, useCallback } from 'react';
import clsx from 'clsx';
import { useUser } from '@/app/lib/providers/user-provider';
import { usePokerBalance } from '@/app/games/poker/lib/hooks/use-poker-balance';
import { useScreenOrientation } from '@/app/games/lib/hooks/use-screen-orientation';
import { usePlayers, useGameState, usePokerActions, useViewers } from '@/app/games/poker/lib/providers/poker-provider';
import { useSocket } from '@/app/lib/providers/socket-provider';
import TimerRing from './timer-ring';
import GuestUsernameModal from './guest-username-modal';
import { createGuestUser, saveGuestCredentials } from '@/app/games/poker/lib/utils/guest-utils';

export default function PreJoinPlayerRow() {
  const { user, setUser } = useUser();
  const chipCount = usePokerBalance();
  const isLandscape = useScreenOrientation() === 'landscape';

  const { players } = usePlayers();
  const { locked } = useGameState();
  const { joinGame } = usePokerActions();
  const { gameId } = useViewers();
  const { isConnected, isRegistered } = useSocket();

  const socketReady = user ? isRegistered : isConnected;
  const isUserInGame = players.some(p => p.id === user?.id);
  const canJoinNow = !isUserInGame && !!gameId && players.length < 5 && socketReady && !locked;

  const [showGuestModal, setShowGuestModal] = useState(false);

  const handleJoin = useCallback(() => {
    if (!gameId) return;
    if (!user) { setShowGuestModal(true); return; }
    if (user.isGuest) joinGame(gameId, user.username);
    else joinGame(gameId);
  }, [gameId, user, joinGame]);

  const handleGuestSubmit = useCallback((username: string) => {
    if (!gameId) return;
    const guestUser = createGuestUser();
    guestUser.username = username;
    saveGuestCredentials(guestUser.id, username);
    setUser(guestUser);
    // username is passed explicitly to joinGame as guestUsername, so it
    // takes priority over any stale captured value — no delay needed.
    joinGame(gameId, username);
    setShowGuestModal(false);
  }, [gameId, setUser, joinGame]);

  return (
    <div className='poker-player-row flex flex-col w-[30%] min-w-0 px-2'>
      {user && (
        <div className={clsx(
          'pb-1 min-w-0 w-full gap-1',
          isLandscape
            ? 'flex items-center justify-between'
            : 'flex flex-col items-start',
        )}>
          <span className='text-sm font-semibold text-white truncate min-w-0'>{user.username}</span>
          <span className='text-sm font-bold text-yellow-400'>{chipCount ?? '…'}</span>
        </div>
      )}

      {canJoinNow ? (
        <TimerRing onClick={handleJoin}>
          <span className='text-white text-sm font-semibold'>Play</span>
        </TimerRing>
      ) : (
        <div className='h-28 opacity-60' />
      )}

      <GuestUsernameModal
        isOpen={showGuestModal}
        onClose={() => setShowGuestModal(false)}
        onSubmit={handleGuestSubmit}
        isGameLocked={locked}
      />
    </div>
  );
}
