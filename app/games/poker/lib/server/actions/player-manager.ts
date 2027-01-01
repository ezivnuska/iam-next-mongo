import { PokerGame, type PokerGameDocument } from '@/app/games/poker/lib/models/poker-game';
import { PokerBalance } from '@/app/games/poker/lib/models/poker-balance';
import { withRetry } from '@/app/games/lib/utils/retry';
import type { Player } from '@/app/games/poker/lib/definitions/poker';
import { POKER_GAME_CONFIG, POKER_RETRY_CONFIG } from '@/app/games/poker/lib/config/poker-constants';
import { PokerSocketEmitter } from '@/app/games/lib/utils/socket-helper';
import { initializeDeck } from '../flow/poker-dealer';
import { clearActionTimer } from '../timers/poker-timer-controller';
import {
  logPlayerJoinAction,
  logPlayerLeftAction
} from '@/app/games/poker/lib/utils/action-history-helpers';
import { getPlayerBalanceOrDefault } from './balance-manager';

export async function addPlayer(
  gameId: string,
  user: { id: string; username: string },
  options: { skipLockTimeReset?: boolean } = {}
) {
  const { isGuestId } = await import('@/app/games/poker/lib/utils/guest-utils');
  const isGuest = isGuestId(user.id);

  // Get player's chip count (handles guests, migration, and validation)
  const playerChipCount = await getPlayerBalanceOrDefault(user.id, isGuest);

  // Retry logic for version conflicts
  return withRetry(async () => {
    const game = await PokerGame.findById(gameId);
    if (!game) throw new Error('Game not found');

    // Check if game is locked - if so, add to queue instead
    if (game.locked) {
      // If the game is stuck (locked with <2 players — safety-reset timer was lost after a
      // server restart), kick a recovery regardless of whether this player is new or already
      // queued, so the queue eventually gets processed.
      if (game.players.length < 2) {
        console.log('[addPlayer] stuck game (locked, <2 players) — scheduling recovery');
        setTimeout(async () => {
          try {
            const freshGame = await PokerGame.findById(gameId);
            if (!freshGame?.locked) {
              console.log('[addPlayer] recovery: game already unlocked, skipping');
              return;
            }
            console.log('[addPlayer] running resetGameForNextRound for stuck game');
            const { StageManager } = await import('../flow/stage-manager');
            await StageManager.resetGameForNextRound(freshGame);
          } catch (e) {
            console.error('[addPlayer] stuck-game recovery failed:', e);
          }
        }, 50);
      }

      // Check if player already in queue
      const alreadyQueued = game.queuedPlayers?.some((p: { id: string }) => p.id === user.id);
      if (alreadyQueued) {
        return game.toObject();
      }

      // Check if player already in game
      const alreadyIn = game.players.some((p: Player) => p.id === user.id);
      if (alreadyIn) {
        return game.toObject();
      }

      // Add to queue
      if (!game.queuedPlayers) {
        game.queuedPlayers = [];
      }
      game.queuedPlayers.push({ id: user.id, username: user.username });
      game.markModified('queuedPlayers');
      await game.save();

      // Emit notification to player that they've been queued
      await PokerSocketEmitter.emitNotification({
        notificationType: 'player_queued',
        category: 'info',
        playerId: user.id,
        playerName: user.username,
      });

      return game.toObject();
    }

    // Check if game is full (max players)
    if (game.players.length >= POKER_GAME_CONFIG.MAX_PLAYERS) {
      throw new Error(`Game is full - maximum ${POKER_GAME_CONFIG.MAX_PLAYERS} players allowed`);
    }

    // Check if player already in game by ID (may have been added in a previous retry)
    const alreadyIn = game.players.some((p: Player) => p.id === user.id);
    if (alreadyIn) return game.toObject();

    if (isGuest) {
      const usernameTaken = game.players.some(
        (p: Player) => !p.isAI && p.username.toLowerCase() === user.username.toLowerCase()
      );
      if (usernameTaken) throw new Error(`Username "${user.username}" is already taken`);
    }

    // Add player before AI so the AI always renders last
    const aiIndex = game.players.findIndex((p: Player) => p.isAI);
    const newPlayer = { id: user.id, username: user.username, hand: [], chipCount: playerChipCount, isGuest };
    if (aiIndex !== -1) {
      game.players.splice(aiIndex, 0, newPlayer);
    } else {
      game.players.push(newPlayer);
    }

    // If 2+ humans are now present, remove the AI in the same atomic save so the
    // game can never enter an in-between state with 2 humans + AI.
    const humanCountAfterAdd = game.players.filter((p: Player) => !p.isAI).length;
    if (humanCountAfterAdd >= 2) {
      const currentAiIndex = game.players.findIndex((p: Player) => p.isAI);
      if (currentAiIndex !== -1) {
        game.players.splice(currentAiIndex, 1);
      }
    }

    // Explicitly mark players array as modified for Mongoose
    game.markModified('players');

    // Set lockTime before save so it's included in the single write
    // SKIP when adding queued players (they shouldn't reset the existing countdown)
    if (game.players.length >= 2 && !game.locked && !options.skipLockTimeReset) {
      game.lockTime = new Date(Date.now() + POKER_GAME_CONFIG.AUTO_LOCK_DELAY_MS);
      game.markModified('lockTime');
    }

    await game.save();
    return game.toObject();
  }, POKER_RETRY_CONFIG);
}

