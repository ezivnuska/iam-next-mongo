import { createDeck, shuffleDeck } from '@/app/games/poker/lib/utils/poker';
import type { Player, Card } from '@/app/games/poker/lib/definitions/poker';
import { GameStage } from '@/app/games/poker/lib/definitions/poker';

export function initializeDeck(): Card[] {
  return shuffleDeck(createDeck());
}

export function dealPlayerCards(deck: Card[], players: Player[], cardsPerPlayer: number = 2): void {
  for (let round = 0; round < cardsPerPlayer; round++) {
    for (let player of players) {
      if (deck.length > 0) {
        const card = deck.shift()!;
        player.hand.push(card);
      }
    }
  }
}

export function dealCommunalCards(
  deck: Card[],
  communalCards: Card[],
  numCards: number
): void {
  // Burn one card before dealing community cards (standard Texas Hold'em rules)
  if (deck.length > numCards) deck.splice(0, 1);
  communalCards.push(...deck.splice(0, numCards));
}

export function dealCommunalCardsByStage(
  deck: Card[],
  communalCards: Card[],
  currentStage: GameStage
): { numCards: number; stageName: string; newStage: GameStage } | null {
  if (currentStage >= GameStage.River) {
    return null;
  }

  let numCards = 0;
  let stageName = '';

  if (currentStage === GameStage.Preflop) {
    numCards = 3; // Flop
    stageName = 'FLOP';
  } else if (currentStage === GameStage.Flop) {
    numCards = 1; // Turn
    stageName = 'TURN';
  } else {
    numCards = 1; // River
    stageName = 'RIVER';
  }

  // Burn one card before dealing community cards (standard Texas Hold'em rules)
  if (deck.length > numCards) deck.splice(0, 1);
  communalCards.push(...deck.splice(0, numCards));

  const newStage = currentStage + 1;

  return { numCards, stageName, newStage };
}

export function ensureCommunalCardsComplete(
  deck: Card[],
  communalCards: Card[],
  requiredCount: number
): void {
  const currentCount = communalCards.length;

  if (currentCount >= requiredCount) {
    return;
  }

  const needed = requiredCount - currentCount;
  console.error(`[Dealer] Missing communal cards: ${currentCount} / ${requiredCount} - dealing ${needed} more`);

  if (deck.length >= needed) {
    communalCards.push(...deck.splice(0, needed));
  } else {
    console.error(`[Dealer] Not enough cards in deck! Need ${needed}, have ${deck.length}`);
  }
}
