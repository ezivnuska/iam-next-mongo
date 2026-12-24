// app/poker/lib/server/notification-queue-manager.ts

/**
 * Notification Queue Manager
 *
 * Handles sequential processing of game notifications:
 * - Player joined notifications (2s each)
 * - Game starting countdown (10s)
 * - Card dealing notifications (2s each)
 *
 * Ensures proper ordering and cancellation when new players join during countdown
 */

import { PokerSocketEmitter } from '@/app/games/lib/utils/socket-helper';
import { POKER_GAME_CONFIG } from '../../config/poker-constants';
import { scheduleGameLock, cancelGameLock } from '../locking/game-lock-manager';

interface NotificationQueueItem {
  type: 'game_starting';
  gameId?: string;
  durationSeconds?: number;
}

// Store queue per game
const gameQueues = new Map<string, NotificationQueueItem[]>();
const processingGames = new Set<string>();

// Track currently displaying notification and its cancellation
const activeNotifications = new Map<string, { cancelFn?: () => void }>();

/**
 * Shared: cancel any active game_starting notification, reset lock timers,
 * and push a fresh game_starting item onto the queue.
 */
async function resetGameStartingNotification(gameId: string, durationSeconds: number = POKER_GAME_CONFIG.AUTO_LOCK_DELAY_SECONDS): Promise<void> {
  if (!gameQueues.has(gameId)) {
    gameQueues.set(gameId, []);
  }

  const queue = gameQueues.get(gameId)!;
  const activeNotification = activeNotifications.get(gameId);

  const hasQueuedGameStarting = queue.some(item => item.type === 'game_starting');
  const hasActiveGameStarting = !!activeNotification;

  if (hasQueuedGameStarting || hasActiveGameStarting) {
    await PokerSocketEmitter.emitNotificationCanceled();
  }

  cancelGameLock(gameId);

  const { cancelGameRestart } = await import('../locking/game-lock-manager');
  cancelGameRestart(gameId);

  for (let i = queue.length - 1; i >= 0; i--) {
    if (queue[i].type === 'game_starting') {
      queue.splice(i, 1);
    }
  }

  queue.push({ type: 'game_starting', gameId, durationSeconds });

  if (hasActiveGameStarting && activeNotification.cancelFn) {
    activeNotification.cancelFn();
  }

  if (!processingGames.has(gameId)) {
    processQueue(gameId);
  }
}

/**
 * Add a player joined notification to the queue
 */
export async function queuePlayerJoinedNotification(
  gameId: string
): Promise<void> {
  await resetGameStartingNotification(gameId);
}

/**
 * Reset the game starting timer when a player leaves
 */
export async function resetGameStartingOnPlayerLeave(gameId: string): Promise<void> {
  await resetGameStartingNotification(gameId);
}

/**
 * Add game starting notification to queue
 * This is called automatically after player joined notifications
 */
export async function queueGameStartingNotification(gameId: string): Promise<void> {

  if (!gameQueues.has(gameId)) {
    gameQueues.set(gameId, []);
  }

  const queue = gameQueues.get(gameId)!;

  // Only add if not already in queue
  if (!queue.some(item => item.type === 'game_starting')) {
    queue.push({
      type: 'game_starting',
      gameId,
    });
  }

  // Start processing if not already processing
  if (!processingGames.has(gameId)) {
    processQueue(gameId);
  }
}

/**
 * Process the notification queue for a game
 */
async function processQueue(gameId: string): Promise<void> {
  if (processingGames.has(gameId)) {
    return;
  }

  processingGames.add(gameId);

  const queue = gameQueues.get(gameId);
  if (!queue) {
    processingGames.delete(gameId);
    return;
  }

  while (queue.length > 0) {
    const item = queue.shift()!;

    if (item.type === 'game_starting') {
      // Setup cancellation
      let cancelled = false;
      let timeoutId: NodeJS.Timeout;
      let resolvePromise: (() => void) | null = null;

      const cancelFn = () => {
        cancelled = true;
        if (timeoutId) {
          clearTimeout(timeoutId);
        }
        // Resolve the promise to continue processing
        if (resolvePromise) {
          resolvePromise();
        }
      };

      // Track active notification with cancel function
      activeNotifications.set(gameId, { cancelFn });

      const durationSec = item.durationSeconds ?? POKER_GAME_CONFIG.AUTO_LOCK_DELAY_SECONDS;

      // Emit game starting notification
      await PokerSocketEmitter.emitNotification({
        notificationType: 'game_starting',
        category: 'info',
        countdownSeconds: durationSec,
      });

      // Wait for countdown to complete, but allow cancellation
      await new Promise<void>(resolve => {
        resolvePromise = resolve;
        timeoutId = setTimeout(() => {
          if (!cancelled) {
            resolve();
          }
        }, durationSec * 1000);
      });

      // Clear active notification
      activeNotifications.delete(gameId);

      // If cancelled, skip the game lock scheduling and continue to next notification
      if (cancelled) {
        continue;
      }

      // Check if new items were added to queue during countdown (player joined/left)
      // If so, skip scheduling lock - a new game_starting will handle it
      if (queue.length > 0) {
        continue;
      }

      // After countdown completes, schedule the actual game lock
      const { PokerGame } = await import('../../models/poker-game');
      const game = await PokerGame.findById(gameId);

      if (game && !game.locked) {
        // Schedule game to lock immediately (countdown already completed)
        const lockTime = new Date(Date.now() + 100); // Lock almost immediately
        game.lockTime = lockTime;
        await game.save();
        scheduleGameLock(gameId, lockTime);
      }

    }
  }

  processingGames.delete(gameId);

  // Clean up empty queue
  if (queue.length === 0) {
    gameQueues.delete(gameId);
  }
}

/**
 * Clear queue for a game (called when game starts or is deleted)
 */
export function clearQueue(gameId: string): void {
  // Cancel any active notification
  const activeNotification = activeNotifications.get(gameId);
  if (activeNotification?.cancelFn) {
    activeNotification.cancelFn();
  }

  gameQueues.delete(gameId);
  processingGames.delete(gameId);
  activeNotifications.delete(gameId);
}

