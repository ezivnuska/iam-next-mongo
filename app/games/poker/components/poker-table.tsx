'use client';

import clsx from 'clsx';
import { useMemo, useState, useEffect, useCallback } from 'react';
import { PageContent } from '@iam/ui';
import { SwatchIcon } from '@heroicons/react/24/outline';
import { useSetTitle, useSetScreenLayout, useSetHeaderExtra } from '@/app/games/lib/providers/title-provider';
import WatcherCount from './watcher-count';
import { usePlayers, useGameState, usePokerActions, useViewers } from '@/app/games/poker/lib/providers/poker-provider';
import { useUser } from '@/app/lib/providers/user-provider';
import { loadGuestCredentials, clearGuestCredentials, generateGuestUsername, saveGuestCredentials } from '@/app/games/poker/lib/utils/guest-utils';
import { useSocket } from '@/app/lib/providers/socket-provider';
import { SOCKET_EVENTS } from '@/app/lib/socket/events';
import type { User } from '@/app/lib/definitions';
import { UserRole } from '@/app/lib/definitions/user';
import PokerTableList from './poker-table-list';

const GUEST_EXPIRATION_DAYS = 30;

export default function PokerTable() {
  useSetTitle('Poker');
  useSetScreenLayout('game');
  const { players } = usePlayers();
  const { isLoading } = useGameState();
  const { gameId } = useViewers();
  const { leaveGame } = usePokerActions();
  const { user, status, setUser } = useUser();
  const { socket, isConnected } = useSocket();

  // Restore guest user from localStorage on page load (for reconnection after refresh)
  const [guestRestorationComplete, setGuestRestorationComplete] = useState(false);

  useEffect(() => {
    if (status !== 'unauthenticated') {
      if (status === 'authenticated') setGuestRestorationComplete(true);
      return;
    }
    if (user) {
      setGuestRestorationComplete(true);
      return;
    }
    const stored = loadGuestCredentials();
    try {
      if (stored) {
        const isExpired = stored.createdAt
          ? (Date.now() - new Date(stored.createdAt).getTime()) > (GUEST_EXPIRATION_DAYS * 24 * 60 * 60 * 1000)
          : false;

        if (isExpired) {
          clearGuestCredentials();
          setGuestRestorationComplete(true);
          return;
        }

        const validUsername = /^[a-zA-Z0-9_-]{2,20}$/.test(stored.username)
          ? stored.username
          : generateGuestUsername();
        if (validUsername !== stored.username) saveGuestCredentials(stored.id, validUsername);

        const guestUser: User = {
          id: stored.id,
          username: validUsername,
          email: '',
          role: UserRole.User,
          bio: '',
          avatar: null,
          verified: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          isGuest: true,
        };
        setUser(guestUser);
      }
      setGuestRestorationComplete(true);
    } catch (e) {
      console.warn('[PokerTable] Failed to restore guest user from localStorage:', e);
      setGuestRestorationComplete(true);
    }
  }, [status, user, setUser]);

  const isUserInGame = useMemo(() => players.some(p => p.id === user?.id), [players, user?.id]);

  // When a guest player is seated and their localStorage credentials disappear (e.g. DevTools
  // "Clear site data"), leave the game the next time the tab becomes visible so the seat is freed.
  useEffect(() => {
    if (!user?.isGuest || !isUserInGame) return;
    const guestId = user.id;
    const handleVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      const stored = loadGuestCredentials();
      if (!stored || stored.id !== guestId) leaveGame();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [user?.isGuest, user?.id, isUserInGame, leaveGame]);

  const [watcherList, setWatcherList] = useState<Array<{ userId: string; username: string }>>([]);

  const [theme, setTheme] = useState<'default' | 'neumorph'>('default');
  useEffect(() => {
    const stored = localStorage.getItem('poker-theme');
    if (stored === 'neumorph') setTheme('neumorph');
  }, []);
  const handleThemeToggle = useCallback(() => {
    setTheme(t => {
      const next = t === 'default' ? 'neumorph' : 'default';
      localStorage.setItem('poker-theme', next);
      return next;
    });
  }, []);

  useEffect(() => {
    if (!socket || !gameId || !isConnected) return;
    socket.emit('poker:watching', { gameId });
    return () => {
      // Only emit when the socket is still connected (intentional unmount / navigation).
      // If the socket is already disconnected, the server's disconnect handler has already
      // removed this socket from the watcher set. Skipping here prevents the buffered
      // stop_watching from arriving after the reconnect's poker:watching and undoing it.
      if (socket.connected) socket.emit('poker:stop_watching', { gameId });
    };
  }, [socket, gameId, isConnected]);

  useEffect(() => {
    if (!socket || !gameId) return;
    const handleCount = ({ watchers = [] }: { gameId: string; count: number; watchers?: Array<{ userId: string; username: string }> }) => {
      setWatcherList(watchers);
    };
    socket.on(SOCKET_EVENTS.POKER_WATCHER_COUNT, handleCount);
    return () => { socket.off(SOCKET_EVENTS.POKER_WATCHER_COUNT, handleCount); };
  }, [socket, gameId]);

  const seatedIds = useMemo(() => new Set(players.filter(p => !p.isAI).map(p => p.id)), [players]);
  const displayedWatchers = useMemo(
    () => watcherList.filter(w => !seatedIds.has(w.userId)),
    [watcherList, seatedIds]
  );
  const headerExtraNode = useMemo(
    () => (
      <div className='flex items-center gap-1'>
        <button
          onClick={handleThemeToggle}
          className='w-8 h-8 flex items-center justify-center rounded-md transition-opacity opacity-50 hover:opacity-100'
          title={theme === 'neumorph' ? 'Default theme' : 'Neumorphic theme'}
        >
          <SwatchIcon className={clsx('w-5 h-5', { 'text-blue-400': theme === 'neumorph' })} />
        </button>
        <WatcherCount
          count={displayedWatchers.length}
          isWatching={!isUserInGame}
          watchers={displayedWatchers}
        />
      </div>
    ),
    [displayedWatchers, isUserInGame, handleThemeToggle, theme]
  );
  useSetHeaderExtra(headerExtraNode);

  useEffect(() => {
    const prev = document.body.style.overscrollBehavior;
    const prevHtml = document.documentElement.style.overscrollBehavior;
    document.body.style.overscrollBehavior = 'none';
    document.documentElement.style.overscrollBehavior = 'none';
    let startX = 0, startY = 0;
    const onTouchStart = (e: TouchEvent) => { startX = e.touches[0].clientX; startY = e.touches[0].clientY; };
    const onTouchMove = (e: TouchEvent) => {
      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;
      if (Math.abs(dx) > Math.abs(dy) && (startX < 30 || startX > window.innerWidth - 30))
        e.preventDefault();
    };
    document.addEventListener('touchstart', onTouchStart, { passive: true });
    document.addEventListener('touchmove', onTouchMove, { passive: false });
    return () => {
      document.body.style.overscrollBehavior = prev;
      document.documentElement.style.overscrollBehavior = prevHtml;
      document.removeEventListener('touchstart', onTouchStart);
      document.removeEventListener('touchmove', onTouchMove);
    };
  }, []);

  if (isLoading || !guestRestorationComplete) return null;

  return (
    <PageContent scrollable={false}>
      <div className='relative flex flex-col flex-1 min-h-0 min-w-0 px-1 py-1'>
        <PokerTableList theme={theme} />
      </div>
    </PageContent>
  );
}
