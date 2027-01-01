import { PokerGame } from '@/app/games/poker/lib/models/poker-game';
import { initializeBets } from '@/app/games/poker/lib/utils/betting-helpers';
import { ActionHistoryType } from '@/app/games/poker/lib/definitions/action-history';
import { randomBytes } from 'crypto';
import { PokerSocketEmitter } from '@/app/games/lib/utils/socket-helper';
import { withRetry } from '@/app/games/lib/utils/retry';
import { POKER_RETRY_CONFIG } from '@/app/games/poker/lib/config/poker-constants';

export async function lockGameInternal(gameId: string) {

  return await withRetry(async () => {
    const lockResult = await PokerGame.findOneAndUpdate(
      { _id: gameId, processing: false },
      { processing: true },
      { new: false, lean: true }
    );

    if (!lockResult) {
      const existingGame = await PokerGame.findById(gameId).lean();
      if (!existingGame) {
        throw new Error('Game not found');
      }
      throw new Error('Game is currently being processed');
    }

    await new Promise(resolve => setTimeout(resolve, 10));

    const game = await PokerGame.findById(gameId);
    if (!game) throw new Error('Game not found after lock acquisition');

    try {
      if (game.locked) {
        game.processing = false;
        await game.save();
        return { success: true, message: 'Game already locked' };
      }

      // Check if there are at least 2 players
      // Handle gracefully by releasing lock and returning early (player may have left during countdown)
      if (game.players.length < 2) {
        game.processing = false;
        game.lockTime = undefined; // Clear lock time
        await game.save();

        await PokerSocketEmitter.emitStateUpdate(game);

        return { success: false, message: 'Insufficient players to start game' };
      }

      game.lockTime = undefined;
      game.locked = true;
      game.lockedAt = new Date();
      game.stage = 0; // Preflop
      game.playerBets = initializeBets(game.players.length);

      if (game.dealerButtonPosition === undefined) {
        game.dealerButtonPosition = 0;
        game.markModified('dealerButtonPosition');
      }

      // Set starting player based on game size (calculated after button position is set)
      const buttonPosition = game.dealerButtonPosition || 0;
      const smallBlindPos = game.players.length === 2 ? buttonPosition : (buttonPosition + 1) % game.players.length;
      const bigBlindPos = game.players.length === 2
        ? (buttonPosition + 1) % game.players.length
        : (buttonPosition + 2) % game.players.length;

      // Heads-up: small blind (button) acts first pre-flop
      // 3+ players: player after big blind acts first pre-flop
      game.currentPlayerIndex = game.players.length === 2
        ? smallBlindPos
        : (bigBlindPos + 1) % game.players.length;

      game.actionHistory.push({
        id: randomBytes(8).toString('hex'),
        timestamp: new Date(),
        stage: 0,
        actionType: ActionHistoryType.GAME_STARTED,
      });
      game.markModified('actionHistory');

      game.processing = false;
      await game.save();

      const { getBlindConfig } = await import('../actions/blinds-manager');
      const { smallBlind, bigBlind } = getBlindConfig();

      const smallBlindPlayerChips = game.players[smallBlindPos]?.chipCount || 0;
      const bigBlindPlayerChips = game.players[bigBlindPos]?.chipCount || 0;

      // Players with chips > 0 but < blind amount go all-in for the partial amount —
      // blinds-manager handles this with Math.min(blind, chips). Only 0-chip players
      // are truly unable to post, consistent with game-lock-manager.ts.
      if (smallBlindPlayerChips === 0 || bigBlindPlayerChips === 0) {
        console.error(`[lockGameInternal] Zero chips - SB Player ${smallBlindPos}: ${smallBlindPlayerChips}, BB Player ${bigBlindPos}: ${bigBlindPlayerChips}`);
        game.locked = false;
        game.processing = false;
        await game.save();
        throw new Error(`Cannot start game - players have zero chips`);
      }

      // Emit game locked event
      // NOTE: pot and playerBets are intentionally omitted here as they're empty at lock time.
      // Blinds will be posted via step flow and synced via blind notifications + state updates.
      await PokerSocketEmitter.emitGameLocked({
        locked: true,
        stage: game.stage,
        players: game.players,
        currentPlayerIndex: game.currentPlayerIndex,
        lockTime: undefined,
        actionHistory: game.actionHistory,
      });


      const { startStepFlow } = await import('../flow/step-orchestrator');
      await startStepFlow(gameId);


      return { success: true, message: 'Game locked and started' };
    } catch (error) {
      try {
        await PokerGame.findByIdAndUpdate(gameId, { processing: false });
      } catch (unlockError) {
        console.error('[lockGameInternal] Failed to release lock:', unlockError);
      }
      throw error;
    }
  }, POKER_RETRY_CONFIG);
}
