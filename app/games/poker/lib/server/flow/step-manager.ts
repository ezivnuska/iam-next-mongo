// app/poker/lib/server/step-manager.ts

/**
 * Step Manager - Controls game flow advancement through stages and steps
 *
 * Responsibilities:
 * - Track current step in database
 * - Validate step completion requirements
 * - Advance to next step when requirements met
 * - Handle early completion (skip to winner)
 * - Execute step actions
 */

import { PokerGame, type PokerGameDocument } from '../../models/poker-game';
import type { Player } from '../../definitions/poker';
import {
  getStepDefinition,
  getCurrentStep,
  getNextStep,
  isLastStepInStage,
  StepType,
  RequirementType,
  type GameStep
} from './step-definitions';
import { POKER_TIMERS, POKER_GAME_CONFIG } from '../../config/poker-constants';
import { executeWithRetry } from '@/app/games/lib/utils/retry';
import { calculateFirstToActForBettingRound } from '../../utils/betting-round-helpers';

/**
 * Initialize step tracking for a new game
 */
export async function initializeStepTracking(gameId: string): Promise<void> {
  await executeWithRetry(
    async () => {
      const game = await PokerGame.findById(gameId);
      if (!game) throw new Error('Game not found');
      return game;
    },
    async (game: PokerGameDocument) => {
      // Start at Stage 0, Step 1 (Pre-Flop stage notification)
      game.currentStep = {
        stageNumber: 0,
        stepNumber: 1,
        stepId: 'stage_0_step_1',
        startedAt: new Date(),
        completedRequirements: []
      };
    }
  );
}

/**
 * Mark a requirement as complete for the current step
 */
export async function completeRequirement(
  gameId: string,
  requirementType: RequirementType
): Promise<boolean> {
  const game = await executeWithRetry(
    async () => {
      const game = await PokerGame.findById(gameId);
      if (!game || !game.currentStep) {
        throw new Error('Cannot complete requirement - no current step');
      }
      return game;
    },
    async (game: PokerGameDocument) => {
      // Add requirement to completed list if not already there
      if (!game.currentStep!.completedRequirements.includes(requirementType)) {
        game.currentStep!.completedRequirements.push(requirementType);
        game.markModified('currentStep');
      }
    }
  ).catch(error => {
    console.error('[StepManager]', error.message);
    return null;
  });

  if (!game || !game.currentStep) {
    return false;
  }

  // Check if all requirements are met
  const step = getCurrentStep(game.currentStep.stageNumber, game.currentStep.stepNumber);
  if (!step) return false;

  const allRequirementsMet = step.requirements.every(req =>
    game.currentStep!.completedRequirements.includes(req.type)
  );

  return allRequirementsMet;
}

/**
 * Complete multiple requirements in one DB write
 */
export async function completeRequirements(
  gameId: string,
  requirementTypes: RequirementType[]
): Promise<boolean> {
  const game = await executeWithRetry(
    async () => {
      const game = await PokerGame.findById(gameId);
      if (!game || !game.currentStep) throw new Error('Cannot complete requirements - no current step');
      return game;
    },
    async (game: PokerGameDocument) => {
      let modified = false;
      for (const type of requirementTypes) {
        if (!game.currentStep!.completedRequirements.includes(type)) {
          game.currentStep!.completedRequirements.push(type);
          modified = true;
        }
      }
      if (modified) game.markModified('currentStep');
    }
  ).catch(error => {
    console.error('[StepManager]', error.message);
    return null;
  });

  if (!game || !game.currentStep) return false;

  const step = getCurrentStep(game.currentStep.stageNumber, game.currentStep.stepNumber);
  if (!step) return false;

  return step.requirements.every(req =>
    game.currentStep!.completedRequirements.includes(req.type)
  );
}

/**
 * Advance to the next step in the game flow
 */
