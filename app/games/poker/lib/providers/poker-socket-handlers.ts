// app/lib/providers/poker/poker-socket-handlers.ts

import type { Socket } from 'socket.io-client';
import type { Player, Card, Bet, GameStageProps, SerializedActionTimer } from '@/app/games/poker/lib/definitions/poker';
import type { User } from '@/app/lib/definitions';
import { clearGuestCredentials } from '@/app/games/poker/lib/utils/guest-utils';
import type {
  PokerStateUpdatePayload,
  PokerGameDeletedPayload,
  PokerPlayerJoinedPayload,
  PokerPlayerLeftPayload,
  PokerGameLockedPayload,
  PokerBetPlacedPayload,
  PokerCardsDealtPayload,
  PokerRoundCompletePayload,
  PokerActionTimerStartedPayload,
  PokerActionTimerResumedPayload,
  PokerWinner,
} from '@/app/lib/socket/events';

// ============= Socket Handler Factory Functions =============

export interface GameStateSnapshot {
  players: Player[];
  pot: Bet[];
  playerBets: number[];
  currentPlayerIndex: number;
  stage: number;
  communalCards: Card[];
  locked: boolean;
  winner?: {
    winnerId: string;
    winnerName: string;
    handRank: string;
    isTie: boolean;
    tiedPlayers?: string[];
  };
  gameId: string | null;
}

export interface StateUpdaters {
  updateGameId: (id: string) => void;
  updatePlayers: (players: Player[]) => void;
  updateBettingState: (pot: Bet[], playerBets: number[], currentPlayerIndex: number) => void;
  updateStageState: (stage: number, communalCards: Card[], deck: Card[], stages?: GameStageProps[]) => void;
  updateGameStatus: (locked: boolean, lockTime?: string, winner?: PokerWinner) => void;
}

export interface SocketHandlerDeps {
  stateRef: React.MutableRefObject<GameStateSnapshot>;
  updaters: StateUpdaters;
  setActionTimer: React.Dispatch<React.SetStateAction<SerializedActionTimer | undefined>>;
  setActionHistory: (history: unknown[]) => void;
  setIsActionProcessing: (processing: boolean) => void;
  setPendingAction: (action: { type: 'bet' | 'fold' | 'call' | 'raise'; playerId: string } | null) => void;
  user?: User | null;
  setUser?: (user: User | null) => void;
}

export const createStateUpdateHandler = (deps: SocketHandlerDeps) => {
  return (payload: PokerStateUpdatePayload) => {
    const currentState = deps.stateRef.current;

    // Update game ID if present
    if (payload._id && currentState.gameId !== payload._id.toString()) {
      deps.updaters.updateGameId(payload._id.toString());
    }

    // If this is a guest user who returned (ID is guest-pending), update their ID from the players array
    const user = deps.user;
    if (user?.isGuest && user?.id === 'guest-pending' && user?.username && deps.setUser) {
      const actualPlayer = payload.players.find(p =>
        p.id.startsWith('guest-') &&
        p.username === user.username &&
        !p.isAI
      );
      if (actualPlayer) {
        deps.setUser({ ...user, id: actualPlayer.id });
      }
    }

    // If the broadcast strips the current user's hand (unicast follows shortly after),
    // preserve the existing hand to avoid a visible flicker.
    const userId = deps.user?.id;
    let playersUpdate = payload.players;
    if (userId && payload.locked && !payload.winner) {
      const incomingMe = payload.players.find(p => p.id === userId);
      if (incomingMe && !incomingMe.hand?.length) {
        const existingMe = deps.stateRef.current.players.find(p => p.id === userId);
        if (existingMe?.hand?.length) {
          playersUpdate = payload.players.map(p =>
            p.id === userId ? { ...p, hand: existingMe.hand } : p
          );
        }
      }
    }

    // Update all state to prevent sync issues
    deps.updaters.updatePlayers(playersUpdate);
    deps.updaters.updateBettingState(payload.pot, payload.playerBets || [], payload.currentPlayerIndex || 0);
    deps.updaters.updateStageState(payload.stage, payload.communalCards, payload.deck, payload.stages as GameStageProps[] | undefined);
    deps.updaters.updateGameStatus(payload.locked, payload.lockTime, payload.winner);

    if (payload.actionHistory) {
      deps.setActionHistory(payload.actionHistory);
    }

    if (payload.actionTimer !== undefined) {
      deps.setActionTimer(payload.actionTimer as SerializedActionTimer);
    }

    // Clear action processing state (used for fold action which triggers full state update)
    deps.setIsActionProcessing(false);
    deps.setPendingAction(null);
  };
};

