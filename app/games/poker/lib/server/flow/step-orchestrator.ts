import {
  getCurrentStepInfo,
  executeStepAction,
  advanceToNextStep,
  areRequirementsMet,
  checkEarlyCompletion,
  skipToWinner,
  completeRequirement,
  executeAllInRunout,
} from './step-manager';
import { StepType, RequirementType, type GameStep, getStepDefinition } from './step-definitions';
import { PokerGame } from '../../models/poker-game';

// Prevents two concurrent tryAdvanceStep calls from both advancing the same step.
// Keyed by gameId → the stepId being advanced FROM so re-entrant calls for the
// NEXT step (a different stepId) are still allowed through.
const advanceInProgress = new Map<string, string>();

export async function startStepFlow(gameId: string): Promise<void> {
  // Pass the known first step directly — executePostSmallBlind initialises currentStep
  // inline, so initializeStepTracking's separate read+write is no longer needed.
  const firstStep = getStepDefinition('stage_0_step_1');
  await executeCurrentStep(gameId, firstStep);
}

export async function executeCurrentStep(gameId: string, knownStep?: GameStep): Promise<void> {
  const step = knownStep ?? await getCurrentStepInfo(gameId);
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
          const runoutDuration = await executeAllInRunout(gameId);
          setTimeout(() => {
            executeCurrentStep(gameId).catch(err => {
              console.error('[StepOrchestrator] executeCurrentStep error after runout:', err);
            });
          }, runoutDuration);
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
    // Capture fromStepId now so the setTimeout closure doesn't need a DB read.
    const fromStepId = step.stepId;
    setTimeout(async () => {
      await tryAdvanceStep(gameId, fromStepId).catch(err => {
        console.error('[StepOrchestrator] tryAdvanceStep error after timeout:', err);
      });
    }, duration);
  } else {
    // Fast path for deal steps: requirements were completed inline inside executeStepAction,
    // and deal steps have no player actions so early-completion is never triggered.
    // Skip areRequirementsMet + checkEarlyCompletion reads — advance directly.
    await advanceFromDealStep(gameId, step.stepId);
  }
}

// Fast-path advance for non-betting steps where requirements are already complete
// (inlined into the step mutation) and early-completion is not possible.
// Saves three DB reads vs tryAdvanceStep: fromStepId, areRequirementsMet, checkEarlyCompletion.
async function advanceFromDealStep(gameId: string, fromStepId: string): Promise<void> {
  if (advanceInProgress.get(gameId) === fromStepId) return;
  advanceInProgress.set(gameId, fromStepId);

  try {
    const { advanced, nextStep } = await advanceToNextStep(gameId);
    if (!advanced) return;

    await executeCurrentStep(gameId, nextStep).catch(err => {
      console.error('[StepOrchestrator] executeCurrentStep failed after deal step advance, retrying:', err);
      setTimeout(() => executeCurrentStep(gameId).catch(e => console.error('[StepOrchestrator] retry failed:', e)), 1000);
    });
  } finally {
    if (advanceInProgress.get(gameId) === fromStepId) {
      advanceInProgress.delete(gameId);
    }
  }
}

async function tryAdvanceStep(gameId: string, fromStepId?: string, knownRequirementsMet?: boolean): Promise<void> {
  // If fromStepId wasn't passed (e.g. called from onBettingCycleComplete), read it now.
  if (!fromStepId) {
    const game = await PokerGame.findById(gameId);
    if (!game?.currentStep) return;
    fromStepId = game.currentStep.stepId;
  }
  if (!fromStepId) return; // narrow type for TypeScript

  if (advanceInProgress.get(gameId) === fromStepId) return;
  advanceInProgress.set(gameId, fromStepId);

  try {
    if (!knownRequirementsMet) {
      const requirementsMet = await areRequirementsMet(gameId);
      if (!requirementsMet) return;
    }

    const earlyCompletion = await checkEarlyCompletion(gameId);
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

    const { advanced, nextStep } = await advanceToNextStep(gameId);
    if (!advanced) return;

    // Execute the next step — state already advanced, so retry on failure.
    // Pass nextStep to skip the getCurrentStepInfo re-read inside executeCurrentStep.
    await executeCurrentStep(gameId, nextStep).catch(err => {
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

  // Requirements are guaranteed met after completeRequirement — skip areRequirementsMet re-read.
  await tryAdvanceStep(gameId, undefined, true);
}
