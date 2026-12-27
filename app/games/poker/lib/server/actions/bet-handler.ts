// app/games/poker/lib/server/actions/bet-handler.ts
// Complete bet action flow

import type { Player } from '@/app/games/poker/lib/definitions/poker';
import type { PokerGameDocument } from '@/app/games/poker/lib/models/poker-game';
import { ActionHistoryType } from '@/app/games/poker/lib/definitions/action-history';
import { POKER_TIMERS, POKER_RETRY_CONFIG } from '@/app/games/poker/lib/config/poker-constants';
import { PokerSocketEmitter } from '@/app/games/lib/utils/socket-helper';
import { withRetry } from '@/app/games/lib/utils/retry';
import { validatePlayerExists } from '@/app/games/poker/lib/utils/player-helpers';
import { getPlayerChipCount } from '@/app/games/poker/lib/utils/side-pot-calculator';
import { ensurePlayerBetsInitialized, processBetTransaction, updateGameAfterBet } from './bet-processor';
import { logBetAction } from '@/app/games/poker/lib/utils/action-history-helpers';
import { acquireGameLock, releaseGameLock } from '../locking/game-lock-utils';
import { TurnManager } from '../turn/turn-manager';
import { finalizeActionAndContinue } from './action-helpers';

/**
 * Validates that a bet request is valid
 * @returns Object with validation status and context data
 */
async function validateBetRequest(
  game: PokerGameDocument,
  playerId: string,
  chipCount: number
): Promise<{
  playerIndex: number;
  player: Player;
  betToCall: number;
  currentPlayerBetAmount: number;
  betAlreadyProcessed: boolean;
}> {
  // Reject non-finite or negative bet amounts before any other logic
  if (!Number.isFinite(chipCount) || chipCount < 0) {
    throw new Error('Invalid bet amount');
  }

  // Validate player exists and get index
  const playerIndex = validatePlayerExists(game.players, playerId);
  const player = game.players[playerIndex];

  // Prevent betting during Showdown or END stages
  if (game.stage >= 4) {
    throw new Error('Cannot bet - game has ended');
  }

  // Validate it's this player's turn
  if (game.currentPlayerIndex !== playerIndex) {
    throw new Error('Not your turn');
  }

  // Validate player is not folded or all-in
  if (player.folded) {
    throw new Error('Cannot bet - you have folded');
  }
  if (player.isAllIn) {
    throw new Error('Cannot bet - you are all-in');
  }

  // Calculate current bet to call
  const { calculateCurrentBet } = await import('@/app/games/poker/lib/utils/betting-helpers');
  const betToCall = calculateCurrentBet(game.playerBets, playerIndex, game.players);

  // Validate bet amount
  const playerChipCount = getPlayerChipCount(player);

  // If checking (chipCount = 0), validate there's no bet to call
  if (chipCount === 0 && betToCall > 0) {
    throw new Error(`Cannot check - must call ${betToCall} chips or fold`);
  }

  // Cannot bet more chips than the player has
  if (chipCount > playerChipCount) {
    throw new Error(`Cannot bet ${chipCount} chips - player only has ${playerChipCount}`);
  }

  // Partial call: chipCount is less than betToCall but also less than the player's
  // full stack — meaning they're not going all-in and not covering the call.
  // (chipCount == playerChipCount < betToCall is a valid all-in undercall.)
  if (chipCount > 0 && chipCount < betToCall && chipCount < playerChipCount) {
    throw new Error(`Must call at least ${betToCall} chips or go all-in`);
  }

  // Check if this bet was already processed
  const currentPlayerBetAmount = game.playerBets[playerIndex] || 0;
  const expectedNewBetAmount = currentPlayerBetAmount + chipCount;

  let betAlreadyProcessed = false;
  if (chipCount > 0) {
    betAlreadyProcessed = currentPlayerBetAmount >= expectedNewBetAmount;
  } else {
    // For checks, only process if it's still this player's turn
    betAlreadyProcessed = game.currentPlayerIndex !== playerIndex;
  }

  return {
    playerIndex,
    player,
    betToCall,
    currentPlayerBetAmount,
    betAlreadyProcessed,
  };
}

/**
 * Process the actual bet amount and update game state
 */
function processBetAmountAndUpdateState(
  game: PokerGameDocument,
  playerIndex: number,
  player: Player,
  chipCount: number
): { wentAllIn: boolean; actualChipCount: number } {
  // Ensure player bets are initialized
  ensurePlayerBetsInitialized(game);

  // Process the bet transaction (handles all-in automatically)
  const { player: updatedPlayer, chipsToAdd, actualChipCount, wentAllIn } = processBetTransaction(player, chipCount);

  // Update game state with actual chip count
  updateGameAfterBet(game, playerIndex, chipCount, updatedPlayer, chipsToAdd, actualChipCount);

  return { wentAllIn, actualChipCount };
}

