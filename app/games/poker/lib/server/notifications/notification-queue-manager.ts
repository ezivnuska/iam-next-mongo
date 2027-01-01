import { PokerSocketEmitter } from '@/app/games/lib/utils/socket-helper';
import { POKER_GAME_CONFIG } from '../../config/poker-constants';
import { scheduleGameLock, cancelGameLock } from '../locking/game-lock-manager';

interface NotificationQueueItem {
  type: 'game_starting';
  gameId?: string;
  durationSeconds?: number;
}

const gameQueues = new Map<string, NotificationQueueItem[]>();
const processingGames = new Set<string>();
const activeNotifications = new Map<string, { cancelFn?: () => void }>();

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

export async function queuePlayerJoinedNotification(
  gameId: string
): Promise<void> {
  await resetGameStartingNotification(gameId);
}

export async function resetGameStartingOnPlayerLeave(gameId: string): Promise<void> {
  await resetGameStartingNotification(gameId);
}

export async function queueGameStartingNotification(gameId: string): Promise<void> {
  console.log(`[NQM] queueGameStartingNotification called, processing=${processingGames.has(gameId)}, queueLen=${gameQueues.get(gameId)?.length ?? 0}`);

  if (!gameQueues.has(gameId)) {
    gameQueues.set(gameId, []);
  }

  const queue = gameQueues.get(gameId)!;

  if (!queue.some(item => item.type === 'game_starting')) {
    queue.push({
      type: 'game_starting',
      gameId,
    });
    console.log('[NQM] game_starting item added to queue');
  } else {
    console.log('[NQM] game_starting already in queue, skipping');
  }

  if (!processingGames.has(gameId)) {
    console.log('[NQM] starting processQueue');
    processQueue(gameId);
  } else {
    console.log('[NQM] processQueue already running');
  }
}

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
      let cancelled = false;
      let timeoutId: NodeJS.Timeout;
      let resolvePromise: (() => void) | null = null;

      const cancelFn = () => {
        cancelled = true;
        if (timeoutId) {
          clearTimeout(timeoutId);
        }
        if (resolvePromise) {
          resolvePromise();
        }
      };

      activeNotifications.set(gameId, { cancelFn });

      // Remove away humans before the countdown begins. If too few players remain
      // after removal, cancel this item rather than running a pointless countdown.
      {
        const { PokerGame } = await import('../../models/poker-game');
        type P = { id: string; username: string; isAI?: boolean; isAway?: boolean };
        const game = await PokerGame.findById(gameId);
        if (game && !game.locked) {
          const awayHumans = (game.players as P[]).filter(p => !p.isAI && p.isAway);
          if (awayHumans.length > 0) {
            game.players = (game.players as P[]).filter(p => p.isAI || !p.isAway) as typeof game.players;
            game.markModified('players');
            await game.save();
            for (const p of awayHumans) {
              await PokerSocketEmitter.emitPlayerLeft({
                playerId: p.id,
                players: game.players,
                playerCount: (game.players as P[]).filter(pl => !pl.isAI).length,
                actionHistory: [],
              });
            }
            if (game.players.length < 2) {
              activeNotifications.delete(gameId);
              await PokerSocketEmitter.emitStateUpdate(game);
              continue;
            }
          }
        }
      }

      const durationSec = item.durationSeconds ?? POKER_GAME_CONFIG.AUTO_LOCK_DELAY_SECONDS;

      await PokerSocketEmitter.emitNotification({
        notificationType: 'game_starting',
        category: 'info',
        countdownSeconds: durationSec,
      });

      await new Promise<void>(resolve => {
        resolvePromise = resolve;
        timeoutId = setTimeout(() => {
          if (!cancelled) {
            resolve();
          }
        }, durationSec * 1000);
      });

      activeNotifications.delete(gameId);

      // If cancelled, skip the game lock scheduling and continue to next notification
      if (cancelled) {
        console.log('[NQM] countdown cancelled, skipping lock');
        continue;
      }

      // Check if new items were added to queue during countdown (player joined/left)
      // If so, skip scheduling lock - a new game_starting will handle it
      if (queue.length > 0) {
        console.log(`[NQM] queue has ${queue.length} items after countdown, skipping lock`);
        continue;
      }

      console.log('[NQM] countdown complete, scheduling lock');
      const { PokerGame } = await import('../../models/poker-game');
      const game = await PokerGame.findById(gameId);

      if (game && !game.locked) {
        // Schedule game to lock immediately (countdown already completed)
        const lockTime = new Date(Date.now() + 100); // Lock almost immediately
        game.lockTime = lockTime;
        await game.save();
        scheduleGameLock(gameId, lockTime);
        console.log('[NQM] scheduleGameLock called');
      } else {
        console.log(`[NQM] lock skipped: game=${!!game} locked=${game?.locked}`);
      }

    }
  }

  processingGames.delete(gameId);

  // Clean up empty queue
  if (queue.length === 0) {
    gameQueues.delete(gameId);
  }
}

export function clearQueue(gameId: string): void {
  const activeNotification = activeNotifications.get(gameId);
  if (activeNotification?.cancelFn) {
    activeNotification.cancelFn();
  }

  gameQueues.delete(gameId);
  processingGames.delete(gameId);
  activeNotifications.delete(gameId);
}

