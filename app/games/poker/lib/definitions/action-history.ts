export enum ActionHistoryType {
  PLAYER_JOINED = 'PLAYER_JOINED',
  PLAYER_LEFT = 'PLAYER_LEFT',
  PLAYER_BET = 'PLAYER_BET',
  PLAYER_RAISE = 'PLAYER_RAISE',
  PLAYER_CALL = 'PLAYER_CALL',
  PLAYER_FOLD = 'PLAYER_FOLD',
  PLAYER_ALL_IN = 'PLAYER_ALL_IN',
  CARDS_DEALT = 'CARDS_DEALT',
  STAGE_ADVANCED = 'STAGE_ADVANCED',
  GAME_STARTED = 'GAME_STARTED',
  GAME_ENDED = 'GAME_ENDED',
}

export interface GameActionHistory {
  id: string;
  timestamp: Date;
  stage: number;
  actionType: ActionHistoryType;
  playerId?: string;
  playerName?: string;
  chipAmount?: number;
  isBlind?: boolean;
  blindType?: 'small' | 'big';
  cardsDealt?: number;
  fromStage?: number;
  toStage?: number;
  winnerId?: string;
  winnerName?: string;
  handRank?: string;
  isTie?: boolean;
  tiedPlayers?: string[];
}

export interface SerializedGameActionHistory extends Omit<GameActionHistory, 'timestamp'> {
  timestamp: string;
}

export interface ActionsByStage {
  preGame: GameActionHistory[];
  preflop: GameActionHistory[];
  flop: GameActionHistory[];
  turn: GameActionHistory[];
  river: GameActionHistory[];
}