export async function advanceToNextStep(gameId: string): Promise<{
  advanced: boolean;
  nextStep?: GameStep;
  stageChanged: boolean;
}> {
  let nextStepInfo: { stage: number; step: number; stepId: string } | null = null;
  let stageChanged = false;

  const game = await executeWithRetry(
    async () => {
      const game = await PokerGame.findById(gameId);
      if (!game || !game.currentStep) {
        throw new Error('Cannot advance - no current step');
      }
      return game;
    },
    async (game: PokerGameDocument) => {
      const currentStageNumber = game.currentStep!.stageNumber;
      const currentStepNumber = game.currentStep!.stepNumber;

      // Get next step
      nextStepInfo = getNextStep(currentStageNumber, currentStepNumber);
      if (!nextStepInfo) {
        throw new Error('No next step available');
      }

      stageChanged = nextStepInfo.stage !== currentStageNumber;

      // Update game step
      game.currentStep = {
        stageNumber: nextStepInfo.stage,
        stepNumber: nextStepInfo.step,
        stepId: nextStepInfo.stepId,
        startedAt: new Date(),
        completedRequirements: []
      };

      // Update game.stage if stage changed
      if (stageChanged) {
        game.stage = nextStepInfo.stage;
      }

      game.markModified('currentStep');
    }
  ).catch(error => {
    if (error.message === 'No next step available') {
      return null; // Expected at end of final stage — not an error
    }
    if (error.message === 'Cannot advance - no current step') {
      console.error('[StepManager]', error.message);
      return null;
    }
    throw error;
  });

  if (!game || !nextStepInfo) {
    return { advanced: false, stageChanged: false };
  }

  const nextStep = getStepDefinition((nextStepInfo as { stage: number; step: number; stepId: string }).stepId);

  return {
    advanced: true,
    nextStep,
    stageChanged
  };
}

/**
 * Check if the current step's requirements are all met
 */
export async function areRequirementsMet(gameId: string): Promise<boolean> {
  const game = await PokerGame.findById(gameId);
  if (!game || !game.currentStep) return false;

  const step = getCurrentStep(game.currentStep.stageNumber, game.currentStep.stepNumber);
  if (!step) return false;

  return step.requirements.every(req =>
    game.currentStep!.completedRequirements.includes(req.type)
  );
}

/**
 * Get the current step definition
 */
export async function getCurrentStepInfo(gameId: string): Promise<GameStep | null> {
  const game = await PokerGame.findById(gameId);
  if (!game || !game.currentStep) return null;

  return getCurrentStep(game.currentStep.stageNumber, game.currentStep.stepNumber) || null;
}

/**
 * Check if only one player remains (for early completion)
 * Returns true only when all other players have FOLDED (not just all-in)
 * All-in players are still in the hand and should go to showdown
 */
export async function checkEarlyCompletion(gameId: string, existingGame?: PokerGameDocument): Promise<boolean> {
  const game = existingGame ?? await PokerGame.findById(gameId);
  if (!game) return false;

  // Never trigger early completion at Showdown (stage 4) or End (stage 5):
  // the winner has already been determined and triggering skipToWinner again
  // would create an infinite loop because folded players stay folded after endGame.
  if (game.stage >= 4) return false;

  // Count players who haven't folded (includes all-in players)
  const playersInHand = game.players.filter((p: Player) => !p.folded);

  // Early completion only if exactly one player remains (everyone else folded)
  if (playersInHand.length === 1) {
    return true;
  }

  return false;
}

/**
 * Skip to winner determination (early completion)
 * Called when all players except one have folded
 */
export async function skipToWinner(gameId: string): Promise<void> {
  await executeWithRetry(
    async () => {
      const game = await PokerGame.findById(gameId);
      if (!game) throw new Error('Game not found');
      return game;
    },
    async (game: PokerGameDocument) => {
      // Jump directly to Stage 4 (Showdown), Step 1 (Stage notification)
      game.currentStep = {
        stageNumber: 4,
        stepNumber: 1,
        stepId: 'stage_4_step_1',
        startedAt: new Date(),
        completedRequirements: []
      };

      game.stage = 4; // Showdown
      game.markModified('currentStep');
    }
  );
}

/**
 * Execute the action for a specific step type
 * Returns duration to wait before advancing (ms)
 */
