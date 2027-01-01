import { PokerGame } from '@/app/games/poker/lib/models/poker-game';
import type { Player } from '@/app/games/poker/lib/definitions/poker';
import { GameActionType } from '@/app/games/poker/lib/definitions/game-actions';
import { validatePlayerExists } from '@/app/games/poker/lib/utils/player-helpers';
import { withRetry } from '@/app/games/lib/utils/retry';
import { POKER_RETRY_CONFIG } from '@/app/games/poker/lib/config/poker-constants';

// Exported so it can be accessed directly for optimization
export const activeTimers = new Map<string, NodeJS.Timeout>();

export async function startActionTimer(
  gameId: string,
  duration: number = 10,
  actionType: GameActionType,
  targetPlayerId?: string,
  existingGame?: { players: Player[]; actionTimer?: { currentActionIndex?: number } | null }
) {
  const game = existingGame ?? await PokerGame.findById(gameId);
  if (!game) throw new Error('Game not found');

  const totalActions = 1 + game.players.length;
  const currentActionIndex = game.actionTimer?.currentActionIndex ?? 0;

  const startTime = new Date();

  const targetPlayer = targetPlayerId
    ? game.players.find((p: Player) => p.id === targetPlayerId)
    : null;
  const defaultAction = targetPlayer?.isAway ? 'fold' : undefined;

  // Use atomic update to avoid version conflicts
  const updatedGame = await PokerGame.findByIdAndUpdate(
    gameId,
    {
      $set: {
        actionTimer: {
          startTime,
          duration,
          currentActionIndex,
          totalActions,
          actionType,
          targetPlayerId,
          isPaused: false,
          selectedAction: defaultAction,
        }
      }
    },
    {
      new: true,
      runValidators: true
    }
  );

  if (!updatedGame) throw new Error('Failed to start timer');

  const existingTimer = activeTimers.get(gameId);
  if (existingTimer) {
    clearTimeout(existingTimer);
    activeTimers.delete(gameId);
  }

  // Schedule auto-execution and store reference BEFORE emitting so a cancel
  // that arrives during the emit await can't miss the timer ref
  const timerId = setTimeout(async () => {
    try {
      await Promise.race([
        executeScheduledAction(gameId),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Timer execution timed out')), 30000)),
      ]);
      activeTimers.delete(gameId);
    } catch (error) {
      console.error('[Timer] Error executing scheduled action:', error);
      activeTimers.delete(gameId);
    }
  }, duration * 1000);

  activeTimers.set(gameId, timerId);

  const { PokerSocketEmitter } = await import('@/app/games/lib/utils/socket-helper');
  await PokerSocketEmitter.emitTimerStarted({
    startTime: startTime.toISOString(),
    duration,
    currentActionIndex,
    totalActions,
    actionType,
    targetPlayerId,
  });

  return updatedGame.toObject();
}

