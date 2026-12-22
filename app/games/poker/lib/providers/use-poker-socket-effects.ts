// app/lib/providers/poker/use-poker-socket-effects.ts

'use client';

import { useEffect } from 'react';
import type { Socket } from 'socket.io-client';
import { SOCKET_EVENTS } from '@/app/lib/socket/events';
import type { Player, Card, SerializedActionTimer } from '@/app/games/poker/lib/definitions/poker';
import type { PokerWinner } from '@/app/lib/socket/events';
import type { User } from '@/app/lib/definitions';

import {
  createStateUpdateHandler,
  createGameCreatedHandler,
  createGameDeletedHandler,
  createPlayerJoinedHandler,
  createPlayerLeftHandler,
  createPlayerPresenceUpdatedHandler,
  createGameLockedHandler,
  createGameUnlockedHandler,
  createBetPlacedHandler,
  createCardsDealtHandler,
  createRoundCompleteHandler,
  createDealerButtonMovedHandler,
  createTimerStartedHandler,
  createTimerPausedHandler,
  createTimerResumedHandler,
  createTimerClearedHandler,
  registerSocketHandlers,
  type GameStateSnapshot,
  type StateUpdaters,
} from './poker-socket-handlers';
import type { PokerSoundType } from '../hooks/use-poker-sounds';

/**
 * Dependencies required for socket effects
 */
export interface PokerSocketEffectsDeps {
  socket: Socket | null;
  gameId: string | null;
  user: User | null;
  setUser: (user: User | null) => void;
  stateRef: React.MutableRefObject<GameStateSnapshot>;
  updaters: StateUpdaters;
  resetGameState: () => void;
  setAvailableGames: React.Dispatch<React.SetStateAction<Array<{ id: string; code: string; creatorId: string | null }>>>;
  setStage: (stage: number) => void;
  setCommunalCards: (cards: Card[]) => void;
  setWinner: (winner?: PokerWinner) => void;
  setActionTimer: React.Dispatch<React.SetStateAction<SerializedActionTimer | undefined>>;
  setActionHistory: (history: unknown[]) => void;
  setIsActionProcessing: (processing: boolean) => void;
  setPendingAction: (action: { type: 'bet' | 'fold' | 'call' | 'raise'; playerId: string } | null) => void;
  playSound: (sound: PokerSoundType) => void;
  setCurrentPlayerIndex: (index: number) => void;
  setDealerButtonPosition: (position: number) => void;
}

/**
 * Custom hook to manage all poker socket event handlers
 *
 * This hook:
 * - Registers all socket event listeners
 * - Creates handlers for game state updates, bets, cards, timers, etc.
 * - Cleans up listeners on unmount
 * - Re-registers when dependencies change
 *
 * @param deps - All dependencies needed for socket handlers
 *
 * @example
 * ```tsx
 * usePokerSocketEffects({
 *   socket,
 *   gameId,
 *   stateRef,
 *   updaters: {
 *     updateGameId,
 *     updatePlayers,
 *     updateBettingState,
 *     updateStageState,
 *     updateGameStatus,
 *   },
 *   resetGameState,
 *   setAvailableGames,
 *   setStage,
 *   setCommunalCards,
 *   setWinner,
 *   setActionTimer,
 * });
 * ```
 */
export function usePokerSocketEffects(deps: PokerSocketEffectsDeps) {
  const {
    socket,
    gameId,
    user,
    setUser,
    stateRef,
    updaters,
    resetGameState,
    setAvailableGames,
    setStage,
    setCommunalCards,
    setWinner,
    setActionTimer,
    setActionHistory,
    setIsActionProcessing,
    setPendingAction,
    playSound,
    setCurrentPlayerIndex,
    setDealerButtonPosition,
  } = deps;

  useEffect(() => {
    if (!socket) return;

    // Create all socket event handlers
    const handleStateUpdate = createStateUpdateHandler({
      stateRef,
      updaters,
      gameId,
      resetGameState,
      setAvailableGames,
      setStage,
      setCommunalCards,
      setWinner,
      setActionTimer,
      setActionHistory,
      setIsActionProcessing,
      setPendingAction,
      playSound,
      user,
      setUser,
    });

    const handleGameCreated = createGameCreatedHandler(setAvailableGames);
    const handleGameDeleted = createGameDeletedHandler(gameId, resetGameState, setAvailableGames);
    const handlePlayerJoined = createPlayerJoinedHandler(updaters.updatePlayers, setActionHistory, updaters.updateGameStatus);
    const handlePlayerLeft = createPlayerLeftHandler(updaters.updatePlayers, updaters.updateGameStatus, setActionHistory, user);
    const handlePlayerPresenceUpdated = createPlayerPresenceUpdatedHandler(updaters.updatePlayers, () => stateRef.current.players);
    const handleGameLocked = createGameLockedHandler(updaters.updatePlayers, updaters.updateGameStatus, setActionHistory);
    const handleGameUnlocked = createGameUnlockedHandler(updaters.updateGameStatus, setStage, setDealerButtonPosition);
    const handleBetPlaced = createBetPlacedHandler(updaters.updateBettingState, setActionHistory, setIsActionProcessing, setPendingAction, updaters.updatePlayers);

    const handleCardsDealt = createCardsDealtHandler(updaters.updateStageState, updaters.updatePlayers, setCurrentPlayerIndex);
    const handleRoundComplete = createRoundCompleteHandler(setWinner, updaters.updatePlayers);
    const handleDealerButtonMoved = createDealerButtonMovedHandler(setDealerButtonPosition);
    const handleTimerStarted = createTimerStartedHandler(setActionTimer);
    const handleTimerPaused = createTimerPausedHandler(setActionTimer);
    const handleTimerResumed = createTimerResumedHandler(setActionTimer);
    const handleTimerCleared = createTimerClearedHandler(setActionTimer);

    // Register all socket handlers
    const cleanup = registerSocketHandlers(
      socket,
      {
        handleStateUpdate,
        handleGameCreated: handleGameCreated as (payload: unknown) => void,
        handleGameDeleted,
        handlePlayerJoined,
        handlePlayerLeft,
        handlePlayerPresenceUpdated,
        handleGameLocked,
        handleGameUnlocked,
        handleBetPlaced,
        handleCardsDealt,
        handleRoundComplete,
        handleDealerButtonMoved,
        handleTimerStarted,
        handleTimerPaused,
        handleTimerResumed,
        handleTimerCleared,
      },
      SOCKET_EVENTS
    );

    return cleanup;
  }, [
    socket,
    gameId,
    user,
    setUser,
    stateRef,
    updaters,
    resetGameState,
    setAvailableGames,
    setStage,
    setCommunalCards,
    setWinner,
    setActionTimer,
    setActionHistory,
    setIsActionProcessing,
    setPendingAction,
    playSound,
    setCurrentPlayerIndex,
    setDealerButtonPosition,
  ]);
}
