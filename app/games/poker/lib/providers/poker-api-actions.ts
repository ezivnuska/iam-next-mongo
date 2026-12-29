// app/lib/providers/poker/poker-api-actions.ts

import type { Dispatch, SetStateAction } from 'react';
import type { Socket } from 'socket.io-client';
import type { User } from '@/app/lib/definitions';
import { SOCKET_EVENTS } from '@/app/lib/socket/events';
import type { PokerStateUpdatePayload } from '@/app/lib/socket/events';
import { clearGuestCredentials } from '@/app/games/poker/lib/utils/guest-utils';

// Registers paired once-listeners for success/error and removes both after timeoutMs
// if neither fires — prevents indefinite listener accumulation on server non-response.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function withAck(
  socket: Socket,
  successEvent: string,
  errorEvent: string,
  onSuccess: (data: any) => void,
  onError: (data: { error?: string }) => void,
  timeoutMs = 10_000
): void {
  const cleanup = () => {
    socket.off(successEvent, handleSuccess);
    socket.off(errorEvent, handleError);
  };
  const timer = setTimeout(cleanup, timeoutMs);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handleSuccess = (data: any) => { clearTimeout(timer); cleanup(); onSuccess(data); };
  const handleError = (data: { error?: string }) => { clearTimeout(timer); cleanup(); onError(data); };
  socket.once(successEvent, handleSuccess);
  socket.once(errorEvent, handleError);
}

export const createJoinGameAction = (
  setGameId: (id: string | null) => void,
  socket: Socket | null,
  username?: string,
  setUser?: (user: User | null) => void
) => {
  return async (gameId: string, guestUsername?: string) => {
    try {
      if (!socket || !socket.connected) {
        console.error('[Join Game] Socket not connected');
        alert('Connection error. Please refresh the page.');
        return;
      }

      setGameId(gameId);

      // Use provided guest username if available, otherwise fall back to user's username
      const usernameToSend = guestUsername || username;
      socket.emit(SOCKET_EVENTS.POKER_JOIN_GAME, { gameId, username: usernameToSend });

      withAck(
        socket,
        SOCKET_EVENTS.POKER_JOIN_SUCCESS,
        SOCKET_EVENTS.POKER_JOIN_ERROR,
        () => {},
        (data) => {
          const errorMessage = data.error || 'Failed to join game';
          if (errorMessage.includes('locked')) {
            console.warn('[Join Game] Game is currently locked (in progress). Please wait for the current round to finish.');
            alert('Game is currently in progress. Please wait for the current round to finish and try again.');
          } else {
            console.error('[Join Game]', errorMessage);
            alert(`Failed to join game: ${errorMessage}`);
          }
          setGameId(null);
        }
      );
    } catch (error) {
      console.error('Error joining game:', error);
      alert('Error joining game. Please try again.');
      setGameId(null);
    }
  };
};

export const createStartGameAction = (gameId: string | null, socket: Socket | null) => {
  return async () => {
    if (!gameId || !socket || !socket.connected) return;
    socket.emit('poker:start_game', { gameId });
  };
};

export const createPlaceBetAction = (gameId: string | null, socket: Socket | null) => {
  return async (chipCount: number = 1) => {
    if (!gameId || !socket || !socket.connected) {
      console.error('[Place Bet] Invalid state - gameId:', gameId, 'socket connected:', socket?.connected);
      return;
    }

    socket.emit(SOCKET_EVENTS.POKER_BET, { gameId, chipCount });

    withAck(
      socket,
      SOCKET_EVENTS.POKER_BET_SUCCESS,
      SOCKET_EVENTS.POKER_BET_ERROR,
      () => {},
      (data) => {
        const errorMessage = data.error || 'Failed to place bet';
        console.error('[Place Bet]', errorMessage);
        alert(`Failed to place bet: ${errorMessage}`);
      }
    );
  };
};

export const createFoldAction = (gameId: string | null, socket: Socket | null) => {
  return async () => {
    if (!gameId || !socket || !socket.connected) {
      console.error('[Fold] Invalid state - gameId:', gameId, 'socket connected:', socket?.connected);
      return;
    }

    socket.emit(SOCKET_EVENTS.POKER_FOLD, { gameId });

    withAck(
      socket,
      SOCKET_EVENTS.POKER_FOLD_SUCCESS,
      SOCKET_EVENTS.POKER_FOLD_ERROR,
      () => {},
      (data) => {
        console.warn('[Fold]', data.error || 'Failed to fold');
      }
    );
  };
};