export async function processQueuedPlayers(gameId: string): Promise<void> {
  const game = await PokerGame.findById(gameId);
  if (!game) {
    console.error('[ProcessQueuedPlayers] Game not found');
    return;
  }

  if (!game.queuedPlayers || game.queuedPlayers.length === 0) {
    return;
  }

  if (game.locked) {
    console.warn('[ProcessQueuedPlayers] Game is still locked, cannot process queue');
    return;
  }

  const queuedPlayersList = [...game.queuedPlayers];
  const playersToAdd: Array<{ id: string; username: string }> = [];

  const availableSlots = POKER_GAME_CONFIG.MAX_PLAYERS - game.players.length;

  for (let i = 0; i < Math.min(queuedPlayersList.length, availableSlots); i++) {
    playersToAdd.push(queuedPlayersList[i]);
  }

  if (playersToAdd.length === 0) {
    return;
  }

  // IMPORTANT: Skip lockTime reset so the existing game start countdown isn't reset
  for (const queuedPlayer of playersToAdd) {
    try {
      const result = await handlePlayerJoin(
        gameId,
        queuedPlayer.id,
        queuedPlayer.username,
        { skipLockTimeReset: true } // Don't reset the countdown when adding queued players
      );
      if (!result.success) {
        console.error(`[ProcessQueuedPlayers] Failed to add ${queuedPlayer.username}:`, result.error);
      }
    } catch (error: unknown) {
      console.error(`[ProcessQueuedPlayers] Error adding ${queuedPlayer.username}:`, error instanceof Error ? error.message : error);
    }
  }

  const freshGame = await PokerGame.findById(gameId);
  if (freshGame && freshGame.queuedPlayers) {
    freshGame.queuedPlayers = freshGame.queuedPlayers.filter(
      (qp: { id: string }) => !playersToAdd.some(p => p.id === qp.id)
    );
    freshGame.markModified('queuedPlayers');
    await freshGame.save();
  }
}

