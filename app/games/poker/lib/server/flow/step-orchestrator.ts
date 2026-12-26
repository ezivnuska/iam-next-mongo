// app/poker/lib/server/step-orchestrator.ts

/**
 * Step Orchestrator - Drives the game flow through steps
 *
 * This is the main controller that executes the game loop:
 * 1. Execute current step action
 * 2. Wait for requirements to be met
 * 3. Advance to next step
 * 4. Repeat
 */

import {
  initializeStepTracking,
  getCurrentStepInfo,
  executeStepAction,
  advanceToNextStep,
  areRequirementsMet,
  checkEarlyCompletion,
  skipToWinner,
  completeRequirement
} from './step-manager';
import { StepType, RequirementType } from './step-definitions';
import { PokerGame } from '../../models/poker-game';

// Prevents two concurrent tryAdvanceStep calls from both advancing the same step.
// Keyed by gameId → the stepId being advanced FROM so re-entrant calls for the
// NEXT step (a different stepId) are still allowed through.
const advanceInProgress = new Map<string, string>();

/**
 * Start the step-based game flow
 * Called when game locks and begins
 */
export async function startStepFlow(gameId: string): Promise<void> {

  // Initialize step tracking
  await initializeStepTracking(gameId);

  // Execute first step (Stage 0, Step 1: Pre-Flop notification)
  await executeCurrentStep(gameId);
}

/**
 * Execute the current step and auto-advance if appropriate
 */
export async function executeCurrentStep(gameId: string): Promise<void> {
  const step = await getCurrentStepInfo(gameId);
  if (!step) {
    return;
  }


  // Execute the step action
  const duration = await executeStepAction(gameId, step.stepType);

  // For betting cycles, check if we should auto-advance (all players all-in or only one can act)
  if (step.stepType === StepType.BETTING_CYCLE) {
    const game = await PokerGame.findById(gameId);

    if (game) {
      const { StageManager } = await import('./stage-manager');

      if (StageManager.shouldAutoAdvance(game)) {
        // Complete the betting cycle immediately since no one can act
        await completeRequirement(gameId, RequirementType.ALL_PLAYERS_ACTED);
        await tryAdvanceStep(gameId);
        return;
      }
    }

    return;
  }

  // For timed steps (notifications, dealing), wait then auto-advance
  if (duration > 0) {
    setTimeout(async () => {
      await tryAdvanceStep(gameId).catch(err => {
        console.error('[StepOrchestrator] tryAdvanceStep error after timeout:', err);
      });
    }, duration);
  } else {
    // No wait time, advance immediately
    await tryAdvanceStep(gameId);
  }
}

/**
 * Try to advance to the next step
 * Called after current step's requirements are met
 */
async function tryAdvanceStep(gameId: string): Promise<void> {
  // Read the step we're advancing FROM so the guard is specific to this step.
  // Re-entrant calls for a DIFFERENT stepId (the next step) are allowed through.
  const game = await PokerGame.findById(gameId);
  if (!game?.currentStep) return;
  const fromStepId = game.currentStep.stepId;

  if (advanceInProgress.get(gameId) === fromStepId) return;
  advanceInProgress.set(gameId, fromStepId);

  try {
    // Check if requirements are met
    const requirementsMet = await areRequirementsMet(gameId);
    if (!requirementsMet) return;

    // Check for early completion (all fold except one)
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

    // Advance to next step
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

/**
 * Signal that a betting cycle has completed
 * Called by turn manager when all players have acted
 */
export async function onBettingCycleComplete(gameId: string): Promise<void> {

  // Mark requirement as complete
  await completeRequirement(gameId, RequirementType.ALL_PLAYERS_ACTED);

  // Advance to next step
  await tryAdvanceStep(gameId);
}