async function executeScheduledAction(gameId: string) {

  const game = await PokerGame.findById(gameId);
  if (!game || !game.actionTimer || game.actionTimer.isPaused) {
    return;
  }

  if (game.stage >= 4) {
    return;
  }

  const { actionType, targetPlayerId, currentActionIndex } = game.actionTimer;

  // Check if timer has actually expired (prevents double execution)
  const elapsed = Date.now() - game.actionTimer.startTime.getTime();
  const expectedDuration = game.actionTimer.duration * 1000;


  if (elapsed < expectedDuration - 100) {
    console.warn(`[Timer] Early fire for game ${gameId}: elapsed=${elapsed}ms expected=${expectedDuration}ms — skipping`);
    return;
  }


  // Verify targetPlayerId is still the current player — game may have advanced since timer started
  if (targetPlayerId) {
    if (game.currentPlayerIndex < 0 || game.currentPlayerIndex >= game.players.length) {
      console.warn('[Timer] currentPlayerIndex out of bounds at expiry, skipping execution');
      return;
    }
    if (game.players[game.currentPlayerIndex].id !== targetPlayerId) {
      return;
    }
  }

  if (actionType === GameActionType.PLAYER_BET && targetPlayerId) {
    try {
      const playerIndex = validatePlayerExists(game.players, targetPlayerId);

      const { calculateCurrentBet } = await import('@/app/games/poker/lib/utils/betting-helpers');
      const currentBet = calculateCurrentBet(game.playerBets, playerIndex, game.players);

      const defaultAction = currentBet === 0 ? 'check' : 'call';
      const player = game.players[playerIndex];
      const selectedAction = player?.isAway ? 'fold' : (game.actionTimer.selectedAction || defaultAction);
      const selectedBetAmount = game.actionTimer.selectedBetAmount;

      const actionToExecute = selectedAction;

      // Atomically claim this timer execution: clear the timer only if it still matches
      // the currentActionIndex we read above. If a manual action already cleared or
      // replaced the timer, findOneAndUpdate returns null and we bail out.
      const claimed = await PokerGame.findOneAndUpdate(
        { _id: gameId, 'actionTimer.currentActionIndex': currentActionIndex },
        { $unset: { actionTimer: '' } },
        { new: false }
      );
      if (!claimed) return;

      let betAmount: number;

      const { fold, placeBet } = await import('../actions/poker-game-controller');

      // placeBet() calls finalizeActionAndContinue() which emits a full state update —
      // no additional emitGameActionResults needed for timer-triggered actions.
      switch (actionToExecute) {
        case 'fold':
          await fold(gameId, targetPlayerId, true);
          break;
        case 'call':
          betAmount = selectedBetAmount !== undefined ? selectedBetAmount : currentBet;
          await placeBet(gameId, targetPlayerId, betAmount, true);
          break;
        case 'check':
          await placeBet(gameId, targetPlayerId, 0, true);
          break;
        case 'bet':
          betAmount = selectedBetAmount !== undefined ? selectedBetAmount : 1;
          await placeBet(gameId, targetPlayerId, betAmount, true);
          break;
        case 'raise':
          betAmount = selectedBetAmount !== undefined ? selectedBetAmount : (currentBet + 1);
          await placeBet(gameId, targetPlayerId, betAmount, true);
          break;
        default:
          betAmount = selectedBetAmount !== undefined ? selectedBetAmount : 1;
          await placeBet(gameId, targetPlayerId, betAmount, true);
      }

      // Note: placeBet() already handles starting the next timer internally
    } catch (betError: unknown) {
      console.error('[Poker] Failed to execute auto-action:', betError instanceof Error ? betError.message : betError);
    }
  }
}

export async function clearActionTimer(gameId: string) {
  const existingTimer = activeTimers.get(gameId);
  if (existingTimer) {
    clearTimeout(existingTimer);
    activeTimers.delete(gameId);
  }

  const updatedGame = await PokerGame.findByIdAndUpdate(
    gameId,
    { $unset: { actionTimer: "" } },
    { new: true }
  );

  if (!updatedGame) throw new Error('Game not found');

  const { PokerSocketEmitter } = await import('@/app/games/lib/utils/socket-helper');
  await PokerSocketEmitter.emitTimerCleared();

  return updatedGame.toObject();
}

export async function pauseActionTimer(gameId: string) {
  return withRetry(async () => {
    const game = await PokerGame.findById(gameId);
    if (!game || !game.actionTimer) throw new Error('No active timer');

    const elapsed = (Date.now() - game.actionTimer.startTime.getTime()) / 1000;
    const remainingSeconds = Math.max(0, game.actionTimer.duration - elapsed);

    game.actionTimer.isPaused = true;
    await game.save();

    const { PokerSocketEmitter } = await import('@/app/games/lib/utils/socket-helper');
    await PokerSocketEmitter.emitTimerPaused({
      pausedAt: new Date().toISOString(),
      remainingSeconds,
    });

    return game.toObject();
  }, POKER_RETRY_CONFIG);
}