export async function handlePlayerJoin(
  gameId: string,
  userId: string,
  username: string,
  options: { skipLockTimeReset?: boolean } = {}
): Promise<{ success: boolean; gameState: unknown; error?: string }> {
  try {
    const gameState = await addPlayer(gameId, {
      id: userId,
      username: username || 'Guest',
    }, options);

    // Manage AI: add immediately on first human join, remove on second human join
    const humanCount = (gameState.players as Player[]).filter((p: Player) => !p.isAI).length;
    const hasAI = (gameState.players as Player[]).some((p: Player) => p.isAI);

    if (humanCount === 1 && !hasAI) {
      const { addAIPlayerToGame } = await import('../ai/ai-player-manager');
      await addAIPlayerToGame(gameId);
    } else if (humanCount >= 2 && hasAI) {
      const { removeAIPlayerFromGame } = await import('../ai/ai-player-manager');
      await removeAIPlayerFromGame(gameId);
    }

    // Fetch fresh state after AI management — includes updated players and lockTime
    const updatedGame = await PokerGame.findById(gameId);
    if (updatedGame) {
      logPlayerJoinAction(updatedGame, userId, username || 'Guest');
      await updatedGame.save();
    }

    const { serializeGame } = await import('@/app/games/lib/utils/game-serialization');
    const serializedState = serializeGame(updatedGame);

    // Use serialized (plain-object) players — spreading Mongoose subdocuments is unreliable
    // and would leave id/username/chipCount blank on the client.
    const joinedPlayer = serializedState.players.find(p => p.id === userId);

    await PokerSocketEmitter.emitPlayerJoined({
      player: joinedPlayer ?? { id: userId, username: username || 'Guest', chipCount: 0, hand: [] },
      players: serializedState.players,
      playerCount: serializedState.players.length,
      lockTime: serializedState.lockTime,
      actionHistory: serializedState.actionHistory || [],
    });

    console.log(`[HandlePlayerJoin] playerCount=${updatedGame?.players.length} locked=${updatedGame?.locked} skipLockTimeReset=${options.skipLockTimeReset}`);
    // Only start the game-starting countdown on a direct join (not when processing the queue —
    // resetGameForNextRound calls queueGameStartingNotification itself after all queued players
    // have been added, so triggering it here too would cause a double countdown).
    if (!options.skipLockTimeReset && updatedGame && updatedGame.players.length >= 2 && !updatedGame.locked) {
      console.log('[HandlePlayerJoin] → queueGameStartingNotification');
      const { queueGameStartingNotification } = await import('../notifications/notification-queue-manager');
      await queueGameStartingNotification(gameId);
    }

    return { success: true, gameState: serializedState };
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Failed to join game';
    console.error('[HandlePlayerJoin] Error:', errorMessage);
    return { success: false, gameState: null, error: errorMessage };
  }
}

