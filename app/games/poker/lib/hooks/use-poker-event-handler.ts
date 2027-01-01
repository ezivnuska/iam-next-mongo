'use client';

import { useEffect, useRef } from 'react';
import { useSocket } from '@/app/lib/providers/socket-provider';
import { useUser } from '@/app/lib/providers/user-provider';
import { useNotifications } from '../providers/notification-provider';
import { usePlayerNotifications } from '../providers/player-notification-provider';
import { usePotSync, shouldSyncPot } from './use-pot-sync';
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
  const { syncPotFromNotification } = usePotSync();
  const { clearTimerOptimistically, playSound } = usePokerActions();

  useEffect(() => {
    if (!socket || !gameId) return;

    const handlePokerNotification = (payload: PokerNotificationPayload) => {
      const isWatcher = !user || !playersRef.current.some(p => p.id === user.id);
      if (isWatcher && payload.category !== 'info' && payload.category !== 'blind') return;

      const message = formatNotificationMessage(payload);
      const type = payload.category;
      let duration: number;

      const isPlayerAction = ACTION_BADGE_MAP_KEYS.has(payload.notificationType)
        || payload.notificationType === 'player_thinking'
        || payload.notificationType === 'player_away';

      const isPreGameNotification = payload.notificationType === 'blind_posted'
        || payload.notificationType === 'blinds_posted'
        || payload.notificationType === 'cards_dealt';

      if ((payload.notificationType === 'game_starting' || payload.notificationType === 'waiting_for_humans') && payload.countdownSeconds) {
        duration = payload.countdownSeconds * 1000;
      } else if (payload.notificationType === 'winner_determined' || payload.notificationType === 'game_tied') {
        duration = POKER_GAME_CONFIG.WINNER_NOTIFICATION_DURATION_MS;
      } else if (payload.notificationType === 'all_in_runout') {
        duration = POKER_TIMERS.RUNOUT_DISPLAY_MS;
      } else if (isPlayerAction || isPreGameNotification) {
        duration = POKER_TIMERS.PLAYER_ACTION_NOTIFICATION_DURATION_MS;
      } else {
        duration = POKER_TIMERS.NOTIFICATION_DURATION_MS;
      }

      const isOwnAction = payload.playerId === user?.id;

      // Clear timer optimistically for ANY player action (including AI)
      if (isPlayerAction) clearTimerOptimistically();

      if (shouldSyncPot(payload.notificationType)) syncPotFromNotification(payload);

      if (payload.notificationType === 'cards_dealt') clearAllPlayerNotifications();

      if (payload.notificationType === 'game_starting' && payload.stage === 0) resetNotifications();

      const isBlindNotification = payload.notificationType === 'blind_posted'
        || payload.notificationType === 'blinds_posted';
      const isWinnerNotification = payload.notificationType === 'winner_determined'
        || payload.notificationType === 'game_tied';

      if (isPlayerAction || isBlindNotification) {
        if (isBlindNotification) {
          // Blinds are automatic - always play sound regardless of who posted
          playSound('chips');
        } else if (!isOwnAction || payload.timerTriggered) {
          // Skip sound for own action — already played optimistically — unless timer-triggered
          if (payload.notificationType === 'player_fold') {
            playSound('fold');
          } else if (payload.notificationType === 'player_check') {
            playSound('check');
          } else if (
            payload.notificationType === 'player_call' ||
            payload.notificationType === 'player_bet' ||
            payload.notificationType === 'player_raise' ||
            payload.notificationType === 'player_all_in'
          ) {
            playSound('chips');
          }
        }
      }

      const onComplete = isWinnerNotification ? () => {
        clearAllPlayerNotifications();
        // Single-human games wait for the Play Again button instead of auto-advancing.
        const humanCount = playersRef.current.filter(p => !p.isAI).length;
        if (humanCount !== 1 && socket && gameId) {
          socket.emit(SOCKET_EVENTS.POKER_WINNER_NOTIFICATION_COMPLETE, { gameId });
        }
      } : undefined;

      showNotification({ message, type, duration, metadata: payload, onComplete });
    };

    const handleNotificationCanceled = () => clearNotification();

    socket.on(SOCKET_EVENTS.POKER_NOTIFICATION, handlePokerNotification);
    socket.on(SOCKET_EVENTS.POKER_NOTIFICATION_CANCELED, handleNotificationCanceled);

    return () => {
      socket.off(SOCKET_EVENTS.POKER_NOTIFICATION, handlePokerNotification);
      socket.off(SOCKET_EVENTS.POKER_NOTIFICATION_CANCELED, handleNotificationCanceled);
    };
  }, [socket, gameId, user, showNotification, clearNotification, resetNotifications, syncPotFromNotification, clearTimerOptimistically, clearAllPlayerNotifications, playSound]);
}
