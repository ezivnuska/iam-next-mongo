export enum StepType {
  POST_SMALL_BLIND = 'post_small_blind',
  POST_BIG_BLIND = 'post_big_blind',
  DEAL_HOLE_CARDS = 'deal_hole_cards',
  DEAL_FLOP = 'deal_flop',
  DEAL_TURN = 'deal_turn',
  DEAL_RIVER = 'deal_river',
  BETTING_CYCLE = 'betting_cycle',
  DETERMINE_WINNER = 'determine_winner',
  RESET_GAME = 'reset_game'
}

export enum RequirementType {
  NOTIFICATION_COMPLETE = 'notification_complete',
  CARDS_DEALT = 'cards_dealt',
  BLINDS_POSTED = 'blinds_posted',
  ALL_PLAYERS_ACTED = 'all_players_acted',
  WINNER_DETERMINED = 'winner_determined',
  GAME_RESET = 'game_reset'
}

export interface StepRequirement {
  type: RequirementType;
  duration?: number;
}

export interface GameStep {
  stepId: string;
  stepNumber: number;
  stepType: StepType;
  description: string;
  requirements: StepRequirement[];
  duration?: number;
}

export interface GameStage {
  stageNumber: number;
  dealerPhase: GameStep[];
  playerPhase: GameStep[];
}

import { POKER_GAME_CONFIG, POKER_TIMERS } from '../../config/poker-constants';

const ACTION_NOTIFICATION_DURATION = POKER_TIMERS.NOTIFICATION_DURATION_MS;
const WINNER_NOTIFICATION_DURATION = POKER_GAME_CONFIG.WINNER_NOTIFICATION_DURATION_MS;

export const GAME_STAGES: GameStage[] = [
  // STAGE 0: PRE-FLOP
  {
    stageNumber: 0,
    dealerPhase: [
      {
        stepId: 'stage_0_step_1',
        stepNumber: 1,
        stepType: StepType.POST_SMALL_BLIND,
        description: 'Post small blind and show notification',
        duration: ACTION_NOTIFICATION_DURATION,
        requirements: [
          { type: RequirementType.BLINDS_POSTED },
          { type: RequirementType.NOTIFICATION_COMPLETE, duration: ACTION_NOTIFICATION_DURATION }
        ]
      },
      {
        stepId: 'stage_0_step_2',
        stepNumber: 2,
        stepType: StepType.POST_BIG_BLIND,
        description: 'Post big blind and show notification',
        duration: ACTION_NOTIFICATION_DURATION,
        requirements: [
          { type: RequirementType.BLINDS_POSTED },
          { type: RequirementType.NOTIFICATION_COMPLETE, duration: ACTION_NOTIFICATION_DURATION }
        ]
      },
      {
        stepId: 'stage_0_step_3',
        stepNumber: 3,
        stepType: StepType.DEAL_HOLE_CARDS,
        description: 'Deal hole cards to all players',
        duration: ACTION_NOTIFICATION_DURATION,
        requirements: [
          { type: RequirementType.CARDS_DEALT },
          { type: RequirementType.NOTIFICATION_COMPLETE, duration: ACTION_NOTIFICATION_DURATION }
        ]
      },
    ],
    playerPhase: [
      {
        stepId: 'stage_0_step_4',
        stepNumber: 4,
        stepType: StepType.BETTING_CYCLE,
        description: 'Pre-flop betting cycle',
        requirements: [
          { type: RequirementType.ALL_PLAYERS_ACTED }
        ]
      }
    ]
  },

  // STAGE 1: FLOP
  {
    stageNumber: 1,
    dealerPhase: [
      {
        stepId: 'stage_1_step_1',
        stepNumber: 1,
        stepType: StepType.DEAL_FLOP,
        description: 'Deal 3 community cards (flop)',
        duration: ACTION_NOTIFICATION_DURATION,
        requirements: [
          { type: RequirementType.CARDS_DEALT },
          { type: RequirementType.NOTIFICATION_COMPLETE, duration: ACTION_NOTIFICATION_DURATION }
        ]
      },
    ],
    playerPhase: [
      {
        stepId: 'stage_1_step_2',
        stepNumber: 2,
        stepType: StepType.BETTING_CYCLE,
        description: 'Flop betting cycle',
        requirements: [
          { type: RequirementType.ALL_PLAYERS_ACTED }
        ]
      }
    ]
  },

  // STAGE 2: TURN
  {
    stageNumber: 2,
    dealerPhase: [
      {
        stepId: 'stage_2_step_1',
        stepNumber: 1,
        stepType: StepType.DEAL_TURN,
        description: 'Deal 1 community card (turn)',
        duration: ACTION_NOTIFICATION_DURATION,
        requirements: [
          { type: RequirementType.CARDS_DEALT },
          { type: RequirementType.NOTIFICATION_COMPLETE, duration: ACTION_NOTIFICATION_DURATION }
        ]
      },
    ],
    playerPhase: [
      {
        stepId: 'stage_2_step_2',
        stepNumber: 2,
        stepType: StepType.BETTING_CYCLE,
        description: 'Turn betting cycle',
        requirements: [
          { type: RequirementType.ALL_PLAYERS_ACTED }
        ]
      }
    ]
  },

  // STAGE 3: RIVER
  {
    stageNumber: 3,
    dealerPhase: [
      {
        stepId: 'stage_3_step_1',
        stepNumber: 1,
        stepType: StepType.DEAL_RIVER,
        description: 'Deal 1 community card (river)',
        duration: ACTION_NOTIFICATION_DURATION,
        requirements: [
          { type: RequirementType.CARDS_DEALT },
          { type: RequirementType.NOTIFICATION_COMPLETE, duration: ACTION_NOTIFICATION_DURATION }
        ]
      },
    ],
    playerPhase: [
      {
        stepId: 'stage_3_step_2',
        stepNumber: 2,
        stepType: StepType.BETTING_CYCLE,
        description: 'River betting cycle',
        requirements: [
          { type: RequirementType.ALL_PLAYERS_ACTED }
        ]
      }
    ]
  },

  // STAGE 4: SHOWDOWN
  {
    stageNumber: 4,
    dealerPhase: [
      {
        stepId: 'stage_4_step_1',
        stepNumber: 1,
        stepType: StepType.DETERMINE_WINNER,
        description: 'Determine winner and award pot',
        duration: WINNER_NOTIFICATION_DURATION,
        requirements: [
          { type: RequirementType.WINNER_DETERMINED },
          { type: RequirementType.NOTIFICATION_COMPLETE, duration: WINNER_NOTIFICATION_DURATION }
        ]
      }
    ],
    playerPhase: []
  },

  // STAGE 5: GAME END
  {
    stageNumber: 5,
    dealerPhase: [
      {
        stepId: 'stage_5_step_1',
        stepNumber: 1,
        stepType: StepType.RESET_GAME,
        description: 'Reset game and return to unlocked state',
        requirements: [
          { type: RequirementType.GAME_RESET }
        ]
      }
    ],
    playerPhase: []
  }
];

