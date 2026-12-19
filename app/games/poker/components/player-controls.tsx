'use client';

import { memo, useState, useEffect } from 'react';
import { ChevronDownIcon, ChevronUpIcon } from '@heroicons/react/24/outline';
import { usePlayers, useGameState, usePokerActions, useProcessing } from '@/app/games/poker/lib/providers/poker-provider';
import { useUser } from '@/app/lib/providers/user-provider';
import { useTimerActionSync } from '@/app/games/poker/lib/hooks/use-timer-action-sync';

interface PlayerControlsProps {
  onActionTaken?: () => void;
  vertical?: boolean;
}

function PlayerControls({ onActionTaken, vertical = false }: PlayerControlsProps = {}) {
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
      const amount = canCheck ? 0 : hasBetToCall ? Math.min(currentBet, playerChipCount) : 0;
      setSelectedAction(canCheck ? 'check' : hasBetToCall ? 'call' : 'bet');
      setBetAmount(amount);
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
      const min = hasBetToCall ? Math.min(currentBet, playerChipCount) : 0;
      if (e.key === 'ArrowUp' || e.key === '+') {
        e.preventDefault();
        handleBetAmountChange(Math.min(betAmount + 1, playerChipCount));
      } else if (e.key === 'ArrowDown' || e.key === '-') {
        e.preventDefault();
        handleBetAmountChange(Math.max(betAmount - 1, min));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canPlayerAct, isActionProcessing, playerChipCount, hasBetToCall, currentBet, betAmount]);

  const getBetLabel = () => {
    if (betAmount === 0 && canCheck) return 'Check';
    if (hasBetToCall && betAmount === currentBet) return `Call ${betAmount}`;
    if (hasBetToCall && betAmount > currentBet) return `Raise ${betAmount}`;
    if (betAmount > 0) return `Bet ${betAmount}`;
    return 'Check';
  };

  const isFoldSelected = selectedAction === 'fold';
  const isAllInSelected = selectedAction === 'all_in';
  const isBetSelected = !isFoldSelected && !isAllInSelected;

  return (
    <div id='playerControls' className={`poker-controls flex ${vertical ? 'flex-col' : 'flex-row'} h-full w-full items-stretch ${vertical ? 'gap-2 p-1' : 'gap-2 px-1'}`}>

      {/* Selectable area */}
      <div className={`flex ${vertical ? 'flex-col' : 'flex-row'} flex-1 items-stretch gap-2`}>

        {/* All In */}
        <button
          onClick={() => setSelectedAction('all_in')}
          disabled={isActionProcessing || isPlayerAllIn || playerChipCount === 0}
          className={`nm-select-btn whitespace-nowrap ${vertical ? 'shrink-0 flex items-center justify-center px-3 py-2' : 'shrink-0 px-3'} rounded-md text-sm font-medium transition-all disabled:opacity-40 ring-1 ${
            isAllInSelected
              ? 'nm-selected nm-selected-allin bg-white/15 ring-white/30 text-yellow-400'
              : 'bg-white/5 ring-white/10 text-white/55 hover:text-white/80 hover:bg-white/10'
          }`}
        >
          All In
        </button>

        {/* Bet control */}
        <div
          className={`nm-bet-control flex ${vertical ? 'flex-col flex-1 w-full items-center justify-center' : 'flex-1 h-full items-center'} rounded-md ring-1 transition-all ${
            isBetSelected ? 'nm-selected bg-white/15 ring-white/30' : 'bg-white/5 ring-white/10'
          }`}
        >
          <button
            onClick={() => handleBetAmountChange(Math.max(minBetAmount, betAmount - 1))}
            disabled={betAmount <= minBetAmount || isActionProcessing || isPlayerAllIn}
            className={`px-3 py-1 text-white/70 hover:text-white disabled:opacity-25 transition-colors ${vertical ? 'order-3' : ''}`}
          >
            <ChevronDownIcon className='w-4 h-4' />
          </button>

          <button
            onClick={() => {
              if (isFoldSelected || isAllInSelected) setSelectedAction(canCheck ? 'check' : hasBetToCall ? 'call' : 'bet');
            }}
            disabled={isActionProcessing}
            className={`${vertical ? 'order-2 py-2 w-full text-center' : 'flex-1 px-3 h-full'} text-sm font-medium whitespace-nowrap transition-colors disabled:opacity-40 ${
              isBetSelected ? 'text-blue-300' : 'text-white/55 hover:text-white/80'
            }`}
          >
            {getBetLabel()}
          </button>

          <button
            onClick={() => handleBetAmountChange(Math.min(playerChipCount, betAmount + 1))}
            disabled={betAmount >= playerChipCount || isActionProcessing || isPlayerAllIn}
            className={`px-3 py-1 text-white/70 hover:text-white disabled:opacity-25 transition-colors ${vertical ? 'order-1' : ''}`}
          >
            <ChevronUpIcon className='w-4 h-4' />
          </button>
        </div>

        {/* Fold */}
        <button
          onClick={() => setSelectedAction('fold')}
          disabled={isActionProcessing}
          className={`nm-select-btn ${vertical ? 'shrink-0 flex items-center justify-center px-3 py-2' : 'shrink-0 px-3'} rounded-md text-sm font-medium transition-all disabled:opacity-40 ring-1 ${
            isFoldSelected
              ? 'nm-selected nm-selected-fold bg-white/15 ring-white/30 text-red-400'
              : 'bg-white/5 ring-white/10 text-white/55 hover:text-white/80 hover:bg-white/10'
          }`}
        >
          Fold
        </button>
      </div>

      {/* Go */}
      <button
        onClick={handleGo}
        disabled={isActionProcessing}
        className={`nm-go-btn ${vertical ? 'w-full py-4 shrink-0' : 'px-5 h-full'} rounded-md text-sm font-semibold transition-colors disabled:opacity-50 ${
          isFoldSelected
            ? 'nm-go-fold bg-red-600 hover:bg-red-700 text-white'
            : 'nm-go-bet bg-blue-600 hover:bg-blue-700 text-white'
        }`}
      >
        Go
      </button>
    </div>
  );
}

export default memo(PlayerControls);
