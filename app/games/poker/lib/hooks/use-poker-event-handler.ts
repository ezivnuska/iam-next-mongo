// app/poker/lib/hooks/use-poker-event-handler.ts
/**
 * Centralized poker event handler that processes all poker-related socket events
 * and shows notifications immediately.
 *
 * This hook:
 * - Listens to all poker socket events
 * - Converts events into notifications
 * - Shows notifications immediately (no queue)
 * - Turn advancement is purely server-driven (no client signaling)
 * - Maintains clean separation between events and UI
 */

'use client';

import { useEffect, useRef } from 'react';
import { useSocket } from '@/app/lib/providers/socket-provider';
import { useUser } from '@/app/lib/providers/user-provider';
import { useNotifications } from '../providers/notification-provider';
import { usePlayerNotifications } from '../providers/player-notification-provider';
import { usePotSync } from './use-pot-sync';
import { usePokerActions, usePlayers } from '../providers/poker-provider';
import { SOCKET_EVENTS, type PokerNotificationPayload } from '@/app/lib/socket/events';
import { formatNotificationMessage } from '../utils/notification-formatter';
import { POKER_TIMERS, POKER_GAME_CONFIG } from '../config/poker-constants';
import { ACTION_BADGE_MAP } from '@/app/games/poker/components/player-row';

const ACTION_BADGE_MAP_KEYS = new Set(Object.keys(ACTION_BADGE_MAP));

export function usePokerEventHandler(gameId: string | null) {
  const { socket } = useSocket();
  const { user } = useUser();
  const { players } = usePlayers();
  const playersRef = useRef(players);
  useEffect(() => { playersRef.current = players; }, [players]);
  const { showNotification, clearNotification, resetNotifications } = useNotifications();
  const { clearAllPlayerNotifications } = usePlayerNotifications();
  const { syncPotFromNotification, shouldSyncPot } = usePotSync();
  const { clearTimerOptimistically, playSound } = usePokerActions();

  useEffect(() => {
    if (!socket || !gameId) {
      return;
    }


    const handlePokerNotification = (payload: PokerNotificationPayload) => {
      // Watchers only see info notifications (winner, game_starting)
      const isWatcher = !user || !playersRef.current.some(p => p.id === user.id);
      if (isWatcher && payload.category !== 'info' && payload.category !== 'blind') return;

      // Format message using shared formatter utility
      const message = formatNotificationMessage(payload);

      const type = payload.category;

      // Determine notification duration based on type
      let duration: number;

      // Badge-able actions + non-badge player state events (thinking/away don't show a badge)
      const isPlayerAction = ACTION_BADGE_MAP_KEYS.has(payload.notificationType)
        || payload.notificationType === 'player_thinking'
        || payload.notificationType === 'player_away';

      // Check if this is a pre-game notification (blinds, cards dealt)
      const isPreGameNotification = payload.notificationType === 'blind_posted' || payload.notificationType === 'cards_dealt';

      if ((payload.notificationType === 'game_starting' || payload.notificationType === 'waiting_for_humans') && payload.countdownSeconds) {
        // Countdown-based notifications
        duration = payload.countdownSeconds * 1000;
      } else if (payload.notificationType === 'waiting_for_start') {
        // Stays until the server emits POKER_NOTIFICATION_CANCELED when player triggers start
        duration = Number.MAX_SAFE_INTEGER;
      } else if (payload.notificationType === 'winner_determined' || payload.notificationType === 'game_tied') {
        duration = POKER_GAME_CONFIG.WINNER_NOTIFICATION_DURATION_MS;
      } else if (isPlayerAction || isPreGameNotification) {
        duration = POKER_TIMERS.PLAYER_ACTION_NOTIFICATION_DURATION_MS;
      } else {
        duration = POKER_TIMERS.NOTIFICATION_DURATION_MS;
      }

      // Winner and game_starting notifications are now PURELY VISUAL
      // The server handles the reset/restart flow automatically (fully server-driven)
      // This eliminates client-triggered API calls that were causing page refreshes
      // Turn advancement is also fully server-driven - no client signaling needed

      // Check if this is the user's own action (for logging purposes)
      const isOwnAction = payload.playerId === user?.id;

      // Clear timer optimistically for ANY player action (including AI)
      if (isPlayerAction) {
        clearTimerOptimistically();
      }

      // Sync pot from socket event to ensure state consistency
      if (shouldSyncPot(payload.notificationType)) {
        syncPotFromNotification(payload);
      }

      // Clear all player notifications before showing ANY dealing notifications
      // This ensures player action notifications disappear before dealing (hole cards, flop, turn, river)
      const isDealingNotification = payload.notificationType === 'cards_dealt';
      if (isDealingNotification) {
        clearAllPlayerNotifications();
      }

      // Handle game_starting notification - reset UI state for new round
      if (payload.notificationType === 'game_starting' && payload.stage === 0) {

        // Reset notification queue to clear any stale notifications from previous game
        // This must be done BEFORE showing the game_starting notification
        resetNotifications();

        // NOTE: Communal cards, pot, playerBets, and player hands are NOT cleared here.
        // They will be cleared via the server state update that precedes this notification.
        // This ensures the cards remain visible during the winner notification display.
      }

      // Route to appropriate notification display
      const isBlindNotification = payload.notificationType === 'blind_posted';
      const isWinnerNotification = payload.notificationType === 'winner_determined' || payload.notificationType === 'game_tied';

      // Play appropriate sound for player actions
      if (isPlayerAction || isBlindNotification) {
        if (isBlindNotification) {
          // Blinds are automatic - always play sound regardless of who posted
          playSound('chips');
        } else if (!isOwnAction || payload.timerTriggered) {
          // For player actions, skip sound if it's own action (already played optimistically)
          // unless it's timer-triggered
          if (payload.notificationType === 'player_fold') {
            playSound('fold');
          } else if (payload.notificationType === 'player_check') {
            playSound('check');
          } else if (payload.notificationType === 'player_call' ||
                     payload.notificationType === 'player_bet' ||
                     payload.notificationType === 'player_raise' ||
                     payload.notificationType === 'player_all_in') {
            playSound('chips'); // All betting actions = chips sound
          }
        }
      }

      // All notifications now go to central display with 2-second auto-clear for player actions

      const onComplete = isWinnerNotification ? () => {
        clearAllPlayerNotifications();

        // Notify server that winner notification has completed
        // Server will then reset the game for the next round
        if (socket && gameId) {
          socket.emit(SOCKET_EVENTS.POKER_WINNER_NOTIFICATION_COMPLETE, { gameId });
        }
      } : undefined;

      showNotification({
        message,
        type,
        duration,
        metadata: payload,
        onComplete,
      });
    };

    // Handler for notification cancellation
    const handleNotificationCanceled = () => {
      clearNotification();
    };

    // Register socket listeners
    socket.on(SOCKET_EVENTS.POKER_NOTIFICATION, handlePokerNotification);
    socket.on(SOCKET_EVENTS.POKER_NOTIFICATION_CANCELED, handleNotificationCanceled);

    return () => {
      socket.off(SOCKET_EVENTS.POKER_NOTIFICATION, handlePokerNotification);
      socket.off(SOCKET_EVENTS.POKER_NOTIFICATION_CANCELED, handleNotificationCanceled);
    };
  }, [socket, gameId, user, showNotification, clearNotification, resetNotifications, syncPotFromNotification, shouldSyncPot, clearTimerOptimistically, clearAllPlayerNotifications, playSound]);
}
