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

/** Mutates the in-memory doc inside an executeWithRetry callback — no extra DB round-trip. */
function completeRequirementsInline(game: PokerGameDocument, types: RequirementType[]): void {
  if (!game.currentStep) return;
  let modified = false;
  for (const type of types) {
    if (!game.currentStep.completedRequirements.includes(type)) {
      game.currentStep.completedRequirements.push(type);
      modified = true;
    }
  }
  if (modified) game.markModified('currentStep');
}

export async function initializeStepTracking(gameId: string): Promise<void> {
  await executeWithRetry(
    async () => {
      const game = await PokerGame.findById(gameId);
      if (!game) throw new Error('Game not found');
      return game;
    },
    async (game: PokerGameDocument) => {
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

  const step = getCurrentStep(game.currentStep.stageNumber, game.currentStep.stepNumber);
  if (!step) return false;

  const allRequirementsMet = step.requirements.every(req =>
    game.currentStep!.completedRequirements.includes(req.type)
  );

  return allRequirementsMet;
}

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

      nextStepInfo = getNextStep(currentStageNumber, currentStepNumber);
      if (!nextStepInfo) {
        throw new Error('No next step available');
      }

      stageChanged = nextStepInfo.stage !== currentStageNumber;

      game.currentStep = {
        stageNumber: nextStepInfo.stage,
        stepNumber: nextStepInfo.step,
        stepId: nextStepInfo.stepId,
        startedAt: new Date(),
        completedRequirements: []
      };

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

export async function areRequirementsMet(gameId: string): Promise<boolean> {
  const game = await PokerGame.findById(gameId);
  if (!game || !game.currentStep) return false;

  const step = getCurrentStep(game.currentStep.stageNumber, game.currentStep.stepNumber);
  if (!step) return false;

  return step.requirements.every(req =>
    game.currentStep!.completedRequirements.includes(req.type)
  );
}

export async function getCurrentStepInfo(gameId: string): Promise<GameStep | null> {
  const game = await PokerGame.findById(gameId);
  if (!game || !game.currentStep) return null;

  return getCurrentStep(game.currentStep.stageNumber, game.currentStep.stepNumber) || null;
}

export async function checkEarlyCompletion(gameId: string, existingGame?: PokerGameDocument): Promise<boolean> {
  const game = existingGame ?? await PokerGame.findById(gameId);
  if (!game) return false;

  // Never trigger early completion at Showdown (stage 4) or End (stage 5):
  // the winner has already been determined and triggering skipToWinner again
  // would create an infinite loop because folded players stay folded after endGame.
  if (game.stage >= 4) return false;

  const playersInHand = game.players.filter((p: Player) => !p.folded);

  if (playersInHand.length === 1) {
    return true;
  }

  return false;
}

export async function skipToWinner(gameId: string): Promise<void> {
  await executeWithRetry(
    async () => {
      const game = await PokerGame.findById(gameId);
      if (!game) throw new Error('Game not found');
      return game;
    },
    async (game: PokerGameDocument) => {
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

export function setStageEnd(game: PokerGameDocument): void {
  game.stage = 5; // End
  game.markModified('stage');
  game.currentStep = {
    stageNumber: 5,
    stepNumber: 1,
    stepId: 'stage_5_step_1',
    startedAt: new Date(),
    completedRequirements: [],
  };
  game.markModified('currentStep');
}

export async function executeAllInRunout(gameId: string): Promise<number> {
  const game = await executeWithRetry(
    async () => {
      const g = await PokerGame.findById(gameId);
      if (!g) throw new Error('Game not found');
      return g;
    },
    async (g: PokerGameDocument) => {
      const { dealCommunalCards } = await import('./poker-dealer');
      const cardsNeeded = 5 - g.communalCards.length;
      if (cardsNeeded > 0) {
        dealCommunalCards(g.deck, g.communalCards, cardsNeeded);
        g.markModified('deck');
        g.markModified('communalCards');
      }
      g.stage = 4;
      g.currentPlayerIndex = -1;
      g.currentStep = {
        stageNumber: 4,
        stepNumber: 1,
        stepId: 'stage_4_step_1',
        startedAt: new Date(),
        completedRequirements: []
      };
      g.markModified('stage');
      g.markModified('currentPlayerIndex');
      g.markModified('currentStep');
    }
  ).catch(() => null);

  if (!game) return 0;

  const { PokerSocketEmitter } = await import('@/app/games/lib/utils/socket-helper');
  await PokerSocketEmitter.emitNotification({
    notificationType: 'all_in_runout',
    category: 'info',
  });
  await PokerSocketEmitter.emitCardsDealt({
    stage: game.stage,
    communalCards: game.communalCards,
    players: game.players,
    deckCount: game.deck.length,
    currentPlayerIndex: game.currentPlayerIndex,
  });

  return POKER_TIMERS.RUNOUT_DISPLAY_MS;
}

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
      // Unhandled step type — release the lock so the game doesn't deadlock.
      // This should never happen in production; it indicates a new StepType was added
      // to the enum without a corresponding case here.
      console.error(`[StepManager] Unhandled step type: ${stepType} — releasing lock`);
      await PokerGame.findByIdAndUpdate(gameId, { locked: false, processing: false });
      return 0;
  }
}

async function executePostSmallBlind(gameId: string): Promise<number> {
  const ctx: {
    sb: { player: { id: string; username: string }; amount: number } | null;
    bb: { player: { id: string; username: string }; amount: number } | null;
  } = { sb: null, bb: null };

  const game = await executeWithRetry(
    async () => {
      const g = await PokerGame.findById(gameId);
      if (!g) throw new Error('Game not found');
      return g;
    },
    async (g: PokerGameDocument) => {
      // Initialize step tracking inline — saves the separate initializeStepTracking round-trip.
      if (!g.currentStep) {
        g.currentStep = {
          stageNumber: 0,
          stepNumber: 1,
          stepId: 'stage_0_step_1',
          startedAt: new Date(),
          completedRequirements: []
        };
        g.markModified('currentStep');
      }
      const { placeSmallBlind, placeBigBlind } = await import('../actions/blinds-manager');
      ctx.sb = placeSmallBlind(g);
      ctx.bb = placeBigBlind(g);
      completeRequirementsInline(g, [RequirementType.BLINDS_POSTED, RequirementType.NOTIFICATION_COMPLETE]);
    }
  ).catch(() => null);

  if (!game || !ctx.sb || !ctx.bb) {
    // Blind posting failed — release the lock so the game isn't permanently stuck.
    await PokerGame.findByIdAndUpdate(gameId, { locked: false, processing: false });
    return 0;
  }

  const { PokerSocketEmitter } = await import('@/app/games/lib/utils/socket-helper');
  await PokerSocketEmitter.emitNotification({
    notificationType: 'blinds_posted',
    category: 'blind',
    playerId: ctx.sb.player.id,
    playerName: ctx.sb.player.username,
    chipAmount: ctx.sb.amount,
    bigBlindPlayerName: ctx.bb.player.username,
    bigBlindAmount: ctx.bb.amount,
    pot: game.pot,
    playerBets: [...game.playerBets],
    currentPlayerIndex: -1,
  });

  return 2000;
}

async function executePostBigBlind(_gameId: string): Promise<number> {
  // Requirements were already committed in executePostSmallBlind's modifyFn.
  // advanceFromDealStep (duration=0 fast path) skips areRequirementsMet, so no DB op needed.
  return 0;
}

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

      completeRequirementsInline(g, [RequirementType.CARDS_DEALT, RequirementType.NOTIFICATION_COMPLETE]);
    }
  ).catch(() => null);

  if (!game) return 0;

  const { PokerSocketEmitter } = await import('@/app/games/lib/utils/socket-helper');
  await PokerSocketEmitter.emitCardsDealt({
    stage: game.stage,
    communalCards: game.communalCards,
    players: (game.players as Array<Player & { toObject(): Player }>).map(p => ({ ...p.toObject(), hand: p.hand })),
    deckCount: game.deck.length,
    currentPlayerIndex: game.currentPlayerIndex,
  });

  return POKER_TIMERS.PLAYER_ACTION_NOTIFICATION_DURATION_MS;
}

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

      const { initializeBets } = await import('@/app/games/poker/lib/utils/betting-helpers');
      dealCommunalCards(g.deck, g.communalCards, 3);
      g.markModified('deck');
      g.markModified('communalCards');
      g.playerBets = initializeBets(g.players.length);
      g.markModified('playerBets');

      g.currentPlayerIndex = StageManager.shouldAutoAdvance(g)
        ? -1
        : calculateFirstToActForBettingRound(g);
      g.markModified('currentPlayerIndex');

      completeRequirementsInline(g, [RequirementType.CARDS_DEALT, RequirementType.NOTIFICATION_COMPLETE]);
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
    pot: game.pot,
    playerBets: [...game.playerBets],
  });

  return 0;
}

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

      const { initializeBets } = await import('@/app/games/poker/lib/utils/betting-helpers');
      dealCommunalCards(g.deck, g.communalCards, 1);
      g.markModified('deck');
      g.markModified('communalCards');
      g.playerBets = initializeBets(g.players.length);
      g.markModified('playerBets');

      g.currentPlayerIndex = StageManager.shouldAutoAdvance(g)
        ? -1
        : calculateFirstToActForBettingRound(g);
      g.markModified('currentPlayerIndex');

      completeRequirementsInline(g, [RequirementType.CARDS_DEALT, RequirementType.NOTIFICATION_COMPLETE]);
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
    pot: game.pot,
    playerBets: [...game.playerBets],
  });

  return 0;
}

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

      const { initializeBets } = await import('@/app/games/poker/lib/utils/betting-helpers');
      dealCommunalCards(g.deck, g.communalCards, 1);
      g.markModified('deck');
      g.markModified('communalCards');
      g.playerBets = initializeBets(g.players.length);
      g.markModified('playerBets');

      g.currentPlayerIndex = StageManager.shouldAutoAdvance(g)
        ? -1
        : calculateFirstToActForBettingRound(g);
      g.markModified('currentPlayerIndex');

      completeRequirementsInline(g, [RequirementType.CARDS_DEALT, RequirementType.NOTIFICATION_COMPLETE]);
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
    pot: game.pot,
    playerBets: [...game.playerBets],
  });

  return 0;
}