export async function executeStepAction(
  gameId: string,
  stepType: StepType
): Promise<number> {

  switch (stepType) {
    case StepType.POST_SMALL_BLIND:
      return await executePostSmallBlind(gameId);

    case StepType.POST_BIG_BLIND:
      return await executePostBigBlind(gameId);

    case StepType.DEAL_HOLE_CARDS:
      return await executeDealHoleCards(gameId);

    case StepType.DEAL_FLOP:
      return await executeDealFlop(gameId);

    case StepType.DEAL_TURN:
      return await executeDealTurn(gameId);

    case StepType.DEAL_RIVER:
      return await executeDealRiver(gameId);

    case StepType.BETTING_CYCLE:
      return await executeBettingCycle(gameId);

    case StepType.DETERMINE_WINNER:
      return await executeDetermineWinner(gameId);

    case StepType.RESET_GAME:
      return await executeResetGame(gameId);

    default:
      console.warn(`[StepManager] Unknown step type: ${stepType}`);
      return 0;
  }
}

/**
 * Execute post small blind step
 */
async function executePostSmallBlind(gameId: string): Promise<number> {
  // Container object: TypeScript tracks property mutations in closures correctly
  const ctx: { blindInfo: { player: { id: string; username: string }; amount: number; position: number } | null } = { blindInfo: null };

  const game = await executeWithRetry(
    async () => {
      const g = await PokerGame.findById(gameId);
      if (!g) throw new Error('Game not found');
      return g;
    },
    async (g: PokerGameDocument) => {
      const { placeSmallBlind } = await import('../actions/blinds-manager');
      ctx.blindInfo = placeSmallBlind(g);
    }
  ).catch(() => null);

  if (!game || !ctx.blindInfo) return 0;

  const { PokerSocketEmitter } = await import('@/app/games/lib/utils/socket-helper');
  await PokerSocketEmitter.emitNotification({
    notificationType: 'blind_posted',
    category: 'blind',
    playerId: ctx.blindInfo.player.id,
    playerName: ctx.blindInfo.player.username,
    chipAmount: ctx.blindInfo.amount,
    blindType: 'small',
    pot: JSON.parse(JSON.stringify(game.pot)),
    playerBets: [...game.playerBets],
    currentPlayerIndex: -1,
  });

  await completeRequirements(gameId, [RequirementType.BLINDS_POSTED, RequirementType.NOTIFICATION_COMPLETE]);

  return 2000;
}

/**
 * Execute post big blind step
 */
async function executePostBigBlind(gameId: string): Promise<number> {
  const ctx: { blindInfo: { player: { id: string; username: string }; amount: number; position: number } | null } = { blindInfo: null };

  const game = await executeWithRetry(
    async () => {
      const g = await PokerGame.findById(gameId);
      if (!g) throw new Error('Game not found');
      return g;
    },
    async (g: PokerGameDocument) => {
      const { placeBigBlind } = await import('../actions/blinds-manager');
      ctx.blindInfo = placeBigBlind(g);
    }
  ).catch(() => null);

  if (!game || !ctx.blindInfo) return 0;

  const { PokerSocketEmitter } = await import('@/app/games/lib/utils/socket-helper');
  await PokerSocketEmitter.emitNotification({
    notificationType: 'blind_posted',
    category: 'blind',
    playerId: ctx.blindInfo.player.id,
    playerName: ctx.blindInfo.player.username,
    chipAmount: ctx.blindInfo.amount,
    blindType: 'big',
    pot: JSON.parse(JSON.stringify(game.pot)),
    playerBets: [...game.playerBets],
    currentPlayerIndex: -1,
  });

  await completeRequirements(gameId, [RequirementType.BLINDS_POSTED, RequirementType.NOTIFICATION_COMPLETE]);

  return 2000;
}

/**
 * Execute deal hole cards step
 */