/**
 * Emit bet notification to all players
 * @returns true if notification was emitted, false if duplicate was detected
 */
async function emitBetNotification(
  game: PokerGameDocument,
  playerId: string,
  player: Player,
  chipCount: number,
  currentPlayerBetAmount: number,
  playerIndex: number,
  timerTriggered: boolean,
  betAlreadyProcessed: boolean
): Promise<boolean> {
  // The dedup check is only meaningful on retries where the bet was already applied
  // to the DB. For fresh bets the game lock already serializes all callers, so a
  // concurrent duplicate is impossible and the check would race against itself.
  if (betAlreadyProcessed) {
    const now = new Date();
    const oneSecondAgo = new Date(now.getTime() - POKER_TIMERS.ACTION_HISTORY_DEDUP_WINDOW_MS);

    const recentBetActions = game.actionHistory.filter(action =>
      action.actionType === ActionHistoryType.PLAYER_BET &&
      action.playerId === playerId &&
      action.stage === game.stage &&
      action.chipAmount === chipCount &&
      action.isBlind === false &&
      action.timestamp && new Date(action.timestamp) > oneSecondAgo
    );

    if (recentBetActions.length > 0) {
      console.warn(`[PlaceBet] SKIPPING notification - duplicate detected within last second`);
      return false;
    }
  }

  // Log action
  logBetAction(game, playerId, player.username, chipCount);

  // Calculate bet to call (BEFORE this action)
  const { calculateCurrentBet } = await import('@/app/games/poker/lib/utils/betting-helpers');
  const betToCall = calculateCurrentBet(
    game.playerBets.map((bet: number, idx: number) => idx === playerIndex ? currentPlayerBetAmount : bet),
    playerIndex,
    game.players
  );

  // Determine notification type
  const playerWentAllIn = game.players[playerIndex].chipCount === 0 && chipCount > 0;

  let notificationType: 'player_check' | 'player_call' | 'player_raise' | 'player_bet' | 'player_all_in';
  if (playerWentAllIn) {
    notificationType = 'player_all_in';
  } else if (chipCount === 0) {
    notificationType = 'player_check';
  } else if (betToCall > 0 && chipCount === betToCall) {
    notificationType = 'player_call';
  } else if (betToCall > 0 && chipCount > betToCall) {
    notificationType = 'player_raise';
  } else {
    notificationType = 'player_bet';
  }

  // Emit notification
  await PokerSocketEmitter.emitNotification({
    notificationType,
    category: 'action',
    playerId,
    playerName: player.username,
    chipAmount: chipCount,
    isAI: player.isAI || false,
    timerTriggered,
    pot: game.pot,
    playerBets: [...game.playerBets],
    currentPlayerIndex: game.currentPlayerIndex,
  });

  return true;
}

/**
 * Place a bet action
 */
export async function placeBet(gameId: string, playerId: string, chipCount = 1, timerTriggered = false) {
  // Retry with fresh state fetch on each attempt to avoid double-betting
  return withRetry(async () => {
    // ATOMIC LOCK ACQUISITION
    const game = await acquireGameLock(gameId);

    try {
      // VALIDATION GATE: Use TurnManager to validate player can act
      const turnValidation = TurnManager.validatePlayerCanAct(game, playerId);
      if (!turnValidation.valid) {
        throw new Error(`Turn validation failed: ${turnValidation.errors?.join(', ')}`);
      }

      // STEP 1: Validate the bet request
      const validation = await validateBetRequest(game, playerId, chipCount);
      const { playerIndex, player, currentPlayerBetAmount, betAlreadyProcessed } = validation;

      // STEP 2: Process bet if not already processed
      if (!betAlreadyProcessed) {
        processBetAmountAndUpdateState(game, playerIndex, player, chipCount);
      }

      // STEP 3: Emit bet notification (with deduplication on retries)
      await emitBetNotification(
        game,
        playerId,
        player,
        chipCount,
        currentPlayerBetAmount,
        playerIndex,
        timerTriggered,
        betAlreadyProcessed
      );

      // STEP 4: Finalize action (clear timer, save, schedule turn advancement)
      await finalizeActionAndContinue(game, gameId, playerId, 'bet');

      // Return result in expected format
      return {
        game: game.toObject(),
        events: {
          betPlaced: {
            playerIndex,
            chipCount,
            pot: game.pot,
            playerBets: game.playerBets,
            currentPlayerIndex: game.currentPlayerIndex,
            actionHistory: game.actionHistory,
            players: game.players,
          }
        }
      };

    } catch (error) {
      // Release lock on error
      await releaseGameLock(gameId);
      throw error;
    }
  }, POKER_RETRY_CONFIG);
}
