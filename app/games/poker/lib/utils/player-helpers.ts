// app/lib/utils/player-helpers.ts

import type { Player } from '@/app/games/poker/lib/definitions/poker';

/**
 * Find a player by their username
 * @param players - Array of players
 * @param username - Username to search for
 * @returns Player object or undefined if not found
 */
export function findPlayerByUsername(players: Player[], username: string): Player | undefined {
  return players.find((p) => p.username === username);
}

/**
 * Validate that a player exists in the game
 * @param players - Array of players
 * @param playerId - Player ID to validate
 * @throws Error if player not found
 * @returns Player index
 */
export function validatePlayerExists(players: Player[], playerId: string): number {
  const index = players.findIndex((p) => p.id === playerId);
  if (index === -1) {
    throw new Error(`Player with ID ${playerId} not found in game`);
  }
  return index;
}

/**
 * Get all players who can still act (not folded and not all-in)
 * @param players - Array of players
 * @returns Array of players who can take actions
 */
export function getPlayersWhoCanAct(players: Player[]): Player[] {
  return players.filter((p) => !p.folded && !p.isAllIn);
}

/**
 * Get all active players (not folded)
 * @param players - Array of players
 * @returns Array of players who haven't folded
 */
export function getActivePlayers(players: Player[]): Player[] {
  return players.filter((p) => !p.folded);
}

