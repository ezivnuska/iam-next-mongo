'use client';

import { useEffect, useState } from 'react';
import { useSocket } from '@/app/lib/providers/socket-provider';
import { useGameState } from '@/app/games/poker/lib/providers/poker-provider';
import { SOCKET_EVENTS } from '@/app/lib/socket/events';
import type { PokerPlayerJoinedPayload } from '@/app/lib/socket/events';

export function usePlayerJoinAnnouncement(): string | null {
  const { socket } = useSocket();
  const { locked } = useGameState();
  const [announcement, setAnnouncement] = useState<string | null>(null);

  useEffect(() => {
    if (locked) setAnnouncement(null);
  }, [locked]);

  useEffect(() => {
    if (!socket) return;
    const handler = (payload: PokerPlayerJoinedPayload) => {
      setAnnouncement(`${payload.player.username} joined`);
    };
    socket.on(SOCKET_EVENTS.POKER_PLAYER_JOINED, handler);
    return () => { socket.off(SOCKET_EVENTS.POKER_PLAYER_JOINED, handler); };
  }, [socket]);

  return announcement;
}
