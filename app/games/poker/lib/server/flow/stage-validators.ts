import type { PokerGameDocument } from '../../models/poker-game';
import { GameStage } from '../../definitions/poker';
import type { ValidationResult } from '../../definitions/validation';
import { validationSuccess, validationFailure, combineValidations } from '../../definitions/validation';
import { getPlayersWhoCanAct, getActivePlayers } from '../../utils/player-helpers';

export class StageValidators {
  static validatePreflopEntry(game: PokerGameDocument): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (game.players.length < 2) {
      errors.push('Need at least 2 players to start game');
    }

    if (!game.locked) {
      errors.push('Game must be locked to start preflop');
    }

    if (game.deck.length < 52) {
      warnings.push(`Deck has ${game.deck.length} cards, expected 52`);
    }

    if (game.communalCards && game.communalCards.length > 0) {
      errors.push('Community cards should be empty at game start');
    }

    return errors.length === 0
      ? validationSuccess(warnings)
      : validationFailure(errors, warnings);
  }

  static validateBettingRoundComplete(game: PokerGameDocument): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    const playersWhoCanAct = getPlayersWhoCanAct(game.players);
    const activePlayers = getActivePlayers(game.players);

    // Check if all players who can still act have equal bets this round.
    // All-in players are excluded: their bet may legitimately differ (they went
    // all-in for less than the current bet) and they cannot act further.
    const activePlayerBets = playersWhoCanAct.map(p => {
      const idx = game.players.findIndex(player => player.id === p.id);
      return game.playerBets[idx] || 0;
    });

    const allBetsEqual = activePlayerBets.length > 0 &&
      activePlayerBets.every(bet => bet === activePlayerBets[0]);

    if (!allBetsEqual && playersWhoCanAct.length > 0) {
      errors.push(`Not all active players have equal bets - bets: [${activePlayerBets.join(', ')}]`);
    }

    const actionsInStage = game.actionHistory.filter(action =>
      action.stage === game.stage && !action.isBlind
    ).length;

    const minActions = activePlayers.length;
    if (actionsInStage < minActions && playersWhoCanAct.length > 0) {
      warnings.push(`Only ${actionsInStage} actions, expected at least ${minActions}`);
    }

    if (playersWhoCanAct.length === 0) {
      return validationSuccess(['All players are all-in or folded - auto-advancing']);
    }

    return errors.length === 0
      ? validationSuccess(warnings)
      : validationFailure(errors, warnings);
  }

  static validateFlopEntry(game: PokerGameDocument): ValidationResult {
    const errors: string[] = [];

    const playersWithoutCards = game.players.filter(p => !p.hand || p.hand.length !== 2);
    if (playersWithoutCards.length > 0) {
      errors.push(`${playersWithoutCards.length} players don't have hole cards`);
    }

    if (game.communalCards && game.communalCards.length > 0) {
      errors.push('Community cards already dealt');
    }

    return errors.length === 0
      ? validationSuccess()
      : validationFailure(errors);
  }

  static validateFlopExit(game: PokerGameDocument): ValidationResult {
    const errors: string[] = [];

    if (!game.communalCards || game.communalCards.length !== 3) {
      errors.push(`Expected 3 community cards, got ${game.communalCards?.length || 0}`);
    }

    const bettingValidation = this.validateBettingRoundComplete(game);
    if (!bettingValidation.valid) {
      errors.push(...bettingValidation.errors);
    }

    return errors.length === 0
      ? validationSuccess()
      : validationFailure(errors);
  }

  static validateTurnEntry(game: PokerGameDocument): ValidationResult {
    const errors: string[] = [];

    if (!game.communalCards || game.communalCards.length !== 3) {
      errors.push('Must complete flop stage first (need 3 community cards)');
    }

    return errors.length === 0
      ? validationSuccess()
      : validationFailure(errors);
  }

  static validateTurnExit(game: PokerGameDocument): ValidationResult {
    const errors: string[] = [];

    if (!game.communalCards || game.communalCards.length !== 4) {
      errors.push(`Expected 4 community cards, got ${game.communalCards?.length || 0}`);
    }

    const bettingValidation = this.validateBettingRoundComplete(game);
    if (!bettingValidation.valid) {
      errors.push(...bettingValidation.errors);
    }

    return errors.length === 0
      ? validationSuccess()
      : validationFailure(errors);
  }

  static validateRiverEntry(game: PokerGameDocument): ValidationResult {
    const errors: string[] = [];

    if (!game.communalCards || game.communalCards.length !== 4) {
      errors.push('Must complete turn stage first (need 4 community cards)');
    }

    return errors.length === 0
      ? validationSuccess()
      : validationFailure(errors);
  }

  static validateRiverExit(game: PokerGameDocument): ValidationResult {
    const errors: string[] = [];

    if (!game.communalCards || game.communalCards.length !== 5) {
      errors.push(`Expected 5 community cards, got ${game.communalCards?.length || 0}`);
    }

    const bettingValidation = this.validateBettingRoundComplete(game);
    if (!bettingValidation.valid) {
      errors.push(...bettingValidation.errors);
    }

    return errors.length === 0
      ? validationSuccess()
      : validationFailure(errors);
  }

  static validateShowdownEntry(game: PokerGameDocument): ValidationResult {
    const errors: string[] = [];

    const playersWhoCanAct = getPlayersWhoCanAct(game.players);
    const allPlayersAllIn = playersWhoCanAct.length === 0;

    if (!allPlayersAllIn && (!game.communalCards || game.communalCards.length !== 5)) {
      errors.push('Must complete river stage first (need 5 community cards)');
    }

    const activePlayers = getActivePlayers(game.players);
    if (activePlayers.length < 2) {
      errors.push('Need at least 2 active players for showdown');
    }

    return errors.length === 0
      ? validationSuccess()
      : validationFailure(errors);
  }

  static validateCanExitStage(game: PokerGameDocument): ValidationResult {
    switch (game.stage) {
      case 0: // Preflop
        return this.validateBettingRoundComplete(game);
      case 1: // Flop
        return this.validateFlopExit(game);
      case 2: // Turn
        return this.validateTurnExit(game);
      case 3: // River
        return this.validateRiverExit(game);
      default:
        return validationFailure([`Unknown stage: ${game.stage}`]);
    }
  }

  static validateCanEnterStage(game: PokerGameDocument, targetStage: number): ValidationResult {
    switch (targetStage) {
      case 0: // Preflop
        return this.validatePreflopEntry(game);
      case 1: // Flop
        return this.validateFlopEntry(game);
      case 2: // Turn
        return this.validateTurnEntry(game);
      case 3: // River
        return this.validateRiverEntry(game);
      case 4: // Showdown
        return this.validateShowdownEntry(game);
      default:
        return validationFailure([`Unknown target stage: ${targetStage}`]);
    }
  }
}
