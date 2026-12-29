export function initializeBets(playerCount: number): number[] {
  return new Array(playerCount).fill(0);
}

export function getMaxBet(playerBets: number[]): number {
  return playerBets.length > 0 ? Math.max(0, ...playerBets) : 0;
}

export function calculateCurrentBet(
  playerBets: number[],
  currentPlayerIndex: number,
  players?: Array<{ isAllIn?: boolean }>
): number {
  if (playerBets.length === 0) return 0;

  let maxBet = Math.max(...playerBets);
  const currentPlayerBet = playerBets[currentPlayerIndex] || 0;

  // In heads-up (2 players), if opponent is all-in, cap the bet at their total bet
  if (players && players.length === 2) {
    const opponentIndex = currentPlayerIndex === 0 ? 1 : 0;
    const opponent = players[opponentIndex];
    const opponentBet = playerBets[opponentIndex] || 0;

    if (opponent?.isAllIn) {
      maxBet = Math.min(maxBet, opponentBet);
    }
  }

  return Math.max(0, maxBet - currentPlayerBet);
}
