import { randomBytes } from 'crypto';
import { ActionHistoryType } from '@/app/games/poker/lib/definitions/action-history';
import type { PokerGameDocument } from '@/app/games/poker/lib/models/poker-game';

export function addActionToHistory(
  game: PokerGameDocument,
  actionType: ActionHistoryType,
  additionalData: Record<string, unknown> = {}
): void {
  game.actionHistory.push({
    id: randomBytes(8).toString('hex'),
    timestamp: new Date(),
    stage: game.stage,
    actionType,
    ...additionalData
  });
  game.markModified('actionHistory');
}

export function logBetAction(
  game: PokerGameDocument,
  playerId: string,
  playerName: string,
  chipAmount: number
): void {
  addActionToHistory(game, ActionHistoryType.PLAYER_BET, {
    playerId,
    playerName,
    chipAmount,
    isBlind: false, // Explicitly mark as NOT a blind action
  });
}

export function logFoldAction(
  game: PokerGameDocument,
  playerId: string,
  playerName: string
): void {
  addActionToHistory(game, ActionHistoryType.PLAYER_FOLD, {
    playerId,
    playerName,
  });
}

export function logPlayerJoinAction(
  game: PokerGameDocument,
  playerId: string,
  playerName: string
): void {
  addActionToHistory(game, ActionHistoryType.PLAYER_JOINED, {
    playerId,
    playerName,
  });
}

export function logPlayerLeftAction(
  game: PokerGameDocument,
  playerId: string,
  playerName: string
): void {
  addActionToHistory(game, ActionHistoryType.PLAYER_LEFT, {
    playerId,
    playerName,
  });
}

export function logGameStartedAction(game: PokerGameDocument): void {
  addActionToHistory(game, ActionHistoryType.GAME_STARTED);
}