export const createGameCreatedHandler = (
  setAvailableGames: React.Dispatch<React.SetStateAction<Array<{ id: string; code: string; creatorId: string | null }>>>
) => {
  return (payload: { gameId?: string; _id?: string; code?: string; game?: { code?: string; players?: Array<{ id: string }> }; players?: Array<{ id: string }> }) => {
    const newGame = {
      id: payload.gameId || payload._id?.toString() || '',
      code: payload.game?.code || payload.code || '',
      creatorId: payload.game?.players?.[0]?.id || payload.players?.[0]?.id || null
    };
    setAvailableGames(prev => {
      // Avoid duplicates
      if (prev.some(g => g.id === newGame.id)) return prev;
      return [...prev, newGame];
    });
  };
};

export const createGameDeletedHandler = (
  gameId: string | null,
  resetGameState: () => void,
  setAvailableGames: React.Dispatch<React.SetStateAction<Array<{ id: string; code: string; creatorId: string | null }>>>
) => {
  return (payload: PokerGameDeletedPayload) => {
    setAvailableGames(prev => prev.filter(g => g.id !== payload.gameId));

    if (gameId === payload.gameId) {
      resetGameState();
    }
  };
};

export const createPlayerJoinedHandler = (
  updatePlayers: (players: Player[]) => void,
  setActionHistory: (history: unknown[]) => void,
  updateGameStatus: (locked: boolean, lockTime?: string, winner?: PokerWinner) => void
) => {
  return (payload: PokerPlayerJoinedPayload) => {
    updatePlayers(payload.players);
    if (payload.actionHistory) {
      setActionHistory(payload.actionHistory);
    }
    if (payload.lockTime !== undefined) {
      updateGameStatus(false, payload.lockTime, undefined);
    }
  };
};

export const createPlayerLeftHandler = (
  updatePlayers: (players: Player[]) => void,
  updateGameStatus: (locked: boolean, lockTime?: string, winner?: PokerWinner) => void,
  setActionHistory: (history: unknown[]) => void,
  user?: User | null
) => {
  return (payload: PokerPlayerLeftPayload) => {
    updatePlayers(payload.players);

    if (payload.actionHistory) {
      setActionHistory(payload.actionHistory);
    }

    if (payload.gameReset) {
      updateGameStatus(false, undefined, undefined);
    }

    if (user?.isGuest && payload.playerId === user.id) {
      clearGuestCredentials();
    }
  };
};

export const createGameLockedHandler = (
  updatePlayers: (players: Player[]) => void,
  updateGameStatus: (locked: boolean, lockTime?: string, winner?: PokerWinner) => void,
  setActionHistory: (history: unknown[]) => void,
  setCommunalCards: (cards: Card[]) => void,
) => {
  return (payload: PokerGameLockedPayload) => {
    updatePlayers(payload.players);
    updateGameStatus(true, payload.lockTime, undefined);
    setCommunalCards([]);

    if (payload.actionHistory !== undefined) {
      setActionHistory(payload.actionHistory);
    }
  };
};

