'use client';

import { useEffect, useRef } from 'react';

type ActionType = 'bet' | 'call' | 'raise' | 'fold' | 'check';

interface UseTimerActionSyncProps {
  timerActive: boolean;
  selectedAction: ActionType | 'all_in';
  betAmount: number;
  currentBet: number;
  hasBetToCall: boolean;
  setTurnTimerAction: (action: ActionType, amount?: number) => Promise<void>;
}

const DEBOUNCE_MS = 50;

export function useTimerActionSync({
  timerActive,
  selectedAction,
  betAmount,
  currentBet,
  hasBetToCall,
  setTurnTimerAction,
}: UseTimerActionSyncProps) {
  const actionChangeTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!timerActive) return;

    let actionToSet: ActionType;
    if (selectedAction === 'all_in') {
      actionToSet = hasBetToCall ? 'raise' : 'bet';
    } else if (selectedAction === 'bet' || selectedAction === 'raise') {
      actionToSet = hasBetToCall
        ? (betAmount === currentBet ? 'call' : 'raise')
        : 'bet';
    } else {
      actionToSet = selectedAction;
    }

    if (actionChangeTimeoutRef.current) {
      clearTimeout(actionChangeTimeoutRef.current);
    }

    actionChangeTimeoutRef.current = setTimeout(async () => {
      try {
        const amount = (actionToSet === 'bet' || actionToSet === 'raise' || actionToSet === 'call')
          ? betAmount : undefined;
        await setTurnTimerAction(actionToSet, amount);
      } catch (err) {
        console.error('Error updating timer action:', err);
      }
    }, DEBOUNCE_MS);

    return () => {
      if (actionChangeTimeoutRef.current) {
        clearTimeout(actionChangeTimeoutRef.current);
      }
    };
  }, [timerActive, selectedAction, hasBetToCall, betAmount, currentBet, setTurnTimerAction]);
}
