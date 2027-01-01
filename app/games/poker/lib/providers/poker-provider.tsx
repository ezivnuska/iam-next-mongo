'use client';

import { useState, useCallback, ReactNode, useEffect, useMemo, useRef } from 'react';
import type { GameState, Player, Card, Bet, GameStageProps, SerializedActionTimer } from '@/app/games/poker/lib/definitions/poker';
import { useSocket } from '@/app/lib/providers/socket-provider';
import { useUser } from '@/app/lib/providers/user-provider';
import { SOCKET_EVENTS } from '@/app/lib/socket/events';
import type { PokerStateUpdatePayload } from '@/app/lib/socket/events';
import { calculateCurrentBet } from '@/app/games/poker/lib/utils/betting-helpers';
import { getStepPhase } from '@/app/games/poker/lib/utils/phase-utils';

import {
  GameStateContext,
  PotContext,
  PlayersContext,
  ViewersContext,
  ActionsContext,
  ProcessingContext,
} from './poker-contexts';

import {
  createResetGameState,
  createUpdateGameStatus,
  createUpdateGameState,
} from './poker-state-updaters';

import {
  createJoinGameAction,
  createStartGameAction,
  createPlaceBetAction,
  createFoldAction,
  createLeaveGameAction,
  createDeleteGameAction,
  createSetTurnTimerAction,
  createSetPresenceAction,
  initializeGames,
} from './poker-api-actions';

import { usePokerSocketEffects } from './use-poker-socket-effects';
import { usePokerSounds } from '../hooks/use-poker-sounds';
import { NotificationProvider, useNotifications } from './notification-provider';
import { PlayerNotificationProvider, usePlayerNotifications } from './player-notification-provider';
import { useStageCoordinator } from '../hooks/use-stage-coordinator';