export const createBetPlacedHandler = (
  updateBettingState: (pot: Bet[], playerBets: number[], currentPlayerIndex: number) => void,
  setActionHistory: (history: unknown[]) => void,
  setIsActionProcessing: (processing: boolean) => void,
  setPendingAction: (action: { type: 'bet' | 'fold' | 'call' | 'raise'; playerId: string } | null) => void,
  updatePlayers: (players: Player[]) => void,
  userId?: string,
  getCurrentPlayers?: () => Player[]
) => {
  return (payload: PokerBetPlacedPayload) => {
    updateBettingState(payload.pot, payload.playerBets, payload.currentPlayerIndex);

    if (payload.players) {
      let playersUpdate = payload.players;
      if (userId && getCurrentPlayers) {
        const incomingMe = payload.players.find(p => p.id === userId);
        if (incomingMe && !incomingMe.hand?.length) {
          const existingMe = getCurrentPlayers().find(p => p.id === userId);
          if (existingMe?.hand?.length) {
            playersUpdate = payload.players.map(p =>
              p.id === userId ? { ...p, hand: existingMe.hand } : p
            );
          }
        }
      }
      updatePlayers(playersUpdate);
    }

    if (payload.actionHistory && payload.actionHistory.length > 0) {
      setActionHistory(payload.actionHistory);
      // NOTE: Sounds handled by notification system
    }

    // Clear action processing state (bet/call/raise actions trigger this event)
    setIsActionProcessing(false);
    setPendingAction(null);
  };
};

export const createCardsDealtHandler = (
  updateStageState: (stage: number, communalCards: Card[], deck: Card[], stages?: GameStageProps[]) => void,
  updatePlayers: (players: Player[]) => void,
  setCurrentPlayerIndex: (index: number) => void,
  userId?: string,
  getCurrentPlayers?: () => Player[]
) => {
  return (payload: PokerCardsDealtPayload) => {
    if (payload.currentPlayerIndex !== undefined) {
      setCurrentPlayerIndex(payload.currentPlayerIndex);
    }

    if (payload.players) {
      let playersUpdate = payload.players;
      if (userId && getCurrentPlayers) {
        const incomingMe = payload.players.find(p => p.id === userId);
        if (incomingMe && !incomingMe.hand?.length) {
          const existingMe = getCurrentPlayers().find(p => p.id === userId);
          if (existingMe?.hand?.length) {
            playersUpdate = payload.players.map(p =>
              p.id === userId ? { ...p, hand: existingMe.hand } : p
            );
          }
        }
      }
      updatePlayers(playersUpdate);
    }

    updateStageState(
      payload.stage,
      payload.communalCards || [],
      payload.deck || [],
      payload.stages as GameStageProps[] | undefined
    );
  };
};

export const createRoundCompleteHandler = (
  setWinner: (winner?: PokerWinner) => void,
  updatePlayers: (players: Player[]) => void,
) => {
  return (payload: PokerRoundCompletePayload) => {
    setWinner(payload.winner);
    updatePlayers(payload.players);

    // NOTE: Sounds handled by notification system

    // Game restart flow is now fully server-driven:
    // 1. Server emits round_complete with winner (10s notification)
    // 2. Server automatically resets game after notification completes
    // 3. Server emits round_complete with winner: undefined
    // 4. Server auto-locks game after AUTO_LOCK_DELAY_MS
    // 5. Server emits game_locked event
    // All timing and state transitions handled server-side to avoid client-side fetch calls
  };
};

export const createDealerButtonMovedHandler = (
  setDealerButtonPosition: (position: number) => void
) => {
  return (payload: { dealerButtonPosition: number }) => {
    setDealerButtonPosition(payload.dealerButtonPosition);
  };
};

export const createPlayerPresenceUpdatedHandler = (
  updatePlayers: (players: Player[]) => void,
  getPlayers: () => Player[]
) => {
  return (payload: { playerId: string; isAway: boolean; username?: string }) => {
    const currentPlayers = getPlayers();

    const updatedPlayers = currentPlayers.map(p => {
      // Match by ID first
      let isMatch = p.id === payload.playerId;

      // For guest players, also try username match as fallback
      if (!isMatch && payload.playerId.startsWith('guest-') && payload.username && p.username) {
        isMatch = p.username === payload.username;
      }

      return isMatch ? { ...p, isAway: payload.isAway } : p;
    });

    updatePlayers(updatedPlayers);
  };
};

