import type { Player, PotInfo } from '../definitions/poker';
import { getActivePlayers } from './player-helpers';

interface PlayerContribution {
  playerId: string;
  username: string;
  amount: number;
  isAllIn: boolean;
  isFolded: boolean;
}

/**
 * Calculate side pots when players go all-in
 *
 * Algorithm:
 * 1. Collect all player contributions (excluding folded players for eligibility)
 * 2. Sort all-in amounts from smallest to largest
 * 3. For each all-in level, create a pot with eligible players
 * 4. Remaining chips after all side pots go into final pot
 *
 * Example:
 * Player A: 100 chips (all-in)
 * Player B: 200 chips (all-in)
 * Player C: 500 chips
 *
 * Result:
 * Main Pot: 300 (100 × 3 players) → A, B, C eligible
 * Side Pot 1: 200 (100 × 2 players) → B, C eligible
 * Side Pot 2: 200 (200 × 1 player) → C only
 */
export function calculateSidePots(
  players: Player[],
  playerBets: number[]
): PotInfo[] {
  const contributions: PlayerContribution[] = players.map((player, index) => ({
    playerId: player.id,
    username: player.username,
    amount: playerBets[index] || 0,
    isAllIn: player.isAllIn || false,
    isFolded: player.folded || false,
  }));

  const activeContributions = contributions.filter(c => c.amount > 0);

  if (activeContributions.length === 0) {
    return [];
  }

  const hasAllIn = activeContributions.some(c => c.isAllIn);
  if (!hasAllIn) {
    const totalPot = activeContributions.reduce((sum, c) => sum + c.amount, 0);
    const eligiblePlayers = activeContributions
      .filter(c => !c.isFolded)
      .map(c => c.playerId);

    const contributionMap: Record<string, number> = {};
    activeContributions.forEach(c => {
      contributionMap[c.playerId] = c.amount;
    });

    return [{
      amount: totalPot,
      eligiblePlayers,
      contributions: contributionMap,
    }];
  }

  const sortedContributions = [...activeContributions].sort((a, b) => a.amount - b.amount);

  const pots: PotInfo[] = [];
  let remainingContributions = [...sortedContributions];
  let previousLevel = 0;

  const allInLevels = sortedContributions
    .filter(c => c.isAllIn)
    .map(c => c.amount)
    .filter((value, index, self) => self.indexOf(value) === index)
    .sort((a, b) => a - b);

  for (const allInLevel of allInLevels) {
    const potSize = allInLevel - previousLevel;

    if (potSize > 0) {
      const potContributions: Record<string, number> = {};
      let potTotal = 0;

      remainingContributions.forEach(c => {
        const contribution = Math.min(c.amount - previousLevel, potSize);
        if (contribution > 0) {
          potContributions[c.playerId] = contribution;
          potTotal += contribution;
        }
      });

      const eligiblePlayers = remainingContributions
        .filter(c => c.amount >= allInLevel && !c.isFolded)
        .map(c => c.playerId);

      pots.push({
        amount: potTotal,
        eligiblePlayers,
        contributions: potContributions,
      });

      remainingContributions = remainingContributions.filter(c => c.amount > allInLevel);
    }

    previousLevel = allInLevel;
  }

  if (remainingContributions.length > 0) {
    const potContributions: Record<string, number> = {};
    let potTotal = 0;

    remainingContributions.forEach(c => {
      const contribution = c.amount - previousLevel;
      if (contribution > 0) {
        potContributions[c.playerId] = contribution;
        potTotal += contribution;
      }
    });

    // All remaining players are eligible (they have the most chips)
    const eligiblePlayers = remainingContributions
      .filter(c => !c.isFolded)
      .map(c => c.playerId);

    if (potTotal > 0) {
      pots.push({
        amount: potTotal,
        eligiblePlayers,
        contributions: potContributions,
      });
    }
  }

  return pots;
}

export function areAllPlayersAllInOrFolded(players: Player[]): boolean {
  const activePlayers = getActivePlayers(players);
  const playersWithChips = activePlayers.filter(p => p.chipCount > 0);
  // If 0 or 1 player has chips, no more betting
  return playersWithChips.length <= 1;
}
