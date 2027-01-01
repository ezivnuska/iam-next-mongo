import type { Player, Card, Bet, GameStageProps, SerializedActionTimer } from '@/app/games/poker/lib/definitions/poker';
import type { PokerStateUpdatePayload, PokerWinner } from '@/app/lib/socket/events';

export interface StateSetters {
  setGameId: (id: string | null) => void;
  setPlayers: (players: Player[]) => void;
  setCommunalCards: (cards: Card[]) => void;
  setPot: (pot: Bet[]) => void;
  setStage: (stage: number) => void;
  setLocked: (locked: boolean) => void;
  setCurrentPlayerIndex: (index: number) => void;
  setDealerButtonPosition: (position: number) => void;
  setPlayerBets: (bets: number[]) => void;
  setGameStages: (stages: GameStageProps[]) => void;
  setWinner: (winner?: PokerWinner) => void;
  setActionHistory: (history: unknown[]) => void;
  setActionTimer: (timer?: SerializedActionTimer) => void;
  setCurrentStepId: (stepId: string | undefined) => void;
}

export const createResetGameState = (setters: StateSetters) => {
  return () => {
    setters.setGameId(null);
    setters.setPlayers([]);
    setters.setCommunalCards([]);
    setters.setPot([]);
    setters.setStage(0);
    setters.setLocked(false);
    setters.setCurrentPlayerIndex(0);
    setters.setDealerButtonPosition(0);
    setters.setPlayerBets([]);
    setters.setGameStages([]);
    setters.setWinner(undefined);
    setters.setActionHistory([]);
    setters.setActionTimer(undefined);
    setters.setCurrentStepId(undefined);
  };
};

export const createUpdateGameStatus = (
  setLocked: (locked: boolean) => void,
  setWinner: (winner?: PokerWinner) => void
) => {
  return (locked: boolean, winner?: PokerWinner) => {
    setLocked(locked);
    setWinner(winner);
  };
};

export const createUpdateGameState = (
  updateGameId: (id: string) => void,
  updatePlayers: (players: Player[]) => void,
  updateBettingState: (pot: Bet[], playerBets: number[], currentPlayerIndex?: number) => void,
  updateStageState: (stage: number, communalCards: Card[], currentPlayerIndex?: number, stages?: GameStageProps[]) => void,
  updateGameStatus: (locked: boolean, winner?: PokerWinner) => void,
  setActionHistory: (history: unknown[]) => void,
  setActionTimer: (timer?: SerializedActionTimer) => void,
  setDealerButtonPosition: (position: number) => void,
  setCurrentStepId: (stepId: string | undefined) => void
) => {
  return (state: PokerStateUpdatePayload) => {
    if (state._id) {
      updateGameId(state._id.toString());
    }
    updatePlayers(state.players);
    // currentPlayerIndex is routed through updateStageState so it is deferred with
    // stage/communalCards when an action notification is active (avoids the next
    // player's slot lighting up before the community card transition completes).
    updateBettingState(state.pot, state.playerBets ?? []);
    updateStageState(state.stage, state.communalCards, state.currentPlayerIndex ?? 0, state.stages as GameStageProps[] | undefined);
    // Clear winner atomically when stage resets to 0 so no render sees stage=0 + winner together.
    updateGameStatus(state.locked, state.stage === 0 ? undefined : state.winner);
    if (state.actionHistory) {
      setActionHistory(state.actionHistory);
    }
    if (state.actionTimer !== undefined) {
      setActionTimer(state.actionTimer as SerializedActionTimer);
    }
    if (state.dealerButtonPosition !== undefined) {
      setDealerButtonPosition(state.dealerButtonPosition);
    }
    setCurrentStepId(state.currentStepId);
  };
};