export const createGameUnlockedHandler = (
  updateGameStatus: (locked: boolean, lockTime?: string, winner?: PokerWinner) => void,
  updateStageState: (stage: number, communalCards: Card[], deck: Card[], stages?: GameStageProps[]) => void,
  setDealerButtonPosition: (position: number) => void
) => {
  return (payload: { locked: false; stage: number; dealerButtonPosition: number }) => {
    updateGameStatus(false, undefined, undefined);
    updateStageState(payload.stage, [], []);
    setDealerButtonPosition(payload.dealerButtonPosition);
  };
};

export const createTimerStartedHandler = (
  setActionTimer: React.Dispatch<React.SetStateAction<SerializedActionTimer | undefined>>
) => {
  return (payload: PokerActionTimerStartedPayload) => {
    setActionTimer({
      startTime: payload.startTime,
      duration: payload.duration,
      currentActionIndex: payload.currentActionIndex,
      totalActions: payload.totalActions,
      actionType: payload.actionType,
      targetPlayerId: payload.targetPlayerId,
      isPaused: false,
    });
  };
};

export const createTimerPausedHandler = (
  setActionTimer: React.Dispatch<React.SetStateAction<SerializedActionTimer | undefined>>
) => {
  return () => {
    setActionTimer(prev => prev ? { ...prev, isPaused: true } : undefined);
  };
};

export const createTimerResumedHandler = (
  setActionTimer: React.Dispatch<React.SetStateAction<SerializedActionTimer | undefined>>
) => {
  return (payload: PokerActionTimerResumedPayload) => {
    setActionTimer({
      startTime: payload.resumedAt,
      duration: payload.duration,
      currentActionIndex: payload.currentActionIndex,
      totalActions: payload.totalActions,
      actionType: payload.actionType,
      targetPlayerId: payload.targetPlayerId,
      isPaused: false,
    });
  };
};

export const createTimerClearedHandler = (
  setActionTimer: React.Dispatch<React.SetStateAction<SerializedActionTimer | undefined>>
) => {
  return () => {
    setActionTimer(undefined);
  };
};

// Old game notification handler removed - notifications now handled by NotificationProvider

