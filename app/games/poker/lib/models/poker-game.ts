import mongoose, { Schema, model, models, Document } from 'mongoose';
import type { Card, Bet, Player, GameStageProps, PotInfo } from '@/app/games/poker/lib/definitions/poker';
import { GameStage, StageStatus } from '@/app/games/poker/lib/definitions/poker';
import type { GameActionHistory } from '@/app/games/poker/lib/definitions/action-history';

export interface PokerGameDocument extends Document {
  code: string;
  players: Player[];
  deck: Card[];
  communalCards: Card[];
  pot: Bet[];
  pots?: PotInfo[];
  stage: GameStage | number;
  stageStatus?: StageStatus;
  locked: boolean;
  lockedAt?: Date;
  lockTime?: Date;
  queuedPlayers?: Array<{ id: string; username: string }>;
  processing: boolean;
  processingStartedAt?: Date;
  currentPlayerIndex: number;
  dealerButtonPosition: number;
  playerBets: number[];
  stages: GameStageProps[];
  actionHistory: GameActionHistory[];
  winner?: {
    winnerId: string;
    winnerName: string;
    handRank: string;
    isTie: boolean;
    tiedPlayers?: string[];
  };
  currentStep?: {
    stageNumber: number;
    stepNumber: number;
    stepId: string;
    startedAt: Date;
    completedRequirements: string[];
  };
  actionTimer?: {
    startTime: Date;
    duration: number;
    currentActionIndex: number;
    totalActions: number;
    actionType: string;
    targetPlayerId?: string;
    isPaused: boolean;
    selectedAction?: 'fold' | 'call' | 'check' | 'bet' | 'raise';
    selectedBetAmount?: number;
  };
  stageCompletionChecks?: {
    bettingComplete: boolean;
    cardsDealt: boolean;
    notificationsSent: boolean;
  };
  autoAdvanceMode?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const CardSchema = new Schema<Card>(
  {
    id: { type: String },
    type: { type: Number, required: true },
    suit: {
      type: String,
      enum: ['hearts', 'clubs', 'diamonds', 'spades'],
      required: true,
    },
    label: { type: String, required: true },
    symbol: { type: String, required: true },
    color: { type: String, required: true },
  },
  { _id: false }
);

const PlayerSchema = new Schema<Player>(
  {
    id: { type: String, required: true },
    username: { type: String, required: true },
    hand: { type: [CardSchema], default: [] },
    chipCount: { type: Number, required: true, default: 0 },
    folded: { type: Boolean, required: false },
    isAllIn: { type: Boolean, required: false },
    allInAmount: { type: Number, required: false },
    isAI: { type: Boolean, required: false, default: false },
    isAway: { type: Boolean, required: false, default: false },
    isGuest: { type: Boolean, required: false, default: false },
  },
  { _id: false }
);

const BetSchema = new Schema<Bet>(
  {
    player: { type: String, required: true },
    playerId: { type: String, required: false },
    chipCount: { type: Number, required: true, default: 0 },
  },
  { _id: false }
);

const GameStagePropsSchema = new Schema<GameStageProps>(
  {
    players: { type: [PlayerSchema], required: true },
    bets: { type: [BetSchema], required: true },
  },
  { _id: false }
);

const ActionHistorySchema = new Schema<GameActionHistory>(
  {
    id: { type: String, required: true },
    timestamp: { type: Date, required: true },
    stage: { type: Number, required: true },
    actionType: { type: String, required: true },
    playerId: { type: String, required: false },
    playerName: { type: String, required: false },
    chipAmount: { type: Number, required: false },
    cardsDealt: { type: Number, required: false },
    fromStage: { type: Number, required: false },
    toStage: { type: Number, required: false },
    winnerId: { type: String, required: false },
    winnerName: { type: String, required: false },
  },
  { _id: false }
);

const PotInfoSchema = new Schema(
  {
    amount: { type: Number, required: true },
    eligiblePlayers: { type: [String], required: true },
    contributions: { type: Map, of: Number, default: {} },
  },
  { _id: false }
);

const PokerGameSchema = new Schema<PokerGameDocument>(
  {
    code: { type: String, required: true, unique: true },
    players: { type: [PlayerSchema], default: [] },
    deck: { type: [CardSchema], default: [] },
    communalCards: { type: [CardSchema], default: [] },
    pot: { type: [BetSchema], default: [] },
    pots: { type: [PotInfoSchema], required: false },
    stage: {
      type: Number,
      enum: [GameStage.Preflop, GameStage.Flop, GameStage.Turn, GameStage.River, GameStage.Showdown, GameStage.End],
      default: GameStage.Preflop, // Games start at Preflop stage (0)
    },

    stageStatus: {
      type: String,
      enum: [
        StageStatus.NOT_STARTED,
        StageStatus.ENTERING,
        StageStatus.ACTIVE,
        StageStatus.COMPLETING,
        StageStatus.COMPLETE
      ],
      default: StageStatus.ACTIVE,
      required: false,
    },

    stageCompletionChecks: {
      type: {
        bettingComplete: { type: Boolean, default: false },
        cardsDealt: { type: Boolean, default: false },
        notificationsSent: { type: Boolean, default: false },
      },
      required: false,
    },

    autoAdvanceMode: { type: Boolean, default: false, required: false },

    locked: { type: Boolean, default: false },
    lockedAt: { type: Date, required: false },
    lockTime: { type: Date, required: false },
    queuedPlayers: {
      type: [{
        id: { type: String, required: true },
        username: { type: String, required: true }
      }],
      default: [],
      required: false
    },
    processing: { type: Boolean, default: false },
    processingStartedAt: { type: Date, required: false },
    currentPlayerIndex: { type: Number, default: 0 },
    dealerButtonPosition: { type: Number, default: 0 },
    playerBets: { type: [Number], default: [] },
    stages: { type: [GameStagePropsSchema], default: [] },
    actionHistory: { type: [ActionHistorySchema], default: [] },
    winner: {
      type: {
        winnerId: String,
        winnerName: String,
        handRank: String,
        isTie: Boolean,
        tiedPlayers: [String],
      },
      required: false,
    },
    currentStep: {
      type: {
        stageNumber: Number,
        stepNumber: Number,
        stepId: String,
        startedAt: Date,
        completedRequirements: [String],
      },
      required: false,
    },
    actionTimer: {
      type: {
        startTime: Date,
        duration: Number,
        currentActionIndex: Number,
        totalActions: Number,
        actionType: String,
        targetPlayerId: String,
        isPaused: Boolean,
        selectedAction: {
          type: String,
          enum: ['fold', 'call', 'check', 'bet', 'raise'],
          required: false,
        },
        selectedBetAmount: {
          type: Number,
          required: false,
        },
      },
      required: false,
    },
  },
  {
    timestamps: true,
    optimisticConcurrency: true,
    strict: true,
    strictQuery: true,
    bufferCommands: false,
  }
);

PokerGameSchema.index({ 'players.id': 1 })

export const PokerGame =
  models.PokerGame || model<PokerGameDocument>('PokerGame', PokerGameSchema);
