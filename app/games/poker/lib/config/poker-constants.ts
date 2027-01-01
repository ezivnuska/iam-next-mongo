export const POKER_GAME_CONFIG = {
  MAX_PLAYERS: 5,
  DEFAULT_STARTING_CHIPS: 100,
  CHIP_VALUE: 1,
  PLAYER_JOINED_NOTIFICATION_DURATION_MS: 4000,
  AUTO_LOCK_DELAY_MS: 6000,
  AUTO_LOCK_DELAY_SECONDS: 6,
  WINNER_NOTIFICATION_DURATION_MS: 10000,
  MIN_BET_AMOUNT: 1,
  SMALL_BLIND: 1,
  BIG_BLIND: 2,
} as const;

export const POKER_TIMERS = {
  ACTION_DURATION_SECONDS: 20,
  LOCK_ACQUISITION_DELAY_MS: 10,
  GAME_LOCK_TIMEOUT_MS: 10000,
  STAGE_TRANSITION_DELAY_MS: 4000,
  CLIENT_PROCESSING_BUFFER_MS: 3000,
  NOTIFICATION_DURATION_MS: 4000,
  PLAYER_ACTION_NOTIFICATION_DURATION_MS: 2000,
  RUNOUT_DISPLAY_MS: 2000,
  STREET_TRANSITION_DELAY_MS: 500,
  POST_NOTIFICATION_DELAY_MS: 4000,
  TIMER_UPDATE_INTERVAL_MS: 100,
  ACTION_HISTORY_DEDUP_WINDOW_MS: 1000,
} as const;

export const POKER_RETRY_CONFIG = {
  MAX_RETRIES: 8,
  BASE_DELAY_MS: 50,
  isRetryable: (error: unknown): boolean => {
    const err = error instanceof Error ? error : null;
    return err?.message?.includes('No matching document found') ||
           err?.message?.includes('version') ||
           err?.name === 'VersionError' ||
           err?.message?.includes('currently being processed') ||
           false;
  },
} as const;