export async function handlePlayerLeave(
  gameId: string,
  userId: string
): Promise<{ success: boolean; gameState: unknown; error?: string }> {
  try {
    const gameBefore = await PokerGame.findById(gameId);
    if (!gameBefore) {
      return { success: false, gameState: null, error: 'Game not found' };
    }

    const wasCurrentPlayer = gameBefore.locked && !gameBefore.winner &&
      gameBefore.players[gameBefore.currentPlayerIndex]?.id === userId;

    const hadTimer = !!gameBefore.actionTimer;

    const player = gameBefore.players.find((p: Player) => p.id === userId);
    if (!player) {
      return { success: false, gameState: null, error: 'Player not found in game' };
    }

    const gameState = await removePlayer(gameId, {
      id: userId,
      username: player.username,
    });

    // If timer was cleared due to insufficient players, notify clients
    if (hadTimer && !gameState.actionTimer && gameState.players.length < 2) {
      await PokerSocketEmitter.emitTimerCleared();
    }

    const { serializeGame } = await import('@/app/games/lib/utils/game-serialization');
    const serializedState = serializeGame(gameState);

    await PokerSocketEmitter.emitPlayerLeft({
      playerId: userId,
      players: gameState.players,
      playerCount: gameState.players.length,
      gameReset: gameState.players.length === 0, // Game resets only if ALL players left
      actionHistory: gameState.actionHistory || [],
    });

    if (gameState.players.length > 0) {
      await PokerSocketEmitter.emitDealerButtonMoved({
        dealerButtonPosition: gameState.dealerButtonPosition,
      });
    }

    // Send full state update when < 2 players remain to sync hands, cards, etc.
    if (gameState.players.length < 2) {
      await PokerSocketEmitter.emitStateUpdate(gameState);
      // Mid-round: trigger early completion so the remaining player wins the pot.
      if (gameState.locked && gameState.players.length === 1) {
        const { checkEarlyCompletion } = await import('../flow/step-manager');
        const { onBettingCycleComplete } = await import('../flow/step-orchestrator');
        const shouldEnd = await checkEarlyCompletion(gameId);
        if (shouldEnd) {
          await clearActionTimer(gameId);
          await onBettingCycleComplete(gameId);
        }
      }
    } else if (!gameState.locked) {
      // Unlocked: reset the game starting timer (don't do this mid-hand)
      const { resetGameStartingOnPlayerLeave } = await import('../notifications/notification-queue-manager');
      await resetGameStartingOnPlayerLeave(gameId);
    } else {
      // Locked (mid-hand): check if the departure leaves only one unfolded player
      const { checkEarlyCompletion } = await import('../flow/step-manager');
      const { onBettingCycleComplete } = await import('../flow/step-orchestrator');
      const shouldEnd = await checkEarlyCompletion(gameId);
      if (shouldEnd) {
        await clearActionTimer(gameId);
        await onBettingCycleComplete(gameId);
      } else if (wasCurrentPlayer && gameState.players.length >= 2) {
        // The active player left — their timer is now stale. Clear it and start one for the
        // new current player so the round doesn't hang.
        await clearActionTimer(gameId);
        const nextPlayer = gameState.players[gameState.currentPlayerIndex];
        if (nextPlayer && !nextPlayer.isAllIn && !nextPlayer.folded) {
          const { startActionTimer } = await import('../timers/poker-timer-controller');
          const { POKER_TIMERS } = await import('../../config/poker-constants');
          const { GameActionType } = await import('../../definitions/game-actions');
          await startActionTimer(gameId, POKER_TIMERS.ACTION_DURATION_SECONDS, GameActionType.PLAYER_BET, nextPlayer.id, gameState);
          if (nextPlayer.isAI) {
            const { executeAIActionIfReady } = await import('../ai/ai-player-manager');
            executeAIActionIfReady(gameId).catch(() => {});
          }
        }
        await PokerSocketEmitter.emitStateUpdate(gameState);
      } else {
        await PokerSocketEmitter.emitStateUpdate(gameState);
      }
    }

    // Between rounds: ensure the AI is present for any remaining human.
    // Mid-round AI management is deferred to the round reset via resetSingletonGame.
    if (!gameState.locked && !gameState.winner) {
      const remainingHumans = (gameState.players as Player[]).filter((p: Player) => !p.isAI);
      if (remainingHumans.length === 1) {
        const { autoManageAIPlayer } = await import('../ai/ai-player-manager');
        await autoManageAIPlayer(gameId);
        const freshGame = await PokerGame.findById(gameId);
        if (freshGame) {
          await PokerSocketEmitter.emitStateUpdate(freshGame);
        }
      }
    }

    return { success: true, gameState: serializedState };
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Failed to leave game';
    console.error('[HandlePlayerLeave] Error:', errorMessage);
    return { success: false, gameState: null, error: errorMessage };
  }
}

export async function setPlayerPresence(
  gameId: string,
  userId: string,
  isAway: boolean
): Promise<void> {
  const game = await PokerGame.findById(gameId);
  if (!game) {
    throw new Error('Game not found');
  }

  // 'guest-pending' is a client-side placeholder that is never a real player ID.
  // Any socket registered with this string bypasses JWT (it starts with 'guest-'),
  // so accepting it here would let an attacker mark any single guest as away.
  if (userId.startsWith('guest-pending')) {
    return;
  }

  let playerIndex = game.players.findIndex((p: Player) => p.id === userId);

  if (playerIndex === -1) {
    // Player not in game - this is common and not an error
    // Happens when: player left, was removed during reset, or timing issues
    return; // Silent no-op
  }

  const actualPlayerId = game.players[playerIndex].id;

  // Use atomic update to avoid race conditions with concurrent operations
  await PokerGame.findOneAndUpdate(
    {
      _id: gameId,
      [`players.${playerIndex}.id`]: actualPlayerId  // Ensure we're updating the right player
    },
    {
      $set: { [`players.${playerIndex}.isAway`]: isAway }
    },
    {
      runValidators: true
    }
  );

  await PokerSocketEmitter.emitPlayerPresenceUpdated({
    playerId: actualPlayerId,
    isAway,
  });

  // If the only human just went away, cancel any active game-start countdown
  // so the game doesn't start without a present human player.
  if (isAway && !game.locked) {
    const humanPlayers = game.players.filter((p: Player) => !p.isAI);
    if (humanPlayers.length === 1 && humanPlayers[0].id === actualPlayerId) {
      const { resetGameStartingOnPlayerLeave } = await import('../notifications/notification-queue-manager');
      await resetGameStartingOnPlayerLeave(gameId);
    }
  }
}