export const createLeaveGameAction = (
  gameId: string | null,
  resetGameState: () => void,
  setAvailableGames: Dispatch<SetStateAction<Array<{ id: string; code: string; creatorId: string | null }>>>,
  socket: Socket | null,
  user: User | null
) => {
  return async () => {
    if (!gameId || !socket || !socket.connected) {
      console.error('[Leave Game] Invalid state - gameId:', gameId, 'socket connected:', socket?.connected);
      return;
    }

    socket.emit(SOCKET_EVENTS.POKER_LEAVE_GAME, { gameId });

    withAck(
      socket,
      SOCKET_EVENTS.POKER_LEAVE_SUCCESS,
      SOCKET_EVENTS.POKER_LEAVE_ERROR,
      (data: { gameState?: { deleted?: boolean } }) => {
        if (user?.isGuest) {
          clearGuestCredentials();
        }
        if (data.gameState?.deleted) {
          resetGameState();
          setAvailableGames(prev => prev.filter(g => g.id !== gameId));
        }
        // Note: Don't reset local state here - socket events (POKER_PLAYER_LEFT, POKER_STATE_UPDATE)
        // will update the state properly without causing visual flicker
      },
      (data) => {
        console.error('[Leave Game]', data.error || 'Failed to leave game');
      }
    );
  };
};

export const createDeleteGameAction = (
  setAvailableGames: Dispatch<SetStateAction<Array<{ id: string; code: string; creatorId: string | null }>>>
) => {
  return async (gameIdToDelete: string) => {
    try {
      const response = await fetch('/api/poker/delete', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ gameId: gameIdToDelete }),
      });
      if (response.ok) {
        setAvailableGames(prev => prev.filter(g => g.id !== gameIdToDelete));
      } else {
        console.error('Failed to delete game from lobby');
      }
    } catch (error) {
      console.error('Error deleting game from lobby:', error);
    }
  };
};

export const createSetTurnTimerAction = (gameId: string | null, socket: Socket | null) => {
  return async (timerAction: 'fold' | 'call' | 'check' | 'bet' | 'raise', betAmount?: number) => {
    if (!gameId || !socket || !socket.connected) {
      console.error('[Timer] Invalid state - gameId:', gameId, 'socket connected:', socket?.connected);
      return;
    }

    socket.emit(SOCKET_EVENTS.POKER_SET_TIMER_ACTION, { gameId, timerAction, betAmount });

    withAck(
      socket,
      SOCKET_EVENTS.POKER_TIMER_SUCCESS,
      SOCKET_EVENTS.POKER_TIMER_ERROR,
      () => {},
      (data) => {
        console.error('[Timer]', data.error || 'Failed to set timer action');
      }
    );
  };
};

export const createSetPresenceAction = (gameId: string | null, socket: Socket | null) => {
  return async (isAway: boolean) => {
    if (!gameId || !socket || !socket.connected) {
      console.error('[Presence] Invalid state - gameId:', gameId, 'socket connected:', socket?.connected);
      return;
    }
    socket.emit(SOCKET_EVENTS.POKER_SET_PRESENCE, { gameId, isAway });
  };
};

export const initializeGames = async (
  setAvailableGames: Dispatch<SetStateAction<Array<{ id: string; code: string; creatorId: string | null }>>>,
  setGameId: (id: string) => void,
  updateGameState: (state: PokerStateUpdatePayload) => void
) => {
  try {
    const response = await fetch('/api/poker/singleton');

    if (response.ok) {
      const data = await response.json();
      if (data.game) {
        setGameId(data.game._id);
        updateGameState(data.game);

        setAvailableGames([{
          id: data.game._id,
          code: 'MAIN',
          creatorId: null,
        }]);
      }
    } else {
      const errorData = await response.json().catch(() => ({}));
      console.error('Failed to load singleton game:', errorData);
      console.error('Status:', response.status, response.statusText);
    }
  } catch (error) {
    console.error('Error initializing singleton game:', error);
  }
};
