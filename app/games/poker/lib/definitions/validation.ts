export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export interface StageTransitionContext {
  fromStage: number;
  toStage: number;
  reason: string;
  timestamp: Date;
}

export interface TurnContext {
  playerId: string;
  playerIndex: number;
  turnNumber: number;
  stage: number;
  actionRequired: 'bet' | 'check' | 'call' | 'raise' | 'fold';
}

export interface BettingRoundState {
  startingPlayerIndex: number;
  playersActed: Set<string>;
  playerActions: Map<string, PlayerActionType>;
  bettingComplete: boolean;
}

export type PlayerActionType =
  | 'bet'
  | 'raise'
  | 'call'
  | 'check'
  | 'fold'
  | 'all-in'
  | 'small-blind'
  | 'big-blind';

export function validationSuccess(warnings: string[] = []): ValidationResult {
  return {
    valid: true,
    errors: [],
    warnings,
  };
}

export function validationFailure(errors: string[], warnings: string[] = []): ValidationResult {
  return {
    valid: false,
    errors,
    warnings,
  };
}

export function combineValidations(...results: ValidationResult[]): ValidationResult {
  const allErrors = results.flatMap(r => r.errors);
  const allWarnings = results.flatMap(r => r.warnings);

  return {
    valid: allErrors.length === 0,
    errors: allErrors,
    warnings: allWarnings,
  };
}

export interface UsernameValidationResult {
  valid: boolean;
  error?: string;
}

export function validateGuestUsername(username: string): UsernameValidationResult {
  const trimmed = username.trim();

  if (!trimmed) {
    return { valid: false, error: 'Please enter a username' };
  }

  if (trimmed.length < 2) {
    return { valid: false, error: 'Username must be at least 2 characters' };
  }

  if (trimmed.length > 20) {
    return { valid: false, error: 'Username must be 20 characters or less' };
  }

  if (/[<>&"'`]/.test(trimmed)) {
    return { valid: false, error: 'Username may not contain the characters < > & " \' `' };
  }

  return { valid: true };
}