function removePlayerFromGame(
  game: PokerGameDocument,
  userId: string
): {
  leavingPlayer: Player | undefined;
  wasCurrentPlayer: boolean;
  leavingPlayerIndex: number;
  wasDealer: boolean;
} {
  const leavingPlayer = game.players.find((p: Player) => p.id === userId);
  const wasCurrentPlayer = game.players[game.currentPlayerIndex]?.id === userId;
  const leavingPlayerIndex = game.players.findIndex((p: Player) => p.id === userId);
  const wasDealer = (game.dealerButtonPosition || 0) === leavingPlayerIndex;

  game.players = game.players.filter((p: Player) => p.id !== userId);
  game.markModified('players');

  return { leavingPlayer, wasCurrentPlayer, leavingPlayerIndex, wasDealer };
}

function adjustDealerButtonPosition(
  game: PokerGameDocument,
  leavingPlayerIndex: number,
  wasDealer: boolean
): void {
  if (game.players.length === 0) {
    // No players left, reset to 0
    game.dealerButtonPosition = 0;
  } else {
    const currentDealerPosition = game.dealerButtonPosition || 0;

    if (wasDealer) {
      // Dealer left - button stays at same index (which is now the next player)
      // But need to wrap if at end
      game.dealerButtonPosition = leavingPlayerIndex % game.players.length;
    } else if (leavingPlayerIndex < currentDealerPosition) {
      // Player before dealer left - decrement dealer position
      game.dealerButtonPosition = currentDealerPosition - 1;
    }
    // If player after dealer left, no adjustment needed
  }

  game.markModified('dealerButtonPosition');
}

async function manageLockTimerAfterRemoval(game: PokerGameDocument, gameId: string): Promise<void> {
  // Count human players (AI player doesn't count toward game start requirements)
  const humanCount = game.players.filter((p: Player) => !p.isAI).length;

  if (humanCount < 2) {
    // Cancel lock timer if human player count drops below 2
    const { cancelGameLock } = await import('../locking/game-lock-manager');
    cancelGameLock(gameId);
    game.lockTime = undefined;
    // Note: lockTime cleared on the in-memory doc; persisted by the caller's game.save()

    // CRITICAL: Clear the notification queue and cancel any active notification
    const { clearQueue } = await import('../notifications/notification-queue-manager');
    clearQueue(gameId);
    await PokerSocketEmitter.emitNotificationCanceled();
  } else if (humanCount >= 2 && !game.locked) {
    // Reset lockTime flag if 2+ human players remain
    const lockTime = new Date(Date.now() + POKER_GAME_CONFIG.AUTO_LOCK_DELAY_MS);
    game.lockTime = lockTime;
    // Note: lockTime set on the in-memory doc; persisted by the caller's game.save()
  }
}

function adjustCurrentPlayerIndex(
  game: PokerGameDocument,
  wasCurrentPlayer: boolean,
  leavingPlayerIndex: number
): void {
  if (wasCurrentPlayer && game.players.length >= 2 && game.locked) {
    // Find next active player
    let nextIndex = leavingPlayerIndex % game.players.length;
    let attempts = 0;
    let found = false;

    while (attempts < game.players.length) {
      const candidate = game.players[nextIndex];
      if (!candidate.isAllIn && !candidate.folded) {
        game.currentPlayerIndex = nextIndex;
        game.markModified('currentPlayerIndex');
        found = true;
        break;
      }
      nextIndex = (nextIndex + 1) % game.players.length;
      attempts++;
    }

    if (!found) {
      // All remaining players are all-in or folded — set -1 so turn-handler guards
      // (which check !currentPlayer) treat this as no active turn, consistent with
      // the all-in runout convention. Early completion will end the round.
      game.currentPlayerIndex = -1;
      game.markModified('currentPlayerIndex');
    }
  } else if (leavingPlayerIndex < game.currentPlayerIndex) {
    // If leaving player was before current player, adjust index
    game.currentPlayerIndex = game.currentPlayerIndex - 1;
    game.markModified('currentPlayerIndex');
  }

  // Clamp to valid range — covers the case where wasCurrentPlayer=true and locked=false
  // (neither branch above fires) and the leaving player was at the last slot.
  if (game.players.length > 0 && game.currentPlayerIndex >= game.players.length) {
    game.currentPlayerIndex = 0;
    game.markModified('currentPlayerIndex');
  }
}