/** All steps in a stage in execution order (dealer phase first, then player phase). */
export function getAllSteps(stage: GameStage): GameStep[] {
  return [...stage.dealerPhase, ...stage.playerPhase];
}

/** Which phase a step belongs to, identified by stepId. */
export function getStepPhase(stepId: string): 'dealer' | 'player' | undefined {
  for (const stage of GAME_STAGES) {
    if (stage.dealerPhase.some(s => s.stepId === stepId)) return 'dealer';
    if (stage.playerPhase.some(s => s.stepId === stepId)) return 'player';
  }
  return undefined;
}

export function getStageDefinition(stageNumber: number): GameStage | undefined {
  return GAME_STAGES.find(stage => stage.stageNumber === stageNumber);
}

export function getStepDefinition(stepId: string): GameStep | undefined {
  for (const stage of GAME_STAGES) {
    const step = getAllSteps(stage).find(s => s.stepId === stepId);
    if (step) return step;
  }
  return undefined;
}

export function getCurrentStep(stageNumber: number, stepNumber: number): GameStep | undefined {
  const stage = getStageDefinition(stageNumber);
  if (!stage) return undefined;
  return getAllSteps(stage).find(s => s.stepNumber === stepNumber);
}

export function getNextStep(currentStageNumber: number, currentStepNumber: number): { stage: number; step: number; stepId: string } | null {
  const currentStage = getStageDefinition(currentStageNumber);
  if (!currentStage) return null;

  const nextStepInStage = getAllSteps(currentStage).find(s => s.stepNumber === currentStepNumber + 1);
  if (nextStepInStage) {
    return {
      stage: currentStageNumber,
      step: nextStepInStage.stepNumber,
      stepId: nextStepInStage.stepId
    };
  }

  const nextStage = getStageDefinition(currentStageNumber + 1);
  if (nextStage) {
    const firstStep = getAllSteps(nextStage)[0];
    if (firstStep) {
      return {
        stage: nextStage.stageNumber,
        step: firstStep.stepNumber,
        stepId: firstStep.stepId
      };
    }
  }

  return null;
}

export function isLastStepInStage(stageNumber: number, stepNumber: number): boolean {
  const stage = getStageDefinition(stageNumber);
  if (!stage) return false;
  const steps = getAllSteps(stage);
  return stepNumber === steps[steps.length - 1]?.stepNumber;
}