async function executeDealHoleCards(gameId: string): Promise<number> {
  const game = await executeWithRetry(
    async () => {
      const g = await PokerGame.findById(gameId);
      if (!g) throw new Error('Game not found');
      return g;
    },
    async (g: PokerGameDocument) => {
      const { dealPlayerCards } = await import('./poker-dealer');
      const { randomBytes } = await import('crypto');
      const { ActionHistoryType } = await import('../../definitions/action-history');

      dealPlayerCards(g.deck, g.players, 2);
      g.markModified('deck');
      g.markModified('players');

      g.actionHistory.push({
        id: randomBytes(8).toString('hex'),
        timestamp: new Date(),
        stage: 0,
        actionType: ActionHistoryType.CARDS_DEALT,
        cardsDealt: 2,
      });
      g.markModified('actionHistory');
    }
  ).catch(() => null);

  if (!game) return 0;

  const { PokerSocketEmitter } = await import('@/app/games/lib/utils/socket-helper');
  await PokerSocketEmitter.emitCardsDealt({
    stage: game.stage,
    communalCards: game.communalCards,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    players: game.players.map((p: any) => ({ ...p.toObject(), hand: p.hand })),
    deckCount: game.deck.length,
    currentPlayerIndex: game.currentPlayerIndex,
  });

  await completeRequirements(gameId, [RequirementType.CARDS_DEALT, RequirementType.NOTIFICATION_COMPLETE]);

  return POKER_TIMERS.PLAYER_ACTION_NOTIFICATION_DURATION_MS;
}

/**
 * Execute deal flop step
 */
async function executeDealFlop(gameId: string): Promise<number> {
  const game = await executeWithRetry(
    async () => {
      const g = await PokerGame.findById(gameId);
      if (!g) throw new Error('Game not found');
      return g;
    },
    async (g: PokerGameDocument) => {
      const { dealCommunalCards } = await import('./poker-dealer');
      const { StageManager } = await import('./stage-manager');

      dealCommunalCards(g.deck, g.communalCards, 3);
      g.markModified('deck');
      g.markModified('communalCards');

      g.currentPlayerIndex = StageManager.shouldAutoAdvance(g)
        ? -1
        : calculateFirstToActForBettingRound(g);
      g.markModified('currentPlayerIndex');
    }
  ).catch(() => null);

  if (!game) return 0;

  const { PokerSocketEmitter } = await import('@/app/games/lib/utils/socket-helper');
  await PokerSocketEmitter.emitCardsDealt({
    stage: game.stage,
    communalCards: game.communalCards,
    players: game.players,
    deckCount: game.deck.length,
    currentPlayerIndex: game.currentPlayerIndex,
  });

  await completeRequirements(gameId, [RequirementType.CARDS_DEALT, RequirementType.NOTIFICATION_COMPLETE]);

  return POKER_TIMERS.PLAYER_ACTION_NOTIFICATION_DURATION_MS;
}

/**
 * Execute deal turn step
 */
async function executeDealTurn(gameId: string): Promise<number> {
  const game = await executeWithRetry(
    async () => {
      const g = await PokerGame.findById(gameId);
      if (!g) throw new Error('Game not found');
      return g;
    },
    async (g: PokerGameDocument) => {
      const { dealCommunalCards } = await import('./poker-dealer');
      const { StageManager } = await import('./stage-manager');

      dealCommunalCards(g.deck, g.communalCards, 1);
      g.markModified('deck');
      g.markModified('communalCards');

      g.currentPlayerIndex = StageManager.shouldAutoAdvance(g)
        ? -1
        : calculateFirstToActForBettingRound(g);
      g.markModified('currentPlayerIndex');
    }
  ).catch(() => null);

  if (!game) return 0;

  const { PokerSocketEmitter } = await import('@/app/games/lib/utils/socket-helper');
  await PokerSocketEmitter.emitCardsDealt({
    stage: game.stage,
    communalCards: game.communalCards,
    players: game.players,
    deckCount: game.deck.length,
    currentPlayerIndex: game.currentPlayerIndex,
  });

  await completeRequirements(gameId, [RequirementType.CARDS_DEALT, RequirementType.NOTIFICATION_COMPLETE]);

  return POKER_TIMERS.PLAYER_ACTION_NOTIFICATION_DURATION_MS;
}

/**
 * Execute deal river step
 */
