// app/poker/lib/hooks/use-pot-sync.ts

'use client';

import { useCallback } from 'react';
import type { PokerNotificationPayload } from '@/app/lib/socket/events';
import { usePokerActions } from '../providers/poker-provider';

const POT_SYNC_TYPES = new Set([
  'player_bet',
  'player_raise',
  'player_call',
  'player_all_in',
  'blind_posted',
]);

export function shouldSyncPot(notificationType: string): boolean {
  return POT_SYNC_TYPES.has(notificationType);
}

export function usePotSync() {
  const { updateBettingState } = usePokerActions();

  const syncPotFromNotification = useCallback((payload: PokerNotificationPayload): void => {
    if (!payload.pot || !payload.playerBets || payload.currentPlayerIndex === undefined) {
      return;
    }
    updateBettingState(payload.pot, payload.playerBets, payload.currentPlayerIndex);
  }, [updateBettingState]);

  return { syncPotFromNotification };
}
