import { evaluateHand, HandRank } from '@/app/games/poker/lib/utils/poker';
import type { Player, Card } from '@/app/games/poker/lib/definitions/poker';
import { GameStage } from '@/app/games/poker/lib/definitions/poker';

export type AIDecision =
  | { action: 'fold' }
  | { action: 'check' }
  | { action: 'call' }
  | { action: 'bet'; amount: number }
  | { action: 'raise'; amount: number }
  | { action: 'all-in' };

export enum AggressionLevel {
  TIGHT = 'tight',
  BALANCED = 'balanced',
  AGGRESSIVE = 'aggressive'
}

enum HandStrength {
  TRASH = 0,
  WEAK = 1,
  MEDIUM = 2,
  STRONG = 3,
  VERY_STRONG = 4,
  MONSTER = 5
}

function evaluateHandStrength(
  hand: Card[],
  communalCards: Card[],
  stage: GameStage
): HandStrength {
  if (hand.length === 0) return HandStrength.TRASH;

  const allCards = [...hand, ...communalCards];

  if (stage === GameStage.Preflop || communalCards.length === 0) {
    return evaluatePreflopStrength(hand);
  }

  if (allCards.length >= 5) {
    const evaluation = evaluateHand(allCards);
    return mapHandRankToStrength(evaluation.rank, stage);
  }

  return HandStrength.WEAK;
}

function evaluatePreflopStrength(hand: Card[]): HandStrength {
  if (hand.length < 2) return HandStrength.TRASH;

  const [card1, card2] = hand;
  const val1 = card1.type === 1 ? 14 : card1.type;
  const val2 = card2.type === 1 ? 14 : card2.type;
  const isPair = val1 === val2;
  const isSuited = card1.suit === card2.suit;
  const highCard = Math.max(val1, val2);
  const lowCard = Math.min(val1, val2);
  const gap = highCard - lowCard;

  if (isPair && val1 >= 10) return HandStrength.MONSTER; // TT+
  if (isPair && val1 >= 7) return HandStrength.VERY_STRONG; // 77-99
  if (isPair) return HandStrength.STRONG; // 22-66

  if (val1 === 14 && val2 >= 11) return HandStrength.VERY_STRONG; // AK, AQ, AJ
  if (val1 === 14 && val2 >= 10) return HandStrength.STRONG; // AT, A9
  if (val1 === 14 && val2 >= 8) return HandStrength.MEDIUM; // A8, A7
  if (val1 >= 13 && val2 >= 11) return HandStrength.STRONG; // KQ, KJ
  if (val1 >= 13 && val2 >= 10) return HandStrength.MEDIUM; // KT, K9
  if (val1 >= 12 && val2 >= 10) return HandStrength.MEDIUM; // QT, Q9, JT

  if (isSuited && gap <= 1 && highCard >= 7) return HandStrength.MEDIUM;
  if (isSuited && highCard >= 10) return HandStrength.MEDIUM;

  if (gap <= 1 && highCard >= 8) return HandStrength.WEAK;

  if (highCard >= 11) return HandStrength.WEAK;

  return HandStrength.TRASH;
}

function mapHandRankToStrength(rank: HandRank, stage: GameStage): HandStrength {
  switch (rank) {
    case HandRank.RoyalFlush:
    case HandRank.StraightFlush:
      return HandStrength.MONSTER;

    case HandRank.FourOfAKind:
    case HandRank.FullHouse:
      return HandStrength.VERY_STRONG;

    case HandRank.Flush:
    case HandRank.Straight:
      return HandStrength.STRONG;

    case HandRank.ThreeOfAKind:
      return stage === GameStage.Flop ? HandStrength.STRONG : HandStrength.MEDIUM;

    case HandRank.TwoPair:
      return HandStrength.MEDIUM;

    case HandRank.Pair:
      return stage === GameStage.Flop ? HandStrength.WEAK : HandStrength.TRASH;

    case HandRank.HighCard:
    default:
      return HandStrength.TRASH;
  }
}

function calculatePotOdds(betAmount: number, potSize: number): number {
  if (potSize === 0) return 0;
  return betAmount / (potSize + betAmount);
}