export async function resumeActionTimer(gameId: string) {
  return withRetry(async () => {
    const game = await PokerGame.findById(gameId);
    if (!game || !game.actionTimer || !game.actionTimer.isPaused) {
      throw new Error('No paused timer');
    }

    const elapsed = (Date.now() - game.actionTimer.startTime.getTime()) / 1000;
    const remainingSeconds = Math.max(0, game.actionTimer.duration - elapsed);

    // Capture resume time once so startTime, emit, and setTimeout all use the same epoch
    const resumeTime = new Date();

    game.actionTimer.startTime = resumeTime;
    game.actionTimer.duration = remainingSeconds;
    game.actionTimer.isPaused = false;
    await game.save();

    const existingTimer = activeTimers.get(gameId);
    if (existingTimer) {
      clearTimeout(existingTimer);
      activeTimers.delete(gameId);
    }

    // Schedule and store BEFORE emitting so a concurrent cancel can't miss the ref
    const timerId = setTimeout(async () => {
      try {
        await Promise.race([
          executeScheduledAction(gameId),
          new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Timer execution timed out')), 30000)),
        ]);
        activeTimers.delete(gameId);
      } catch (error) {
        console.error('[Timer] Error executing scheduled action after resume:', error);
        activeTimers.delete(gameId);
      }
    }, remainingSeconds * 1000);

    activeTimers.set(gameId, timerId);

    const { PokerSocketEmitter } = await import('@/app/games/lib/utils/socket-helper');
    await PokerSocketEmitter.emitTimerResumed({
      resumedAt: resumeTime.toISOString(),
      duration: remainingSeconds,
      currentActionIndex: game.actionTimer.currentActionIndex,
      totalActions: game.actionTimer.totalActions,
      actionType: game.actionTimer.actionType,
      targetPlayerId: game.actionTimer.targetPlayerId,
    });

    return game.toObject();
  }, POKER_RETRY_CONFIG);
}

export async function restoreActiveTimers(): Promise<void> {
  try {
    const { connectToDatabase } = await import('@/app/lib/mongoose');
    await connectToDatabase();
    const games = await PokerGame.find({ 'actionTimer': { $exists: true } });
    const now = Date.now();
    let restored = 0;
    for (const game of games) {
      const timer = game.actionTimer;
      if (!timer || timer.isPaused) continue;
      const gameId = game._id.toString();
      if (activeTimers.has(gameId)) continue; // already scheduled
      const elapsed = now - timer.startTime.getTime();
      const delay = Math.max(0, timer.duration * 1000 - elapsed);
      const timerId = setTimeout(async () => {
        try {
          await Promise.race([
            executeScheduledAction(gameId),
            new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Timer execution timed out')), 30000)),
          ]);
          activeTimers.delete(gameId);
        } catch (error) {
          console.error('[Timer] Error executing restored scheduled action:', error);
          activeTimers.delete(gameId);
        }
      }, delay);
      activeTimers.set(gameId, timerId);
      restored++;
    }
    if (restored > 0) console.log(`[Timer] Restored ${restored} active timer(s) after restart`);
  } catch (error) {
    console.error('[Timer] Failed to restore active timers:', error);
  }
}

export async function setTurnTimerAction(
  gameId: string,
  playerId: string,
  action: 'fold' | 'call' | 'check' | 'bet' | 'raise',
  betAmount?: number
) {
  // Verify the game and player still exist — if either has gone away (round reset,
  // player left) this call is a stale race; return silently instead of throwing.
  const game = await PokerGame.findById(gameId);
  if (!game) return null;
  const playerInGame = game.players.some((p: { id: string }) => p.id === playerId);
  if (!playerInGame) return null;

  const updateObj: Record<string, unknown> = {
    'actionTimer.selectedAction': action
  };

  if (betAmount !== undefined) {
    updateObj['actionTimer.selectedBetAmount'] = betAmount;
  }

  const updatedGame = await PokerGame.findOneAndUpdate(
    {
      _id: gameId,
      actionTimer: { $exists: true }
    },
    {
      $set: updateObj
    },
    {
      new: true,
      runValidators: true
    }
  );

  if (!updatedGame) {
    // Timer might have been cleared or doesn't exist
    return game.toObject();
  }

  return updatedGame.toObject();
}
