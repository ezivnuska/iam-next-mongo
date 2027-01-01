import {
  initializeStepTracking,
  getCurrentStepInfo,
  executeStepAction,
  advanceToNextStep,
  areRequirementsMet,
  checkEarlyCompletion,
  skipToWinner,
  completeRequirement,
  executeAllInRunout,
} from './step-manager';
import { StepType, RequirementType } from './step-definitions';
import { PokerGame } from '../../models/poker-game';

// Prevents two concurrent tryAdvanceStep calls from both advancing the same step.
// Keyed by gameId → the stepId being advanced FROM so re-entrant calls for the
// NEXT step (a different stepId) are still allowed through.
const advanceInProgress = new Map<string, string>();

export async function startStepFlow(gameId: string): Promise<void> {

  await initializeStepTracking(gameId);

  await executeCurrentStep(gameId);
}

export async function executeCurrentStep(gameId: string): Promise<void> {
  const step = await getCurrentStepInfo(gameId);
  if (!step) {
    return;
  }


  const duration = await executeStepAction(gameId, step.stepType);

  // For betting cycles, check if we should auto-advance (all players all-in or only one can act)
  if (step.stepType === StepType.BETTING_CYCLE) {
    const game = await PokerGame.findById(gameId);

    if (game) {
      const { StageManager } = await import('./stage-manager');

      if (StageManager.shouldAutoAdvance(game)) {
        if (game.communalCards.length < 5) {
          // All players are all-in with cards still to deal: fast-forward to showdown
          // in one shot rather than stepping through each deal + betting stage.
          const duration = await executeAllInRunout(gameId);
          setTimeout(() => {
            executeCurrentStep(gameId).catch(err => {
              console.error('[StepOrchestrator] executeCurrentStep error after runout:', err);
            });
          }, duration);
          return;
        }
        // All 5 community cards already dealt; advance normally to determine winner.
        await completeRequirement(gameId, RequirementType.ALL_PLAYERS_ACTED);
        await tryAdvanceStep(gameId);
        return;
      }
    }

    return;
  }

  if (duration > 0) {
    setTimeout(async () => {
      await tryAdvanceStep(gameId).catch(err => {
        console.error('[StepOrchestrator] tryAdvanceStep error after timeout:', err);
      });
    }, duration);
  } else {
    await tryAdvanceStep(gameId);
  }
}

async function tryAdvanceStep(gameId: string): Promise<void> {
  // Read the step we're advancing FROM so the guard is specific to this step.
  // Re-entrant calls for a DIFFERENT stepId (the next step) are allowed through.
  const game = await PokerGame.findById(gameId);
  if (!game?.currentStep) return;
  const fromStepId = game.currentStep.stepId;

  if (advanceInProgress.get(gameId) === fromStepId) return;
  advanceInProgress.set(gameId, fromStepId);

  try {
    const requirementsMet = await areRequirementsMet(gameId);
    if (!requirementsMet) return;

    const earlyCompletion = await checkEarlyCompletion(gameId, game);
    if (earlyCompletion) {
      await skipToWinner(gameId);
      // State mutated — if execution fails, retry after a short delay so the game
      // doesn't get stuck with an un-executed step.
      await executeCurrentStep(gameId).catch(err => {
        console.error('[StepOrchestrator] executeCurrentStep failed after skipToWinner, retrying:', err);
        setTimeout(() => executeCurrentStep(gameId).catch(e => console.error('[StepOrchestrator] retry failed:', e)), 1000);
      });
      return;
    }

    const { advanced } = await advanceToNextStep(gameId);
    if (!advanced) return;

    // Execute the next step — state already advanced, so retry on failure
    await executeCurrentStep(gameId).catch(err => {
      console.error('[StepOrchestrator] executeCurrentStep failed after advance, retrying:', err);
      setTimeout(() => executeCurrentStep(gameId).catch(e => console.error('[StepOrchestrator] retry failed:', e)), 1000);
    });
  } finally {
    if (advanceInProgress.get(gameId) === fromStepId) {
      advanceInProgress.delete(gameId);
    }
  }
}

export async function onBettingCycleComplete(gameId: string): Promise<void> {

  await completeRequirement(gameId, RequirementType.ALL_PLAYERS_ACTED);

  await tryAdvanceStep(gameId);
}

