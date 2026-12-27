// app/lib/server/poker/poker-game-flow.ts

import { determineWinner } from '@/app/games/poker/lib/utils/poker';
import type { Bet, Card, Player, GameStageProps, WinnerInfo, PotInfo } from '@/app/games/poker/lib/definitions/poker';
import { GameStage } from '@/app/games/poker/lib/definitions/poker';
import { PokerBalance } from '@/app/games/poker/lib/models/poker-balance';
import { findPlayerByUsername } from '@/app/games/poker/lib/utils/player-helpers';
import { dealPlayerCards, dealCommunalCardsByStage as dealCommunalCardsFromDealer, ensureCommunalCardsComplete } from './poker-dealer';
import { ActionHistoryType, type GameActionHistory } from '@/app/games/poker/lib/definitions/action-history';
import { randomBytes } from 'crypto';
import { calculateSidePots } from '@/app/games/poker/lib/utils/side-pot-calculator';


// Type for Mongoose game document with common methods
interface PokerGameDoc {
  _id: unknown;
  players: Player[];
  deck: Card[];
  communalCards: Card[];
  pot: Bet[];
  pots?: PotInfo[];
  stage: number;
  playerBets: number[];
  currentPlayerIndex: number;
  dealerButtonPosition?: number;
  winner?: WinnerInfo;
  locked: boolean;
  stages?: GameStageProps[];
  actionHistory: GameActionHistory[];
  actionTimer?: { selectedAction?: string };
  markModified: (path: string) => void;
  modifiedPaths: () => string[];
  save: () => Promise<unknown>;
}

/**
 * Save all players' chip balances to the database
 * Skips guest players (no balance persistence for guests)
 */
export async function savePlayerBalances(players: Player[]) {
  const { isGuestId } = await import('@/app/games/poker/lib/utils/guest-utils');

  // Filter out guest players - they don't have persisted balances
  const authenticatedPlayers = players.filter(player => !isGuestId(player.id));

  if (authenticatedPlayers.length === 0) {
    return;
  }

  const balanceUpdates = authenticatedPlayers.map(player =>
    PokerBalance.findOneAndUpdate(
      { userId: player.id },
      { chipCount: player.chipCount },
      { upsert: true, new: true }
    )
  );

  const results = await Promise.allSettled(balanceUpdates);
  for (let i = 0; i < results.length; i++) {
    if (results[i].status === 'rejected') {
      console.error(`[savePlayerBalances] Failed to save balance for ${authenticatedPlayers[i].username}:`, (results[i] as PromiseRejectedResult).reason);
    }
  }
}

/**
 * Award pot chips to the winner(s)
 * Handles both single winner and tie scenarios
 * Supports multiple pots (main pot + side pots) for all-in scenarios
 */
