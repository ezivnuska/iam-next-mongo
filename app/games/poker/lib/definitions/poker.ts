import type { GameActionType } from './game-actions';

export type Suit = 'hearts' | 'clubs' | 'diamonds' | 'spades';

export type PlayerOrientation = 'ltr' | 'rtl' | 'ttb' | 'btt';
// ltr: left-to-right (avatar left, hand right)
// rtl: right-to-left (hand left, avatar right)
// ttb: top-to-bottom (avatar top, hand below)
// btt: bottom-to-top (hand top, avatar below)

export interface Card {
  id: string;
  type: number;
  suit: Suit;
  color: string;
  label: string;
  symbol: string;
}

export interface GameStageProps {
  players: Player[];
  bets: Bet[];
}

/**
 * @deprecated Chips are now represented as simple numbers (chipCount)
 * This interface is kept for backward compatibility during migration
 */
export interface Chip {
  id: string;
  value: number;
}

export interface Bet {
  player: string;
  playerId?: string;
  chipCount: number;
}

export interface PotInfo {
  amount: number;
  eligiblePlayers: string[];
  contributions: {
    [playerId: string]: number;
  };
}

export interface Player {
  id: string;
  username: string;
  hand: Card[];
  chipCount: number;
  folded?: boolean;
  isAllIn?: boolean;
  allInAmount?: number;
  isAI?: boolean;
  isAway?: boolean;
  isGuest?: boolean;
}

export enum GameStage {
  Preflop = 0,
  Flop = 1,
  Turn = 2,
  River = 3,
  Showdown = 4,
  End = 5,
}

export enum StageStatus {
  NOT_STARTED = 'not_started',
  ENTERING = 'entering',
  ACTIVE = 'active',
  COMPLETING = 'completing',
  COMPLETE = 'complete',
}

export interface WinnerInfo {
  winnerId: string;
  winnerName: string;
  handRank: string;
  isTie: boolean;
  tiedPlayers?: string[];
  potWinnings?: {
    potIndex: number;
    amount: number;
  }[];
}

export interface ActionTimer {
  startTime: Date;
  duration: number;
  currentActionIndex: number;
  totalActions: number;
  actionType: GameActionType;
  targetPlayerId?: string;
  isPaused: boolean;
  selectedAction?: 'fold' | 'call' | 'check' | 'bet' | 'raise';
}

export interface SerializedActionTimer extends Omit<ActionTimer, 'startTime' | 'actionType'> {
  startTime: string; // ISO string
  actionType: string; // String representation
  selectedBetAmount?: number;
}

export interface PokerGameDocument {
  _id: string;
  code: string;
  players: Player[];
  deck: Card[];
  communalCards: Card[];
  pot: Bet[];
  pots?: PotInfo[];
  stage: number;
  stageStatus?: StageStatus;
  locked: boolean;
  lockTime?: Date;
  processing: boolean;
  currentPlayerIndex: number;
  playerBets: number[];
  stages: GameStageProps[];
  winner?: WinnerInfo;
  actionTimer?: ActionTimer;
  stageCompletionChecks?: {
    bettingComplete: boolean;
    cardsDealt: boolean;
    notificationsSent: boolean;
  };
  createdAt: Date;
  updatedAt: Date;
}

export interface SerializedGameState extends Omit<PokerGameDocument, 'lockTime' | 'createdAt' | 'updatedAt' | 'actionTimer'> {
  lockTime?: string;
  createdAt: string;
  updatedAt: string;
  actionTimer?: SerializedActionTimer;
}

export interface GameState {
  players: Player[];
  deck: Card[];
  communalCards: Card[];
  pot: Bet[];
  stage: number;
  stageStatus?: StageStatus;
  stages: GameStageProps[];
  locked: boolean;
  playerBets: number[];
}
