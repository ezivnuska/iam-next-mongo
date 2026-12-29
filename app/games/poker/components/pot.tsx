'use client';

import { memo, useMemo } from 'react';
import { usePlayers, useGameState, usePot } from '@/app/games/poker/lib/providers/poker-provider';
import { calculateSidePots } from '@/app/games/poker/lib/utils/side-pot-calculator';
import GameStatusCircle from './game-status-circle';

function Pot({ onClick }: { onClick?: () => void }) {
  const { potTotal } = usePot();
  const { players } = usePlayers();
  const { playerBets, locked } = useGameState();

  const sidePots = useMemo(() => {
    if (!locked || players.length === 0) return null;
    if (!players.some(p => p.isAllIn)) return null;
    return calculateSidePots(players, playerBets);
  }, [players, playerBets, locked]);

  if (sidePots && sidePots.length > 1) {
    return (
      <div className='flex flex-col rounded-xl px-3 py-2 gap-2 border-4 border-yellow-500 bg-yellow-500/10'>
        <div className='text-xs text-gray-300 font-semibold'>POTS</div>
        {sidePots.map((pot, index) => (
          <div key={index} className='flex flex-col gap-0.5'>
            <div className='text-xs text-gray-400'>{index === 0 ? 'Main' : `Side ${index}`}</div>
            <div className='text-lg font-bold text-white'>${pot.amount}</div>
          </div>
        ))}
        <div className='text-xs text-gray-400 border-t border-gray-600 pt-1'>Total: ${potTotal}</div>
      </div>
    );
  }

  return <GameStatusCircle onClick={onClick} />;
}

export default memo(Pot);
