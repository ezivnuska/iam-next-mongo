// app/ui/poker/pot.tsx

'use client';

import { memo, useMemo } from 'react';
import { usePot, usePlayers, useGameState } from '@/app/games/poker/lib/providers/poker-provider';
import { calculateSidePots } from '@/app/games/poker/lib/utils/side-pot-calculator';

const POT_SIZE = 64;
const POT_STROKE = 4;
const POT_RADIUS = (POT_SIZE - POT_STROKE) / 2;
const POT_CIRCUMFERENCE = 2 * Math.PI * POT_RADIUS;
const POT_CENTER = POT_SIZE / 2;

interface PotProps {
  timerPercent?: number;
}

function Pot({ timerPercent = 0 }: PotProps) {
  const { potTotal } = usePot();
  const { players } = usePlayers();
  const { playerBets, locked } = useGameState();

  // Calculate side pots if there are any all-in players
  const sidePots = useMemo(() => {
    if (!locked || players.length === 0) return null;

    const hasAllIn = players.some(p => p.isAllIn);
    if (!hasAllIn) return null;

    return calculateSidePots(players, playerBets);
  }, [players, playerBets, locked]);

  return (
    <div className='min-h-9'>
        {potTotal > 0 && (
            <>
                {/* If there are side pots, display them separately */}
                {(sidePots && sidePots.length > 1) ? (
                    <div id="pot" className="flex flex-col rounded-xl px-3 py-2 gap-2 border-4 border-yellow-500 bg-yellow-500/10">
                        <div className="text-xs text-gray-300 font-semibold">POTS</div>
                        {sidePots.map((pot, index) => (
                        <div key={index} className="flex flex-col gap-0.5">
                            <div className="text-xs text-gray-400">
                            {index === 0 ? 'Main' : `Side ${index}`}
                            </div>
                            <div className="text-lg font-bold text-white">${pot.amount}</div>
                        </div>
                        ))}
                        <div className="text-xs text-gray-400 border-t border-gray-600 pt-1">
                        Total: ${potTotal}
                        </div>
                    </div>
                ) : (
                    <div id="pot" className="relative flex items-center justify-center" style={{ width: POT_SIZE, height: POT_SIZE }}>
                        <svg width={POT_SIZE} height={POT_SIZE} className="absolute -rotate-90">
                            <circle cx={POT_CENTER} cy={POT_CENTER} r={POT_RADIUS} fill="none" stroke="currentColor" strokeWidth={POT_STROKE} className="text-yellow-500/20" />
                            {timerPercent > 0 && (
                                <circle
                                    cx={POT_CENTER} cy={POT_CENTER} r={POT_RADIUS}
                                    fill="none" stroke="currentColor" strokeWidth={POT_STROKE}
                                    strokeLinecap="round"
                                    strokeDasharray={POT_CIRCUMFERENCE}
                                    strokeDashoffset={POT_CIRCUMFERENCE * (1 - timerPercent / 100)}
                                    className="text-yellow-400 transition-[stroke-dashoffset] duration-100"
                                />
                            )}
                        </svg>
                        <div className="w-14 h-14 rounded-full bg-yellow-500/10 flex items-center justify-center">
                            <p className="text-lg font-bold text-white">${potTotal}</p>
                        </div>
                    </div>
                )}
            </>       
        )}
    </div>
  )
}

export default memo(Pot);
