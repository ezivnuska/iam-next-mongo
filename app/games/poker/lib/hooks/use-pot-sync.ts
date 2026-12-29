// app/poker/lib/hooks/use-pot-sync.ts

/**
 * Centralized pot synchronization hook
 *
 * This hook provides a single source of truth for pot updates based on socket events.
 * It synchronizes pot, playerBets, and currentPlayerIndex whenever betting actions occur.
 *
 * Benefits:
 * - Eliminates duplicate pot update logic across components
 * - Ensures pot display is always in sync with server state
 * - Ties pot updates directly to notification events for visual consistency
 * - Simplifies debugging by centralizing all pot update logic
 */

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

export function usePotSync() {
  const { updateBettingState } = usePokerActions();

  /**
   * Synchronize pot state from a notification event payload
   * Called when betting-related notifications are received
   */
  const syncPotFromNotification = useCallback((payload: PokerNotificationPayload): void => {
    if (!payload.pot || !payload.playerBets || payload.currentPlayerIndex === undefined) {
      return;
    }
    updateBettingState(payload.pot, payload.playerBets, payload.currentPlayerIndex);
  }, [updateBettingState]);

  /**
   * Check if a notification type should trigger pot sync
   */
  const shouldSyncPot = useCallback((notificationType: string): boolean => {
    return POT_SYNC_TYPES.has(notificationType);
  }, []);

  return {
    syncPotFromNotification,
    shouldSyncPot,
  };
}