export function makeAIDecision(
  aiPlayer: Player,
  communalCards: Card[],
  currentBet: number,
  potSize: number,
  playerBet: number,
  stage: GameStage,
  aggression: AggressionLevel = AggressionLevel.BALANCED
): AIDecision {
  // currentBet is already the amount to call (calculated by caller)
  const amountToCall = currentBet;
  const canCheck = amountToCall === 0;

  if (aiPlayer.chipCount === 0) {
    return canCheck ? { action: 'check' } : { action: 'fold' };
  }

  const handStrength = evaluateHandStrength(aiPlayer.hand, communalCards, stage);
  const potOdds = amountToCall > 0 ? calculatePotOdds(amountToCall, potSize) : 0;

  switch (handStrength) {
    case HandStrength.MONSTER:
    case HandStrength.VERY_STRONG:
      return makeStrongHandDecision(aiPlayer, amountToCall, potSize, canCheck, aggression);

    case HandStrength.STRONG:
      return makeMediumStrongHandDecision(aiPlayer, amountToCall, potSize, potOdds, canCheck, aggression);

    case HandStrength.MEDIUM:
      return makeMediumHandDecision(aiPlayer, amountToCall, potSize, potOdds, canCheck, aggression);

    case HandStrength.WEAK:
      return makeWeakHandDecision(aiPlayer, amountToCall, potSize, potOdds, canCheck);

    case HandStrength.TRASH:
    default:
      return makeTrashHandDecision(canCheck, amountToCall, aiPlayer.chipCount, potOdds);
  }
}

function makeStrongHandDecision(
  aiPlayer: Player,
  amountToCall: number,
  potSize: number,
  canCheck: boolean,
  aggression: AggressionLevel
): AIDecision {
  const maxBet = aiPlayer.chipCount;

  if (canCheck) {
    if (aggression === AggressionLevel.AGGRESSIVE && Math.random() > 0.3) {
      const betSize = Math.min(Math.floor(potSize * 0.75), maxBet);
      return betSize > 0 ? { action: 'bet', amount: betSize } : { action: 'check' };
    }
    if (Math.random() > 0.5) {
      return { action: 'check' };
    }
    const betSize = Math.min(Math.floor(potSize * 0.5), maxBet);
    return betSize > 0 ? { action: 'bet', amount: betSize } : { action: 'check' };
  }

  if (amountToCall >= maxBet) {
    return { action: 'call' }; // All-in call
  }

  const raiseSize = Math.min(amountToCall * 2.5, maxBet);
  if (raiseSize > amountToCall && Math.random() > 0.2) {
    return { action: 'raise', amount: Math.floor(raiseSize) };
  }

  return { action: 'call' };
}

function makeMediumStrongHandDecision(
  aiPlayer: Player,
  amountToCall: number,
  potSize: number,
  potOdds: number,
  canCheck: boolean,
  aggression: AggressionLevel
): AIDecision {
  const maxBet = aiPlayer.chipCount;

  if (canCheck) {
    if (Math.random() > 0.3 || aggression === AggressionLevel.AGGRESSIVE) {
      const betSize = Math.min(Math.floor(potSize * 0.4), maxBet);
      return betSize > 0 ? { action: 'bet', amount: betSize } : { action: 'check' };
    }
    return { action: 'check' };
  }

  if (amountToCall >= maxBet * 0.7) {
    if (potOdds < 0.5) {
      return { action: 'call' };
    }
    return { action: 'fold' };
  }

  return { action: 'call' };
}

function makeMediumHandDecision(
  aiPlayer: Player,
  amountToCall: number,
  potSize: number,
  potOdds: number,
  canCheck: boolean,
  aggression: AggressionLevel
): AIDecision {
  if (canCheck) {
    if (aggression === AggressionLevel.AGGRESSIVE && Math.random() > 0.6) {
      const betSize = Math.min(Math.floor(potSize * 0.3), aiPlayer.chipCount);
      return betSize > 0 ? { action: 'bet', amount: betSize } : { action: 'check' };
    }
    return { action: 'check' };
  }

  if (potOdds < 0.4 && amountToCall <= aiPlayer.chipCount * 0.5) {
    return { action: 'call' };
  }

  if (amountToCall <= aiPlayer.chipCount * 0.2) {
    return { action: 'call' };
  }

  return { action: 'fold' };
}

function makeWeakHandDecision(
  aiPlayer: Player,
  amountToCall: number,
  potSize: number,
  potOdds: number,
  canCheck: boolean
): AIDecision {
  if (canCheck) {
    return { action: 'check' };
  }

  if (potOdds < 0.4 && amountToCall <= aiPlayer.chipCount * 0.3) {
    return { action: 'call' };
  }

  if (amountToCall <= aiPlayer.chipCount * 0.15) {
    return { action: 'call' };
  }

  return { action: 'fold' };
}

function makeTrashHandDecision(
  canCheck: boolean,
  amountToCall: number,
  chipCount: number,
  potOdds: number
): AIDecision {
  if (canCheck) {
    return { action: 'check' };
  }

  // Call very small bets even with trash hands (good pot odds)
  // This is important for heads-up play where blinds are small
  if (amountToCall <= chipCount * 0.02) {
    return { action: 'call' };
  }

  if (potOdds < 0.25 && amountToCall <= chipCount * 0.1) {
    return { action: 'call' };
  }

  if (potOdds < 0.1 && amountToCall <= chipCount * 0.05 && Math.random() > 0.9) {
    return { action: 'call' };
  }

  return { action: 'fold' };
}
