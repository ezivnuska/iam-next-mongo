
import type { PokerGameDocument, Card, Bet, GameStageProps, WinnerInfo, SerializedActionTimer, Player } from '@/app/games/poker/lib/definitions/poker';
import type { SerializedGameActionHistory } from '@/app/games/poker/lib/definitions/action-history';

export interface SerializedGame {
  _id: string;
  code: string;
  players: Player[];
  deck: Card[];
  communalCards: Card[];
  pot: Bet[];
  stage: number;
  locked: boolean;
  lockTime?: string;
  currentPlayerIndex: number;
  dealerButtonPosition?: number;
  currentBet: number;
  playerBets: number[];
  stages: GameStageProps[];
  actionHistory: SerializedGameActionHistory[];
  winner?: WinnerInfo;
  actionTimer?: SerializedActionTimer;
  currentStepId?: string;
  createdAt: string;
  updatedAt: string;
}

type RawGame = { _id: string | { toString(): string }; toObject?: () => Record<string, unknown> };

export function serializeGame(game: RawGame): SerializedGame {
  const obj: Record<string, unknown> = typeof game.toObject === 'function'
    ? game.toObject()
    : (game as unknown as Record<string, unknown>);

  const currentStep = obj.currentStep as { stepId?: string } | undefined;

  return {
    ...obj,
    _id: (obj._id as { toString(): string }).toString(),
    lockTime: obj.lockTime ? (obj.lockTime as Date).toISOString() : undefined,
    currentStepId: currentStep?.stepId,
    createdAt: (obj.createdAt as Date)?.toISOString?.() ?? (obj.createdAt as string),
    updatedAt: (obj.updatedAt as Date)?.toISOString?.() ?? (obj.updatedAt as string),
    actionHistory: ((obj.actionHistory as Array<{ timestamp?: Date } & Record<string, unknown>>) ?? []).map((action) => ({
      ...action,
      timestamp: action.timestamp?.toISOString?.() ?? action.timestamp,
    })),
    actionTimer: obj.actionTimer
      ? {
          ...(obj.actionTimer as Record<string, unknown>),
          startTime: (obj.actionTimer as { startTime?: Date }).startTime?.toISOString?.()
            ?? (obj.actionTimer as { startTime?: string }).startTime,
        }
      : undefined,
  } as SerializedGame;
}

export function serializeGames(games: RawGame[]): SerializedGame[] {
  return games.map(serializeGame);
}

// Returns a copy of players with every hand cleared except the specified viewer's.
// Accepts both plain objects and Mongoose subdocuments (calls toObject() when available).
export function sanitizePlayers(players: Player[], viewerPlayerId?: string): Player[] {
  return players.map(raw => {
    const p: Player = typeof (raw as unknown as { toObject?: () => Player }).toObject === 'function'
      ? (raw as unknown as { toObject(): Player }).toObject()
      : raw;
    return {
      ...p,
      hand: p.id === viewerPlayerId ? p.hand : [],
    };
  });
}

// Safe for broadcast to all connected clients — no deck, no hole cards.
export function sanitizeGameForBroadcast(game: SerializedGame): SerializedGame {
  return { ...game, deck: [], players: sanitizePlayers(game.players) };
}

// Safe for winner reveal broadcast — exposes non-folded hands to all clients.
export function sanitizeGameForReveal(game: SerializedGame): SerializedGame {
  return {
    ...game,
    deck: [],
    players: game.players.map(p => ({ ...p, hand: p.folded ? [] : p.hand })),
  };
}

// Safe for unicast to a specific player — includes only their own hole cards.
export function sanitizeGameForPlayer(game: SerializedGame, playerId: string): SerializedGame {
  return { ...game, deck: [], players: sanitizePlayers(game.players, playerId) };
}