async function resetGameForSinglePlayer(game: PokerGameDocument, gameId: string): Promise<void> {
  game.locked = false;
  game.lockTime = undefined;
  game.winner = undefined;
  game.pot = [];
  game.pots = [];
  game.stage = 0;
  game.currentPlayerIndex = 0;
  game.playerBets = [];
  game.communalCards = [];
  game.actionTimer = undefined;
  game.stages = [];

  // Reset dealer button to the remaining player's position (0)
  // This ensures the AI player has the dealer button when all humans leave
  game.dealerButtonPosition = 0;

  // Clear remaining player's hand and reset deck
  const remainingPlayer = game.players[0];
  remainingPlayer.hand = [];
  game.deck = initializeDeck();

  // Reset AI player's chip count to default if they're the only player left
  if (remainingPlayer.isAI) {
    remainingPlayer.chipCount = POKER_GAME_CONFIG.DEFAULT_STARTING_CHIPS;

    // Update the AI player's balance in the database
    await PokerBalance.findOneAndUpdate(
      { userId: remainingPlayer.id },
      { chipCount: POKER_GAME_CONFIG.DEFAULT_STARTING_CHIPS },
      { upsert: true }
    );
  }

  // Mark modified for Mongoose (explicitly mark all reset fields)
  game.markModified('winner');
  game.markModified('locked');
  game.markModified('pot');
  game.markModified('pots');
  game.markModified('stage');
  game.markModified('currentPlayerIndex');
  game.markModified('playerBets');
  game.markModified('communalCards');
  game.markModified('stages');
  game.markModified('players.0.hand');
  game.markModified('players');
  game.markModified('deck');
  game.markModified('dealerButtonPosition');

  // Clear any running server-side timers
  try {
    await clearActionTimer(gameId);
  } catch (timerError) {
    console.error('[RemovePlayer] Failed to clear timer:', timerError);
  }
}

export async function removePlayer(
  gameId: string,
  user: { id: string; username: string }
): Promise<PokerGameDocument> {
  // Retry logic for version conflicts
  return withRetry(async () => {
    const game = await PokerGame.findById(gameId);
    if (!game) throw new Error('Game not found');

    // Quick exit if player not in game
    const isPlayer = game.players.some((p: Player) => p.id === user.id);
    if (!isPlayer) return game.toObject();

    // STEP 1: Remove player from game and track context (in-memory only)
    const { leavingPlayer, wasCurrentPlayer, leavingPlayerIndex, wasDealer } = removePlayerFromGame(game, user.id);

    // STEP 2: Manage lock timer based on updated player count
    await manageLockTimerAfterRemoval(game, gameId);

    // STEP 3: Adjust current player index if needed
    adjustCurrentPlayerIndex(game, wasCurrentPlayer, leavingPlayerIndex);

    // STEP 4: Adjust dealer button position if needed
    adjustDealerButtonPosition(game, leavingPlayerIndex, wasDealer);

    // STEP 5: Reset game state if only one player remains and game is between rounds.
    // When locked (mid-round), skip the immediate reset — handlePlayerLeave triggers
    // early completion so the remaining player wins the pot via the normal winner flow.
    // Skip during winner declaration — the safety timer handles post-round cleanup.
    if (game.players.length === 1 && !game.winner && !game.locked) {
      await resetGameForSinglePlayer(game, gameId);
    }

    // STEP 6: Log action history
    if (leavingPlayer) {
      logPlayerLeftAction(game, user.id, leavingPlayer.username);
    }

    // Single save: player removal, index adjustments, and history all go out together,
    // so no reader ever sees the removed player alongside stale indices.
    await game.save();

    // Return fresh game state
    const finalGame = await PokerGame.findById(gameId);
    return (finalGame ?? game) as PokerGameDocument;
  }, POKER_RETRY_CONFIG);
}