async function executeBettingCycle(gameId: string): Promise<number> {
  // Stages 1–3: playerBets + currentPlayerIndex already committed by the preceding
  // deal step mutation — a plain read is sufficient, no write needed.
  // Stage 0 (pre-flop): currentPlayerIndex has not been set yet — must persist it.
  const initialGame = await PokerGame.findById(gameId);
  if (!initialGame) return 0;

  let game: PokerGameDocument;

  if (initialGame.stage === 0) {
    const updated = await executeWithRetry(
      () => PokerGame.findById(gameId),
      async (g: PokerGameDocument) => {
        const { StageManager } = await import('./stage-manager');
        g.currentPlayerIndex = StageManager.shouldAutoAdvance(g)
          ? -1
          : calculateFirstToActForBettingRound(g);
        g.markModified('currentPlayerIndex');
      }
    ).catch(() => null);
    if (!updated) return 0;
    game = updated;
  } else {
    game = initialGame;
  }

  const { PokerSocketEmitter } = await import('@/app/games/lib/utils/socket-helper');
  // Stages 1-3: playerBets reset + currentPlayerIndex were already sent inside emitCardsDealt
  // from the preceding deal step — no full state update needed here.
  // Stage 0 (pre-flop): no preceding deal-step emit covers the betting state, so sync now.
  // All-in runout: executeAllInRunout emits POKER_CARDS_DEALT with authoritative state shortly.
  const isRunout = game.currentPlayerIndex === -1 && game.communalCards.length < 5;
  if (!isRunout && game.stage === 0) {
    await PokerSocketEmitter.emitStateUpdate(game.toObject());
  }

  const { startActionTimer } = await import('../timers/poker-timer-controller');
  const { GameActionType } = await import('../../definitions/game-actions');

  const currentPlayer = game.players[game.currentPlayerIndex];
  if (currentPlayer) {
    await startActionTimer(
      gameId,
      POKER_TIMERS.ACTION_DURATION_SECONDS,
      GameActionType.PLAYER_BET,
      currentPlayer.id,
      game
    );

    // Mirror turn-handler.ts away-player handling for the first player of each
    // betting round. startActionTimer defaults away players to 'fold', but they
    // should check for free when there's no bet to call (Flop/Turn/River openers).
    if (!currentPlayer.isAI && currentPlayer.isAway) {
      const { getMaxBet } = await import('@/app/games/poker/lib/utils/betting-helpers');
      const { setTurnTimerAction } = await import('../actions/poker-game-controller');
      const playerBet = game.playerBets[game.currentPlayerIndex] || 0;
      const currentBet = getMaxBet(game.playerBets) - playerBet;
      const action = currentBet === 0 ? 'check' : 'fold';
      await setTurnTimerAction(gameId, currentPlayer.id, action);
      const { PokerSocketEmitter } = await import('@/app/games/lib/utils/socket-helper');
      await PokerSocketEmitter.emitNotification({
        notificationType: 'player_away',
        category: 'info',
        playerId: currentPlayer.id,
        playerName: currentPlayer.username,
      });
    }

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

async function executeDetermineWinner(gameId: string): Promise<number> {
  // Requirements are completed inline inside endGame's modifyFn — no separate write needed.
  const { StageManager } = await import('./stage-manager');
  await StageManager.endGame(gameId);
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
  // Fold completeRequirement + findById into one executeWithRetry — saves a second read.
  const game = await executeWithRetry(
    () => PokerGame.findById(gameId),
    (g: PokerGameDocument) => { completeRequirementsInline(g, [RequirementType.GAME_RESET]); }
  ).catch(() => null);

  // Only reset if the game is still locked (winner set, hand in progress).
  // If locked=false the round was already reset by the client signal or a prior
  // step-5 execution — running again would cause a duplicate countdown.
  if (game && game.winner && game.locked) {
    // Single-human games normally wait for the Play Again button. Exception: if the
    // human is away they can't press it, so proceed with reset (resetGameForNextRound
    // will filter them out and skip the new-round countdown).
    const humans = (game.players as Player[]).filter((p) => !p.isAI);
    if (humans.length === 1 && !humans[0].isAway) return 0;

    const { StageManager } = await import('./stage-manager');
    await StageManager.resetGameForNextRound(game);
  }

  return 0;
}
