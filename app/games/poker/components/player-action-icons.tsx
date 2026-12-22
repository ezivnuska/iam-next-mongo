'use client';

import { memo, useState, useEffect } from 'react';
import {
  ChevronDoubleUpIcon,
  ChevronDownIcon,
  CheckIcon,
  ChevronUpIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { usePlayers, useGameState, usePokerActions, useProcessing } from '@/app/games/poker/lib/providers/poker-provider';
import { useUser } from '@/app/lib/providers/user-provider';
import { useTimerActionSync } from '@/app/games/poker/lib/hooks/use-timer-action-sync';

interface PlayerActionIconsProps {
  onActionTaken?: () => void;
}

function PlayerActionIcons({ onActionTaken }: PlayerActionIconsProps) {
  const { players } = usePlayers();
  const { currentBet, actionTimer, currentPlayerIndex, stage, canPlayerAct } = useGameState();
  const { placeBet, fold, setTurnTimerAction, clearTimerOptimistically, playSound } = usePokerActions();
  const { user } = useUser();
  const { isActionProcessing } = useProcessing();

  const hasBetToCall = currentBet !== undefined && currentBet > 0;
  const canCheck = currentBet === undefined || currentBet === 0;

  const isMyTurn = user && players[currentPlayerIndex]?.id === user.id;
  const currentPlayer = isMyTurn ? players[currentPlayerIndex] : null;
  const playerChipCount = currentPlayer?.chipCount ?? 0;
  const isPlayerAllIn = currentPlayer?.isAllIn ?? false;

  const minBetAmount = hasBetToCall ? Math.min(currentBet, playerChipCount) : 0;

  const [selectedAction, setSelectedAction] = useState<'bet' | 'call' | 'raise' | 'fold' | 'check' | 'all_in'>(
    canCheck ? 'check' : hasBetToCall ? 'call' : 'bet'
  );
  const [timerActive, setTimerActive] = useState(false);
  const [betAmount, setBetAmount] = useState(canCheck ? 0 : minBetAmount);

  useEffect(() => {
    if (!timerActive) {
      setSelectedAction(canCheck ? 'check' : hasBetToCall ? 'call' : 'bet');
      setBetAmount(canCheck ? 0 : hasBetToCall ? Math.min(currentBet, playerChipCount) : 0);
    }
  }, [canCheck, hasBetToCall, timerActive, stage, currentBet, playerChipCount]);

  useEffect(() => {
    setTimerActive(!!(actionTimer && actionTimer.targetPlayerId === user?.id));
  }, [actionTimer, user?.id]);

  useTimerActionSync({ timerActive, selectedAction, betAmount, currentBet, hasBetToCall, setTurnTimerAction });

  const handleBetAmountChange = (newAmount: number) => {
    setBetAmount(newAmount);
    if (newAmount === 0 && canCheck) {
      setSelectedAction('check');
    } else if (hasBetToCall) {
      setSelectedAction(newAmount === currentBet ? 'call' : 'raise');
    } else {
      setSelectedAction('bet');
    }
  };

  const handleUnifiedBetAction = () => {
    onActionTaken?.();
    clearTimerOptimistically();
    let sound: 'check' | 'call' | 'raise' | 'fold' = 'check';
    if (betAmount === 0 && canCheck) sound = 'check';
    else if (hasBetToCall) sound = betAmount === currentBet ? 'call' : 'raise';
    else if (betAmount > 0) sound = 'raise';
    playSound(sound);
    placeBet(betAmount);
  };

  const handleFold = () => {
    onActionTaken?.();
    clearTimerOptimistically();
    playSound('fold');
    fold();
  };

  const handleAllIn = () => {
    onActionTaken?.();
    clearTimerOptimistically();
    playSound('raise');
    placeBet(playerChipCount);
  };

  const handleGo = () => {
    if (selectedAction === 'fold') handleFold();
    else if (selectedAction === 'all_in') handleAllIn();
    else handleUnifiedBetAction();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!canPlayerAct || isActionProcessing) return;
      if (e.key === 'ArrowUp' || e.key === '+') {
        e.preventDefault();
        handleBetAmountChange(Math.min(betAmount + 1, playerChipCount));
      } else if (e.key === 'ArrowDown' || e.key === '-') {
        e.preventDefault();
        handleBetAmountChange(Math.max(betAmount - 1, minBetAmount));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canPlayerAct, isActionProcessing, playerChipCount, betAmount, minBetAmount]);

  const isFoldSelected = selectedAction === 'fold';
  const isAllInSelected = selectedAction === 'all_in';
  const isBetSelected = !isFoldSelected && !isAllInSelected;

  const betLabel = (() => {
    if (betAmount === 0 && canCheck) return null;
    return String(betAmount);
  })();

  const btn = 'w-10 h-10 rounded-full flex items-center justify-center transition-all ring-1 disabled:opacity-30 shrink-0';
  const idle = 'bg-white/5 ring-white/10 text-white/50 hover:text-white/80 hover:bg-white/10';

  return (
    <div className='flex flex-row items-center gap-2'>

      {/* All In */}
      <button
        onClick={() => setSelectedAction('all_in')}
        disabled={isActionProcessing || isPlayerAllIn || playerChipCount === 0}
        title='All In'
        className={`${btn} ${isAllInSelected ? 'bg-white/15 ring-yellow-400 text-yellow-400' : idle}`}
      >
        <ChevronDoubleUpIcon className='w-4 h-4' />
      </button>

      {/* Decrease bet */}
      <button
        onClick={() => handleBetAmountChange(Math.max(minBetAmount, betAmount - 1))}
        disabled={betAmount <= minBetAmount || isActionProcessing || isPlayerAllIn || isFoldSelected || isAllInSelected}
        title='Decrease bet'
        className={`${btn} ${idle}`}
      >
        <ChevronDownIcon className='w-4 h-4' />
      </button>

      {/* Check / Call / Bet selector */}
      <div className='relative'>
        <button
          onClick={() => {
            if (isFoldSelected || isAllInSelected) {
              setSelectedAction(canCheck ? 'check' : hasBetToCall ? 'call' : 'bet');
            }
          }}
          disabled={isActionProcessing}
          title={betLabel ?? 'Check'}
          className={`${btn} ${isBetSelected ? 'bg-white/15 ring-blue-400 text-blue-300' : idle}`}
        >
          <CheckIcon className='w-4 h-4' />
        </button>
        {betLabel && (
          <span className='pointer-events-none absolute -bottom-3 left-1/2 -translate-x-1/2 text-[9px] leading-none text-white/50'>
            {betLabel}
          </span>
        )}
      </div>

      {/* Increase bet */}
      <button
        onClick={() => handleBetAmountChange(Math.min(playerChipCount, betAmount + 1))}
        disabled={betAmount >= playerChipCount || isActionProcessing || isPlayerAllIn || isFoldSelected || isAllInSelected}
        title='Increase bet'
        className={`${btn} ${idle}`}
      >
        <ChevronUpIcon className='w-4 h-4' />
      </button>

      {/* Fold */}
      <button
        onClick={() => setSelectedAction('fold')}
        disabled={isActionProcessing}
        title='Fold'
        className={`${btn} ${isFoldSelected ? 'bg-white/15 ring-red-400 text-red-400' : idle}`}
      >
        <XMarkIcon className='w-4 h-4' />
      </button>

      {/* Go — submits immediately and cancels timer */}
      <button
        onClick={handleGo}
        disabled={isActionProcessing}
        title='Submit'
        className={`${btn} font-semibold text-sm text-white ${
          isFoldSelected
            ? 'bg-red-600 hover:bg-red-700 ring-red-500'
            : 'bg-blue-600 hover:bg-blue-700 ring-blue-500'
        }`}
      >
        Go
      </button>

    </div>
  );
}

export default memo(PlayerActionIcons);
