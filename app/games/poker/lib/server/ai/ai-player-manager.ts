import { PokerGame } from '@/app/games/poker/lib/models/poker-game';
import { PokerBalance } from '@/app/games/poker/lib/models/poker-balance';
import { makeAIDecision, AggressionLevel } from './ai-decision-engine';
import { getPotTotal } from '@/app/games/poker/lib/utils/poker';
import { getMaxBet } from '@/app/games/poker/lib/utils/betting-helpers';
import { POKER_GAME_CONFIG, POKER_TIMERS } from '@/app/games/poker/lib/config/poker-constants';
import type { Player } from '@/app/games/poker/lib/definitions/poker';

export const AI_PLAYER_CONFIG = {
  ID_PREFIX: 'ai-player-',
  DEFAULT_NAME: 'Computer',
  DEFAULT_AGGRESSION: AggressionLevel.BALANCED,
};

export async function createAIPlayer(name?: string, aggression?: AggressionLevel): Promise<Player> {
  const aiId = `${AI_PLAYER_CONFIG.ID_PREFIX}${Date.now()}`;
  const aiName = name || AI_PLAYER_CONFIG.DEFAULT_NAME;

  await PokerBalance.findOneAndUpdate(
    { userId: aiId },
    { chipCount: POKER_GAME_CONFIG.DEFAULT_STARTING_CHIPS },
    { upsert: true }
  );


  return {
    id: aiId,
    username: aiName,
    hand: [],
    chipCount: POKER_GAME_CONFIG.DEFAULT_STARTING_CHIPS,
    isAI: true,
    folded: false,
    isAllIn: false,
  };
}

export async function addAIPlayerToGame(gameId: string, name?: string): Promise<void> {
  const game = await PokerGame.findById(gameId);
  if (!game) {
    throw new Error('Game not found');
  }

  if (game.locked) {
    throw new Error('Cannot add AI to locked game');
  }

  const hasAI = game.players.some((p: Player) => p.isAI);
  if (hasAI) {
    return;
  }

  const aiPlayer = await createAIPlayer(name);
  game.players.push(aiPlayer);
  game.markModified('players');
  await game.save();

}

export async function executeAIActionIfReady(gameId: string): Promise<void> {
  const game = await PokerGame.findById(gameId);
  if (!game) return;

  const currentPlayer = game.players[game.currentPlayerIndex];
  if (!currentPlayer || !currentPlayer.isAI) return;

  if (!game.locked || game.processing) return;

  if (currentPlayer.folded || currentPlayer.isAllIn) return;


  // Execute AI action immediately (timer was already started by caller)
  await executeAIAction(gameId);
}

async function executeAIAction(gameId: string): Promise<void> {
  try {
    const game = await PokerGame.findById(gameId);
    if (!game) return;

    const preDelayPlayer = game.players[game.currentPlayerIndex];
    if (!preDelayPlayer || !preDelayPlayer.isAI) return;
    if (preDelayPlayer.folded || preDelayPlayer.isAllIn) return;

    const { PokerSocketEmitter } = await import('@/app/games/lib/utils/socket-helper');
    await PokerSocketEmitter.emitNotification({
      notificationType: 'player_thinking',
      category: 'action',
      playerId: preDelayPlayer.id,
      playerName: preDelayPlayer.username,
      isAI: true,
    });

    await new Promise(resolve => setTimeout(resolve, POKER_TIMERS.PLAYER_ACTION_NOTIFICATION_DURATION_MS));

    // Re-fetch game to ensure we have latest state after delay
    const freshGame = await PokerGame.findById(gameId);
    if (!freshGame || !freshGame.locked) return;
    if (freshGame.stage >= 4) return; // game ended during thinking delay

    // Use fresh player state so the decision reflects the current stage,
    // community cards, and chip counts — not the pre-delay snapshot.
    const currentPlayer = freshGame.players[freshGame.currentPlayerIndex];
    if (!currentPlayer || !currentPlayer.isAI) return;
    if (currentPlayer.id !== preDelayPlayer.id) return; // AI changed
    if (currentPlayer.folded || currentPlayer.isAllIn) return;

    const potSize = getPotTotal(freshGame.pot);
    const playerBet = freshGame.playerBets[freshGame.currentPlayerIndex] || 0;
    const currentBet = getMaxBet(freshGame.playerBets) - playerBet;

    const decision = makeAIDecision(
      currentPlayer,
      freshGame.communalCards,
      currentBet,
      potSize,
      playerBet,
      freshGame.stage,
      AI_PLAYER_CONFIG.DEFAULT_AGGRESSION
    );

    const { placeBet: placeBetController, fold: foldController } = await import('../actions/poker-game-controller');

    switch (decision.action) {
      case 'fold':
        await foldController(gameId, currentPlayer.id);
        break;

      case 'check':
        await placeBetController(gameId, currentPlayer.id, 0);
        break;

      case 'call':
        await placeBetController(gameId, currentPlayer.id, currentBet);
        break;

      case 'bet':
      case 'raise':
        await placeBetController(gameId, currentPlayer.id, decision.amount);
        break;

      case 'all-in':
        await placeBetController(gameId, currentPlayer.id, currentPlayer.chipCount);
        break;
    }

    // Socket events and notifications are emitted by the controllers
  } catch (error) {
    console.error('[AI Manager] Error executing AI action:', error);
  }
}

export async function ensureAIPlayerInGame(gameId: string): Promise<void> {
  const game = await PokerGame.findById(gameId);
  if (!game) return;

  if (game.players.length >= 2 || game.locked) return;

  const hasAI = game.players.some((p: Player) => p.isAI);
  if (!hasAI) {
    await addAIPlayerToGame(gameId);
  }
}

function countHumanPlayers(players: Player[]): number {
  return players.filter(p => !p.isAI).length;
}

export async function autoManageAIPlayer(gameId: string): Promise<void> {
  const game = await PokerGame.findById(gameId);
  if (!game) return;

  if (game.locked) {
    return;
  }

  const humanCount = countHumanPlayers(game.players);
  const hasAI = game.players.some((p: Player) => p.isAI);


  if (humanCount >= 2 && hasAI) {
    await removeAIPlayerFromGame(gameId);
  } else if (humanCount === 1 && !hasAI) {
    await addAIPlayerToGame(gameId);
  }
}

export async function removeAIPlayerFromGame(gameId: string): Promise<void> {
  const game = await PokerGame.findById(gameId);
  if (!game) return;

  if (game.locked) {
    return;
  }

  const aiIndex = game.players.findIndex((p: Player) => p.isAI);
  if (aiIndex === -1) return;

  const aiPlayer = game.players[aiIndex];
  game.players.splice(aiIndex, 1);
  game.markModified('players');
  await game.save();

}
