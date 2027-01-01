'use client';

// Player-phase steps are the betting cycles; every other step is dealer-phase.
const PLAYER_STEP_IDS = new Set<string>([
  'stage_0_step_4',
  'stage_1_step_2',
  'stage_2_step_2',
  'stage_3_step_2',
]);

export function getStepPhase(stepId: string | null | undefined): 'dealer' | 'player' | null {
  if (!stepId) return null;
  return PLAYER_STEP_IDS.has(stepId) ? 'player' : 'dealer';
}