export function awardPotToWinners(game: PokerGameDoc, winnerInfo: WinnerInfo): void {
  // CHIP CONSERVATION CHECK: Track total chips before awarding pot
  const totalChipsBefore = game.players.reduce((sum, p) => sum + p.chipCount, 0);
  const potTotal = game.pot.reduce((sum: number, bet: Bet) => sum + bet.chipCount, 0);

  // Calculate cumulative bets from game.pot (tracks ALL bets across all stages)
  // playerBets is reset each stage, so we need to reconstruct total bets from game.pot
  const cumulativePlayerBets = new Array(game.players.length).fill(0);

  // Orphaned bets come from players who were removed from game.players mid-hand
  // (e.g. a player left the game). Their chips are still in game.pot and must
  // go to the winner — just not through the side-pot calculation.
  let orphanedBetTotal = 0;

  game.pot.forEach((bet: Bet) => {
    // Prefer ID match (populated since CONS-2 fix); fall back to username for
    // bets recorded before the fix was deployed.
    const playerIndex = bet.playerId
      ? game.players.findIndex((p: Player) => p.id === bet.playerId)
      : game.players.findIndex((p: Player) => p.username === bet.player);
    if (playerIndex !== -1) {
      cumulativePlayerBets[playerIndex] += bet.chipCount;
    } else {
      orphanedBetTotal += bet.chipCount;
    }
  });


  // Calculate side pots from cumulative bets (not current stage bets)
  const sidePots = calculateSidePots(game.players, cumulativePlayerBets);

  // Store calculated pots in game for client display
  game.pots = sidePots;
  game.markModified('pots');
  game.markModified('players'); // Mark players as modified since we'll update chipCount


  // If no side pots, fall back to legacy pot distribution.
  // This is expected when all bets were from players who have since left the game.
  if (sidePots.length === 0) {
    const knownBetTotal = cumulativePlayerBets.reduce((s: number, v: number) => s + v, 0);
    if (knownBetTotal > 0) {
      // Known-player bets exist but calculateSidePots returned empty — unexpected
      console.warn('[AwardPot] calculateSidePots returned empty — falling back to legacy distribution');
    }
    const potTotal = game.pot.reduce((sum: number, bet: Bet) => sum + bet.chipCount, 0);

    if (winnerInfo.isTie && winnerInfo.tiedPlayers) {
      // Split pot among tied players
      const chipsPerWinner = Math.floor(potTotal / winnerInfo.tiedPlayers.length);
      winnerInfo.tiedPlayers.forEach((username: string) => {
        const player = findPlayerByUsername(game.players, username);
        if (player) {
          player.chipCount += chipsPerWinner;
        }
      });
      // Any remaining chips go to first tied player
      const remainder = potTotal % winnerInfo.tiedPlayers.length;
      if (remainder > 0) {
        const firstWinner = findPlayerByUsername(game.players, winnerInfo.tiedPlayers![0]);
        if (firstWinner) {
          firstWinner.chipCount += remainder;
        }
      }
    } else {
      // Single winner gets entire pot
      const winner = game.players.find((p: Player) => p.id === winnerInfo.winnerId);
      if (winner) {
        winner.chipCount += potTotal;
      }
    }

    // Chip conservation check for legacy path
    const totalChipsAfterLegacy = game.players.reduce((sum, p) => sum + p.chipCount, 0);
    const expectedTotalLegacy = totalChipsBefore + potTotal;
    if (totalChipsAfterLegacy !== expectedTotalLegacy) {
      console.error(`[AwardPot] ❌ CHIP MISMATCH (legacy)! Expected=${expectedTotalLegacy}, Got=${totalChipsAfterLegacy}`);
    }
    return;
  }

  // Award each pot separately
  const potWinnings: { potIndex: number; amount: number }[] = [];

  for (let potIndex = 0; potIndex < sidePots.length; potIndex++) {
    const pot = sidePots[potIndex];


    // Get eligible players who haven't folded
    const eligiblePlayers = game.players.filter(p =>
      pot.eligiblePlayers.includes(p.id) && !p.folded
    );

    if (eligiblePlayers.length === 0) {
      // All pot-eligible players have folded. Award to any player who was eligible
      // for this specific pot (they contributed to it), not the unrelated overall
      // winner who may never have been eligible for it.
      console.warn(`[AwardPot] No unfolded eligible players for pot ${potIndex} (${pot.amount} chips) — awarding to pot contributor`);
      const potContributor = game.players.find((p: Player) => pot.eligiblePlayers.includes(p.id) && !p.folded);
      const fallback = potContributor ?? game.players.find((p: Player) => p.id === winnerInfo.winnerId && !p.folded);
      if (fallback) fallback.chipCount += pot.amount;
      continue;
    }

    // Determine winner among eligible players for this pot
    const potWinner = determineWinner(
      eligiblePlayers.map((p: Player) => ({
        id: p.id,
        username: p.username,
        hand: p.hand,
      })),
      game.communalCards
    );


    // The pot amount is already calculated in sidePots
    const potAmount = pot.amount;

    // Award chips to winner(s) of this pot
    if (potWinner.isTie && potWinner.tiedPlayers) {
      // Split pot among tied players
      const chipsPerWinner = Math.floor(potAmount / potWinner.tiedPlayers.length);
      const remainder = potAmount % potWinner.tiedPlayers.length;

      potWinner.tiedPlayers.forEach((username: string, index: number) => {
        const player = findPlayerByUsername(game.players, username);
        if (player && pot.eligiblePlayers.includes(player.id)) {
          const wonChips = chipsPerWinner + (index === 0 ? remainder : 0); // First player gets remainder
          player.chipCount += wonChips;
        }
      });
      potWinnings.push({ potIndex, amount: potAmount });
    } else {
      // Single winner gets entire pot
      const winner = game.players.find((p: Player) => p.id === potWinner.winnerId);
      if (winner && pot.eligiblePlayers.includes(winner.id)) {
        winner.chipCount += potAmount;

        // Track winnings for main winner info
        if (winner.id === winnerInfo.winnerId) {
          potWinnings.push({ potIndex, amount: potAmount });
        }
      }
    }
  }

  // Update winner info with pot winnings breakdown
  if (potWinnings.length > 0) {
    winnerInfo.potWinnings = potWinnings;
  }

  // Award any orphaned chips (bets from players who left mid-hand) to the winner
  if (orphanedBetTotal > 0) {
    if (winnerInfo.isTie && winnerInfo.tiedPlayers) {
      const each = Math.floor(orphanedBetTotal / winnerInfo.tiedPlayers.length);
      const rem = orphanedBetTotal % winnerInfo.tiedPlayers.length;
      winnerInfo.tiedPlayers.forEach((username: string, i: number) => {
        const p = findPlayerByUsername(game.players, username);
        if (p) p.chipCount += each + (i === 0 ? rem : 0);
      });
    } else {
      const winner = game.players.find((p: Player) => p.id === winnerInfo.winnerId);
      if (winner) winner.chipCount += orphanedBetTotal;
    }
  }

  // CHIP CONSERVATION CHECK: Verify total chips after awarding pot
  const totalChipsAfter = game.players.reduce((sum, p) => sum + p.chipCount, 0);
  const expectedTotal = totalChipsBefore + potTotal;
  if (totalChipsAfter !== expectedTotal) {
    console.error(`[AwardPot] ❌ CHIP MISMATCH! Lost ${expectedTotal - totalChipsAfter} chips!`);
    console.error(`[AwardPot] Player chip counts:`, game.players.map(p => `${p.username}=${p.chipCount}`));
  }
}

/**
 * Deal communal cards for the next stage using the dealer module
 * Updates game state with new cards and advances stage
 */
export function dealCommunalCardsForStage(game: PokerGameDoc, currentStage: GameStage): void {
  const result = dealCommunalCardsFromDealer(game.deck, game.communalCards, currentStage);

  if (!result) {
    return; // Already at River
  }

  game.stage = result.newStage;

  // Mark arrays as modified so Mongoose saves the changes
  game.markModified('deck');
  game.markModified('communalCards');

  // Note: Action logging will be done by caller which has access to gameId
}