function PokerProviderInner({ children }: { children: ReactNode }) {
  const { socket, isConnected } = useSocket();
  const { user, setUser } = useUser();
  const { playSound, initSounds } = usePokerSounds();
  const { isActionNotificationActive, currentNotification } = useNotifications();

  const [gameId, setGameId] = useState<string | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [communalCards, setCommunalCards] = useState<Card[]>([]);
  const [pot, setPot] = useState<Bet[]>([]);
  const [stage, setStage] = useState(0);
  const [locked, setLocked] = useState(false);
  const [currentPlayerIndex, setCurrentPlayerIndex] = useState(0);
  const [dealerButtonPosition, setDealerButtonPosition] = useState(0);
  const [playerBets, setPlayerBets] = useState<number[]>([]);
  const [gameStages, setGameStages] = useState<GameStageProps[]>([]);
  const [winner, setWinner] = useState<{
    winnerId: string;
    winnerName: string;
    handRank: string;
    isTie: boolean;
    tiedPlayers?: string[];
  }>();
  const [availableGames, setAvailableGames] = useState<Array<{ id: string; code: string; creatorId: string | null }>>([]);

  // Stage coordination - delays stage updates until notifications complete
  // This must be inside NotificationProvider
  const { applyStageUpdate, resetCoordinator } = useStageCoordinator(playSound);
  const { resetNotifications, showNotification } = useNotifications();
  const { showPlayerNotification, clearAllPlayerNotifications } = usePlayerNotifications();

  const [actionTimer, setActionTimer] = useState<SerializedActionTimer | undefined>();
  const [actionHistory, setActionHistory] = useState<unknown[]>([]);
  const [currentStepId, setCurrentStepId] = useState<string | undefined>();
  const [isLoading, setIsLoading] = useState(true);

  const [isActionProcessing, setIsActionProcessing] = useState(false);
  const [pendingAction, setPendingAction] = useState<{
    type: 'bet' | 'fold' | 'call' | 'raise';
    playerId: string;
  } | null>(null);

  const currentBet = useMemo(() => {
    return calculateCurrentBet(playerBets, currentPlayerIndex, players);
  }, [playerBets, currentPlayerIndex, players]);

  const canPlayerAct = useMemo(() => {
    if (!user) return false;
    const currentPlayer = players[currentPlayerIndex];
    const isCurrentPlayer = currentPlayer?.id === user.id;
    // Read via stable callback but depend on currentNotification so memo recomputes when notification clears
    const notificationsActive = isActionNotificationActive();
    // Always require cards to prevent showing action buttons before deal (guards stale stage state too)
    const hasCards = !!(currentPlayer?.hand && currentPlayer.hand.length > 0);
    return isCurrentPlayer && !notificationsActive && hasCards;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, players, currentPlayerIndex, currentNotification]);

  // Refs to access current state in socket handlers without re-subscribing
  const stateRef = useRef({
    players,
    pot,
    playerBets,
    currentPlayerIndex,
    stage,
    communalCards,
    locked,
    winner,
    gameId,
  });

  useEffect(() => {
    stateRef.current = {
      players,
      pot,
      playerBets,
      currentPlayerIndex,
      stage,
      communalCards,
      locked,
      winner,
      gameId,
    };
  }, [players, pot, playerBets, currentPlayerIndex, stage, communalCards, locked, winner, gameId]);

  const resetGameState = useCallback(() => {
    createResetGameState({
      setGameId,
      setPlayers,
      setCommunalCards,
      setPot,
      setStage,
      setLocked,
      setCurrentPlayerIndex,
      setDealerButtonPosition,
      setPlayerBets,
      setGameStages,
      setWinner,
      setActionHistory,
      setActionTimer,
      setCurrentStepId,
    })();
    resetNotifications();
    resetCoordinator();
  }, [resetNotifications, resetCoordinator]);

  const updateBettingState = useCallback((
    pot: Bet[],
    playerBets: number[],
    currentPlayerIndex?: number
  ) => {
    setPot(pot);
    setPlayerBets(playerBets);
    if (currentPlayerIndex !== undefined) setCurrentPlayerIndex(currentPlayerIndex);
  }, []);

  const updateStageState = useCallback((
    stage: number,
    communalCards: Card[],
    currentPlayerIndex?: number,
    stages?: GameStageProps[]
  ) => {
    const currentStage = stateRef.current.stage;
    const isStageAdvancing = stage > currentStage;

    if (isStageAdvancing && stage > 0) {
      clearAllPlayerNotifications();
    }

    if (stages) setGameStages(stages);

    applyStageUpdate(
      { stage, communalCards, currentPlayerIndex },
      setStage,
      setCommunalCards,
      setCurrentPlayerIndex,
    );
  }, [applyStageUpdate, clearAllPlayerNotifications]);

  const updateGameStatus = useCallback(
    createUpdateGameStatus(setLocked, setWinner),
    []
  );

  const updateGameState = useCallback(
    (state: PokerStateUpdatePayload) => {
      createUpdateGameState(
        setGameId,
        setPlayers,
        updateBettingState,
        updateStageState,
        updateGameStatus,
        setActionHistory,
        setActionTimer,
        setDealerButtonPosition,
        setCurrentStepId
      )(state);
    },
    [updateBettingState, updateStageState, updateGameStatus]
  );

  const joinGame = useCallback(
    createJoinGameAction(setGameId, socket, user?.username || user?.email, setUser),
    [socket, user, setUser]
  );
  const startGame = useCallback(createStartGameAction(gameId, socket), [gameId, socket]);

  const placeBetOriginal = useCallback(createPlaceBetAction(gameId, socket), [gameId, socket]);

  const placeBet = useCallback(async (chipCount: number) => {
    if (isActionProcessing || !user?.id) return;

    const actionType = currentBet === 0 ? 'bet' : (chipCount > currentBet ? 'raise' : 'call');

    const currentPlayer = players.find(p => p.id === user.id);
    if (!currentPlayer) {
      console.error('Current player not found');
      return;
    }

    const notificationType = chipCount === 0 ? 'player_check'
      : actionType === 'raise' ? 'player_raise'
      : actionType === 'bet' ? 'player_bet'
      : 'player_call';
    showPlayerNotification({
      playerId: user.id,
      message: notificationType,
      timestamp: Date.now(),
    });

    const potSnapshot = stateRef.current.pot;
    const playerBetsSnapshot = stateRef.current.playerBets;
    const playersSnapshot = stateRef.current.players;

    if (chipCount > 0) {
      setPot(prevPot => [
        ...prevPot,
        { player: currentPlayer.username, chipCount },
      ]);

      setPlayerBets(prevBets => {
        const newBets = [...prevBets];
        const playerIndex = players.findIndex(p => p.id === user.id);
        if (playerIndex !== -1) {
          newBets[playerIndex] = (newBets[playerIndex] || 0) + chipCount;
        }
        return newBets;
      });

      setPlayers(prevPlayers =>
        prevPlayers.map(p => p.id === user.id ? { ...p, chipCount: p.chipCount - chipCount } : p)
      );
    }

    setIsActionProcessing(true);
    setPendingAction({ type: actionType, playerId: user.id });

    const timeoutId = setTimeout(() => {
      setIsActionProcessing(false);
      setPendingAction(null);
      console.warn('Action timeout: No response from server');
    }, 5000);

    try {
      await placeBetOriginal(chipCount);
      clearTimeout(timeoutId);
    } catch (error) {
      clearTimeout(timeoutId);
      setIsActionProcessing(false);
      setPendingAction(null);
      if (chipCount > 0) {
        setPot(potSnapshot);
        setPlayerBets(playerBetsSnapshot);
        setPlayers(playersSnapshot);
      }
      console.error('Error placing bet:', error);
    }
  }, [placeBetOriginal, isActionProcessing, user, currentBet, players, showPlayerNotification]);

  const foldOriginal = useCallback(createFoldAction(gameId, socket), [gameId, socket]);
  const fold = useCallback(async () => {
    if (isActionProcessing || !user?.id) return;

    const currentPlayer = players.find(p => p.id === user.id);
    if (!currentPlayer) {
      console.error('Current player not found');
      return;
    }

    showPlayerNotification({
      playerId: user.id,
      message: 'player_fold',
      timestamp: Date.now(),
    });

    setIsActionProcessing(true);
    setPendingAction({ type: 'fold', playerId: user.id });

    const timeoutId = setTimeout(() => {
      setIsActionProcessing(false);
      setPendingAction(null);
      console.warn('Action timeout: No response from server');
    }, 5000);

    try {
      await foldOriginal();
      clearTimeout(timeoutId);
    } catch (error) {
      clearTimeout(timeoutId);
      setIsActionProcessing(false);
      setPendingAction(null);
      console.error('Error folding:', error);
    }
  }, [foldOriginal, isActionProcessing, user, players, showPlayerNotification]);

  const leaveGame = useCallback(
    createLeaveGameAction(gameId, resetGameState, setAvailableGames, socket, user),
    [gameId, resetGameState, socket, user]
  );
  const deleteGameFromLobby = useCallback(
    createDeleteGameAction(setAvailableGames),
    []
  );
  const setTurnTimerAction = useCallback(createSetTurnTimerAction(gameId, socket), [gameId, socket]);
  const setPresence = useCallback(createSetPresenceAction(gameId, socket), [gameId, socket]);

  const isUserInGame = useMemo(() => {
    if (!user) return false;
    // Simple ID match - guest IDs are stable from creation
    return players.some(p => p.id === user.id && !p.isAI);
  }, [user, players]);

  const presenceRef = useRef<{ socket: typeof socket; gameId: string | null; isUserInGame: boolean; isConnected: boolean }>({
    socket: null,
    gameId: null,
    isUserInGame: false,
    isConnected: false,
  });

  useEffect(() => {
    presenceRef.current = { socket, gameId, isUserInGame: !!isUserInGame, isConnected };
  }, [socket, gameId, isUserInGame, isConnected]);

  useEffect(() => {
    if (!isUserInGame || !isConnected || !gameId) return;

    setPresence(false);

    return () => {
      const { socket: currentSocket, gameId: currentGameId, isUserInGame: wasInGame } = presenceRef.current;
      if (!wasInGame || !currentSocket || !currentGameId) return;
      if (!currentSocket.connected) return;
      try {
        currentSocket.emit('poker:set_presence', { gameId: currentGameId, isAway: true });
      } catch (error) {
        console.error('[PokerProvider] Failed to send away presence:', error);
      }
    };
  }, [isUserInGame, isConnected, gameId, setPresence]);

  const clearTimerOptimistically = useCallback(() => {
    setActionTimer(undefined);
  }, []);

  const [leaveAfterRound, setLeaveAfterRound] = useState(false);

  useEffect(() => {
    if (winner && leaveAfterRound && isUserInGame) {
      setLeaveAfterRound(false);
      leaveGame();
    }
  }, [winner, leaveAfterRound, isUserInGame, leaveGame]);

  useEffect(() => { if (!isUserInGame) setLeaveAfterRound(false); }, [isUserInGame]);

  const scheduleLeaveAfterRound = useCallback(() => {
    setLeaveAfterRound(true);
  }, []);

  useEffect(() => {
    const initialize = async () => {
      await initializeGames(setAvailableGames, setGameId, updateGameState);
      await initSounds();
      setIsLoading(false);
    };
    initialize();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);



  const updaters = useMemo(() => ({
    updateGameId: setGameId,
    updatePlayers: setPlayers,
    updateBettingState,
    updateStageState,
    updateGameStatus,
  }), [updateBettingState, updateStageState, updateGameStatus]);

  usePokerSocketEffects({
    socket,
    gameId,
    user,
    setUser,
    stateRef,
    updaters,
    resetGameState,
    setAvailableGames,
    setWinner,
    setActionTimer,
    setActionHistory,
    setIsActionProcessing,
    setPendingAction,
    setCurrentPlayerIndex,
    setDealerButtonPosition,
    setCommunalCards,
  });

  const currentPhase = useMemo(
    () => (locked && !winner ? getStepPhase(currentStepId) : null),
    [locked, winner, currentStepId]
  );

  const gameStateValue = useMemo(() => ({
    stage,
    stages: gameStages,
    locked,
    currentPlayerIndex,
    dealerButtonPosition,
    currentBet,
    playerBets,
    communalCards,
    winner,
    actionTimer,
    actionHistory,
    isLoading,
    canPlayerAct,
    leaveAfterRound,
    currentPhase,
  }), [stage, gameStages, locked, currentPlayerIndex, dealerButtonPosition, currentBet, playerBets, communalCards, winner, actionTimer, actionHistory, isLoading, canPlayerAct, leaveAfterRound, currentPhase]);

  const potValue = useMemo(() => {
    const { potTotal, playerContributions } = pot.reduce(
      (acc, bet: Bet) => {
        acc.potTotal += bet.chipCount;
        acc.playerContributions[bet.player] = (acc.playerContributions[bet.player] || 0) + bet.chipCount;
        return acc;
      },
      { potTotal: 0, playerContributions: {} as Record<string, number> }
    );
    return { pot, potTotal, playerContributions };
  }, [pot]);

  const playersValue = useMemo(() => ({ players }), [players]);

  const viewersValue = useMemo(() => ({ gameId, availableGames }), [gameId, availableGames]);

  const actionsValue = useMemo(() => ({
    joinGame,
    startGame,
    placeBet,
    fold,
    leaveGame,
    scheduleLeaveAfterRound,
    deleteGameFromLobby,
    setTurnTimerAction,
    clearTimerOptimistically,
    playSound,
    updateBettingState,
  }), [joinGame, startGame, placeBet, fold, leaveGame, scheduleLeaveAfterRound, deleteGameFromLobby, setTurnTimerAction, clearTimerOptimistically, playSound, updateBettingState]);

  const processingValue = useMemo(() => ({
    isActionProcessing,
    pendingAction,
  }), [isActionProcessing, pendingAction]);

  return (
    <GameStateContext.Provider value={gameStateValue}>
      <PotContext.Provider value={potValue}>
        <PlayersContext.Provider value={playersValue}>
          <ViewersContext.Provider value={viewersValue}>
            <ActionsContext.Provider value={actionsValue}>
              <ProcessingContext.Provider value={processingValue}>
                {children}
              </ProcessingContext.Provider>
            </ActionsContext.Provider>
          </ViewersContext.Provider>
        </PlayersContext.Provider>
      </PotContext.Provider>
    </GameStateContext.Provider>
  );
}

export function PokerProvider({ children }: { children: ReactNode }) {
  return (
    <NotificationProvider>
      <PlayerNotificationProvider>
        <PokerProviderInner>
          {children}
        </PokerProviderInner>
      </PlayerNotificationProvider>
    </NotificationProvider>
  );
}

export {
  useGameState,
  usePot,
  usePlayers,
  useViewers,
  usePokerActions,
  useProcessing,
} from './poker-hooks';

export { useNotifications } from './notification-provider';