async function executeDealRiver(gameId: string): Promise<number> {
  const game = await executeWithRetry(
    async () => {
      const g = await PokerGame.findById(gameId);
      if (!g) throw new Error('Game not found');
      return g;
    },
    async (g: PokerGameDocument) => {
      const { dealCommunalCards } = await import('./poker-dealer');
      const { StageManager } = await import('./stage-manager');

      dealCommunalCards(g.deck, g.communalCards, 1);
      g.markModified('deck');
      g.markModified('communalCards');

      g.currentPlayerIndex = StageManager.shouldAutoAdvance(g)
        ? -1
        : calculateFirstToActForBettingRound(g);
      g.markModified('currentPlayerIndex');
    }
  ).catch(() => null);

  if (!game) return 0;

  const { PokerSocketEmitter } = await import('@/app/games/lib/utils/socket-helper');
  await PokerSocketEmitter.emitCardsDealt({
    stage: game.stage,
    communalCards: game.communalCards,
    players: game.players,
    deckCount: game.deck.length,
    currentPlayerIndex: game.currentPlayerIndex,
  });

  await completeRequirements(gameId, [RequirementType.CARDS_DEALT, RequirementType.NOTIFICATION_COMPLETE]);

  return POKER_TIMERS.PLAYER_ACTION_NOTIFICATION_DURATION_MS;
}

/**
 * Execute betting cycle step
 * This is handled by turn manager - just sets up the cycle
 */
async function executeBettingCycle(gameId: string): Promise<number> {
  const game = await executeWithRetry(
    async () => {
      const g = await PokerGame.findById(gameId);
      if (!g) throw new Error('Game not found');
      return g;
    },
    async (g: PokerGameDocument) => {
      if (g.stage > 0) {
        const { initializeBets } = await import('@/app/games/poker/lib/utils/betting-helpers');
        g.playerBets = initializeBets(g.players.length);
        g.markModified('playerBets');
      }
      g.currentPlayerIndex = calculateFirstToActForBettingRound(g);
      g.markModified('currentPlayerIndex');
    }
  ).catch(() => null);

  if (!game) return 0;

  const { PokerSocketEmitter } = await import('@/app/games/lib/utils/socket-helper');
  await PokerSocketEmitter.emitStateUpdate(game.toObject());

  const { startActionTimer } = await import('../timers/poker-timer-controller');
  const { GameActionType } = await import('../../definitions/game-actions');

  const currentPlayer = game.players[game.currentPlayerIndex];
  if (currentPlayer) {
    await startActionTimer(
      gameId,
      POKER_TIMERS.ACTION_DURATION_SECONDS,
      GameActionType.PLAYER_BET,
      currentPlayer.id
    );

    if (currentPlayer.isAI) {
      const { executeAIActionIfReady } = await import('../ai/ai-player-manager');
      setTimeout(() => {
        executeAIActionIfReady(gameId).catch(error => {
          console.error('[StepManager] AI action failed:', error);
        });
      }, 200);
    }
  }

  return 0;
}

/**
 * Execute determine winner step
 */
async function executeDetermineWinner(gameId: string): Promise<number> {
  const game = await executeWithRetry(
    async () => {
      const g = await PokerGame.findById(gameId);
      if (!g) throw new Error('Game not found');
      return g;
    },
    async (g: PokerGameDocument) => {
      const { StageManager } = await import('./stage-manager');
      await StageManager.endGame(g);
    }
  ).catch(() => null);

  if (!game) return 0;

  await completeRequirements(gameId, [RequirementType.WINNER_DETERMINED, RequirementType.NOTIFICATION_COMPLETE]);

  return POKER_GAME_CONFIG.WINNER_NOTIFICATION_DURATION_MS;
}

/**
 * Execute reset game step — server-side fallback for game reset.
 *
 * The step orchestrator reaches here only after WINNER_NOTIFICATION_DURATION_MS
 * has elapsed, so the notification has already been displayed. Normally the
 * client sends poker:winner_notification_complete first, which resets the game
 * and clears game.winner. If that signal was never received (e.g. WebSocket
 * disconnection), this fallback performs the reset instead.
 *
 * The !game.winner guard in both paths prevents double-reset.
 */
async function executeResetGame(gameId: string): Promise<number> {
  await completeRequirement(gameId, RequirementType.GAME_RESET);

  const { PokerGame } = await import('../../models/poker-game');
  const game = await PokerGame.findById(gameId);

  // Only reset if the client hasn't already done so (winner still set)
  if (game && game.winner && game.players.length >= 2) {
    const { StageManager } = await import('./stage-manager');
    await StageManager.resetGameForNextRound(game);
  }

  return 0;
}
