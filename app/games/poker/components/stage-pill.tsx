'use client';

import { GameStage } from '@/app/games/poker/lib/definitions/poker';

const STAGE_LABELS: Partial<Record<GameStage, string>> = {
  [GameStage.Flop]: 'Flop',
  [GameStage.Turn]: 'Turn',
  [GameStage.River]: 'River',
};

interface StagePillProps {
  stage: number;
}

export default function StagePill({ stage }: StagePillProps) {
  const label = STAGE_LABELS[stage as GameStage];
  if (!label) return null;

  return (
    <div className='nm-stage-pill absolute top-2 left-2 px-3 py-1 rounded-full bg-black/50 text-white text-xs font-semibold select-none'>
      {label}
    </div>
  );
}
