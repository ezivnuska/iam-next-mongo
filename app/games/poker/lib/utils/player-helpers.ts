import type { Player } from '@/app/games/poker/lib/definitions/poker';

export function findPlayerByUsername(players: Player[], username: string): Player | undefined {
  return players.find((p) => p.username === username);
}

export function validatePlayerExists(players: Player[], playerId: string): number {
  const index = players.findIndex((p) => p.id === playerId);
  if (index === -1) {
    throw new Error(`Player with ID ${playerId} not found in game`);
  }
  return index;
}

export function getPlayersWhoCanAct(players: Player[]): Player[] {
  return players.filter((p) => !p.folded && !p.isAllIn);
}

export function getActivePlayers(players: Player[]): Player[] {
  return players.filter((p) => !p.folded);
}
