import type { Player } from '@/app/games/poker/lib/definitions/poker';
import type { PokerGameDocument } from '@/app/games/poker/lib/models/poker-game';
import { ActionHistoryType } from '@/app/games/poker/lib/definitions/action-history';
import { randomBytes } from 'crypto';
import { POKER_GAME_CONFIG } from '@/app/games/poker/lib/config/poker-constants';

interface BlindConfig {
  smallBlind: number;
  bigBlind: number;
}

const DEFAULT_BLINDS: BlindConfig = {
  smallBlind: POKER_GAME_CONFIG.SMALL_BLIND,
  bigBlind: POKER_GAME_CONFIG.BIG_BLIND,
};

function getSmallBlindPosition(buttonPosition: number, playerCount: number): number {
  if (playerCount === 2) {
    return buttonPosition; // In heads-up, button is small blind
  }
  return (buttonPosition + 1) % playerCount; // Left of button
}

export function placeSmallBlind(game: PokerGameDocument): {
  player: { username: string; id: string };
  amount: number;
  position: number;
} {
  if (game.players.length < 2) {
    throw new Error('Need at least 2 players to place blinds');
  }

  // CHIP CONSERVATION CHECK
  const totalChipsBefore = game.players.reduce((sum, p) => sum + p.chipCount, 0);
  const potBefore = game.pot.reduce((sum, bet) => sum + bet.chipCount, 0);

  const { smallBlind } = DEFAULT_BLINDS;
  const smallBlindPosition = getSmallBlindPosition(game.dealerButtonPosition || 0, game.players.length);
  const smallBlindPlayer = game.players[smallBlindPosition];

  const availableChips = smallBlindPlayer.chipCount || 0;
  const blindAmount = Math.min(smallBlind, availableChips);
  const wentAllIn = availableChips > 0 && blindAmount === availableChips;

  if (availableChips === 0) {
    throw new Error(`Player ${smallBlindPlayer.username} has no chips to post small blind`);
  }

  smallBlindPlayer.chipCount -= blindAmount;

  if (wentAllIn) {
    smallBlindPlayer.isAllIn = true;
    smallBlindPlayer.allInAmount = blindAmount;
  }

  game.pot.push({
    player: smallBlindPlayer.username,
    playerId: smallBlindPlayer.id,
    chipCount: blindAmount,
  });
  game.playerBets[smallBlindPosition] = blindAmount;

  game.actionHistory.push({
    id: randomBytes(8).toString('hex'),
    timestamp: new Date(),
    stage: 0, // Preflop
    actionType: ActionHistoryType.PLAYER_BET,
    playerId: smallBlindPlayer.id,
    playerName: smallBlindPlayer.username,
    chipAmount: blindAmount,
    isBlind: true,
    blindType: 'small',
  });

  // Mark modified for Mongoose
  game.markModified('players');
  game.markModified('pot');
  game.markModified('playerBets');
  game.markModified('actionHistory');

  // CHIP CONSERVATION CHECK
  const totalChipsAfter = game.players.reduce((sum, p) => sum + p.chipCount, 0);
  const potAfter = game.pot.reduce((sum, bet) => sum + bet.chipCount, 0);
  const expectedTotal = totalChipsBefore + potBefore;
  const actualTotal = totalChipsAfter + potAfter;
  if (actualTotal !== expectedTotal) {
    const lost = expectedTotal - actualTotal;
    console.error(`[SmallBlind] ❌ CHIP MISMATCH! Expected total=${expectedTotal}, Actual total=${actualTotal}, Lost=${lost} chips`);
    throw new Error(`[SmallBlind] Chip conservation violation: lost ${lost} chips`);
  }

  return {
    player: smallBlindPlayer,
    amount: blindAmount,
    position: smallBlindPosition,
  };
}

function getBigBlindPosition(buttonPosition: number, playerCount: number): number {
  if (playerCount === 2) {
    return (buttonPosition + 1) % playerCount; // Other player in heads-up
  }
  return (buttonPosition + 2) % playerCount; // Two left of button
}

export function placeBigBlind(game: PokerGameDocument): {
  player: { username: string; id: string };
  amount: number;
  position: number;
} {
  if (game.players.length < 2) {
    throw new Error('Need at least 2 players to place blinds');
  }

  // CHIP CONSERVATION CHECK
  const totalChipsBefore = game.players.reduce((sum, p) => sum + p.chipCount, 0);
  const potBefore = game.pot.reduce((sum, bet) => sum + bet.chipCount, 0);

  const { bigBlind } = DEFAULT_BLINDS;
  const bigBlindPosition = getBigBlindPosition(game.dealerButtonPosition || 0, game.players.length);
  const bigBlindPlayer = game.players[bigBlindPosition];

  const availableChips = bigBlindPlayer.chipCount || 0;
  const blindAmount = Math.min(bigBlind, availableChips);
  const wentAllIn = availableChips > 0 && blindAmount === availableChips;

  if (availableChips === 0) {
    throw new Error(`Player ${bigBlindPlayer.username} has no chips to post big blind`);
  }

  bigBlindPlayer.chipCount -= blindAmount;

  if (wentAllIn) {
    bigBlindPlayer.isAllIn = true;
    bigBlindPlayer.allInAmount = blindAmount;
  }

  game.pot.push({
    player: bigBlindPlayer.username,
    playerId: bigBlindPlayer.id,
    chipCount: blindAmount,
  });
  game.playerBets[bigBlindPosition] = blindAmount;

  game.actionHistory.push({
    id: randomBytes(8).toString('hex'),
    timestamp: new Date(),
    stage: 0, // Preflop
    actionType: ActionHistoryType.PLAYER_BET,
    playerId: bigBlindPlayer.id,
    playerName: bigBlindPlayer.username,
    chipAmount: blindAmount,
    isBlind: true,
    blindType: 'big',
  });

  // NOTE: currentPlayerIndex will be set AFTER cards are dealt in game-lock-manager
  // This ensures the index remains undefined during blind posting and card dealing

  // Mark modified for Mongoose
  game.markModified('players');
  game.markModified('pot');
  game.markModified('playerBets');
  game.markModified('actionHistory');

  // CHIP CONSERVATION CHECK
  const totalChipsAfter = game.players.reduce((sum, p) => sum + p.chipCount, 0);
  const potAfter = game.pot.reduce((sum, bet) => sum + bet.chipCount, 0);
  const expectedTotal = totalChipsBefore + potBefore;
  const actualTotal = totalChipsAfter + potAfter;
  if (actualTotal !== expectedTotal) {
    const lost = expectedTotal - actualTotal;
    console.error(`[BigBlind] ❌ CHIP MISMATCH! Expected total=${expectedTotal}, Actual total=${actualTotal}, Lost=${lost} chips`);
    throw new Error(`[BigBlind] Chip conservation violation: lost ${lost} chips`);
  }

  return {
    player: bigBlindPlayer,
    amount: blindAmount,
    position: bigBlindPosition,
  };
}

export function getBlindConfig(): BlindConfig {
  return { ...DEFAULT_BLINDS };
}