export const registerSocketHandlers = (
  socket: Socket,
  handlers: {
    handleStateUpdate: (payload: PokerStateUpdatePayload) => void;
    handleGameCreated: (payload: unknown) => void;
    handleGameDeleted: (payload: PokerGameDeletedPayload) => void;
    handlePlayerJoined: (payload: PokerPlayerJoinedPayload) => void;
    handlePlayerLeft: (payload: PokerPlayerLeftPayload) => void;
    handlePlayerPresenceUpdated: (payload: { playerId: string; isAway: boolean; username?: string }) => void;
    handleGameLocked: (payload: PokerGameLockedPayload) => void;
    handleGameUnlocked: (payload: { locked: false; stage: number; dealerButtonPosition: number }) => void;
    handleBetPlaced: (payload: PokerBetPlacedPayload) => void;
    handleCardsDealt: (payload: PokerCardsDealtPayload) => void;
    handleRoundComplete: (payload: PokerRoundCompletePayload) => void;
    handleDealerButtonMoved: (payload: { dealerButtonPosition: number }) => void;
    handleTimerStarted: (payload: PokerActionTimerStartedPayload) => void;
    handleTimerPaused: () => void;
    handleTimerResumed: (payload: PokerActionTimerResumedPayload) => void;
    handleTimerCleared: () => void;
  },
  SOCKET_EVENTS: Record<string, string>
) => {
  socket.on(SOCKET_EVENTS.POKER_STATE_UPDATE, handlers.handleStateUpdate);
  socket.on(SOCKET_EVENTS.POKER_GAME_CREATED, handlers.handleGameCreated);
  socket.on(SOCKET_EVENTS.POKER_GAME_DELETED, handlers.handleGameDeleted);
  socket.on(SOCKET_EVENTS.POKER_PLAYER_JOINED, handlers.handlePlayerJoined);
  socket.on(SOCKET_EVENTS.POKER_PLAYER_LEFT, handlers.handlePlayerLeft);
  socket.on(SOCKET_EVENTS.POKER_PLAYER_PRESENCE_UPDATED, handlers.handlePlayerPresenceUpdated);
  socket.on(SOCKET_EVENTS.POKER_GAME_LOCKED, handlers.handleGameLocked);
  socket.on(SOCKET_EVENTS.POKER_GAME_UNLOCKED, handlers.handleGameUnlocked);
  socket.on(SOCKET_EVENTS.POKER_BET_PLACED, handlers.handleBetPlaced);
  socket.on(SOCKET_EVENTS.POKER_CARDS_DEALT, handlers.handleCardsDealt);
  socket.on(SOCKET_EVENTS.POKER_ROUND_COMPLETE, handlers.handleRoundComplete);
  socket.on(SOCKET_EVENTS.POKER_DEALER_BUTTON_MOVED, handlers.handleDealerButtonMoved);
  socket.on(SOCKET_EVENTS.POKER_ACTION_TIMER_STARTED, handlers.handleTimerStarted);
  socket.on(SOCKET_EVENTS.POKER_ACTION_TIMER_PAUSED, handlers.handleTimerPaused);
  socket.on(SOCKET_EVENTS.POKER_ACTION_TIMER_RESUMED, handlers.handleTimerResumed);
  socket.on(SOCKET_EVENTS.POKER_ACTION_TIMER_CLEARED, handlers.handleTimerCleared);

  return () => {
    socket.off(SOCKET_EVENTS.POKER_STATE_UPDATE, handlers.handleStateUpdate);
    socket.off(SOCKET_EVENTS.POKER_GAME_CREATED, handlers.handleGameCreated);
    socket.off(SOCKET_EVENTS.POKER_GAME_DELETED, handlers.handleGameDeleted);
    socket.off(SOCKET_EVENTS.POKER_PLAYER_JOINED, handlers.handlePlayerJoined);
    socket.off(SOCKET_EVENTS.POKER_PLAYER_LEFT, handlers.handlePlayerLeft);
    socket.off(SOCKET_EVENTS.POKER_PLAYER_PRESENCE_UPDATED, handlers.handlePlayerPresenceUpdated);
    socket.off(SOCKET_EVENTS.POKER_GAME_LOCKED, handlers.handleGameLocked);
    socket.off(SOCKET_EVENTS.POKER_GAME_UNLOCKED, handlers.handleGameUnlocked);
    socket.off(SOCKET_EVENTS.POKER_BET_PLACED, handlers.handleBetPlaced);
    socket.off(SOCKET_EVENTS.POKER_CARDS_DEALT, handlers.handleCardsDealt);
    socket.off(SOCKET_EVENTS.POKER_ROUND_COMPLETE, handlers.handleRoundComplete);
    socket.off(SOCKET_EVENTS.POKER_DEALER_BUTTON_MOVED, handlers.handleDealerButtonMoved);
    socket.off(SOCKET_EVENTS.POKER_ACTION_TIMER_STARTED, handlers.handleTimerStarted);
    socket.off(SOCKET_EVENTS.POKER_ACTION_TIMER_PAUSED, handlers.handleTimerPaused);
    socket.off(SOCKET_EVENTS.POKER_ACTION_TIMER_RESUMED, handlers.handleTimerResumed);
    socket.off(SOCKET_EVENTS.POKER_ACTION_TIMER_CLEARED, handlers.handleTimerCleared);
  };
};
