// app/poker/lib/hooks/use-stage-coordinator.ts

/**
 * Coordinates game state advancement (stage) with notification display.
 *
 * This hook ensures that stage changes are delayed until their associated
 * notifications have been fully displayed. This creates a smoother, more
 * intentional game flow.
 *
 * STAGE ADVANCEMENT FLOW:
 * 1. Server sends stage update (e.g., Preflop → Flop)
 * 2. This hook checks for pending action notifications (blinds, bets, etc.)
 * 3. If actions pending: stage update is deferred
 * 4. When actions complete: queues stage notification ("Flop", "Turn", "River")
 * 5. After notification completes (5 seconds), applies the stage change
 * 6. Then signals server that client is ready for next action
 *
 * TURN NOTIFICATIONS:
 * - Handled by notification bridge (use-notification-bridge.ts)
 * - Queued with category 'other' (don't block stage advancement)
 * - Display asynchronously after action notifications
 */

'use client';

import { useCallback, useRef, useEffect } from 'react';
import { useNotifications } from '../providers/notification-provider';
import type { Card, Player } from '../definitions/poker';
import { POKER_TIMERS } from '../config/poker-constants';

interface StageUpdateData {
  stage: number;
  communalCards: Card[];
  currentPlayerIndex?: number;
}

type PlaySoundFn = (soundType: 'card-deal' | 'single-card') => void;

function playStageSound(playSound: PlaySoundFn | undefined, stage: number, communalCards: Card[]) {
  if (!playSound) return;
  const count = communalCards?.length || 0;
  if (stage === 0 && count === 0) playSound('card-deal');
  else if (stage === 1 && count === 3) playSound('card-deal');
  else if ((stage === 2 || stage === 3) && count > 0) playSound('single-card');
}

export function useStageCoordinator(playSound?: PlaySoundFn) {
  const { isActionNotificationActive } = useNotifications();
  const currentStageRef = useRef<number>(0);
  type StageCallbacks = {
    setStage: (stage: number) => void;
    setCommunalCards: (cards: Card[]) => void;
    setCurrentPlayerIndex?: (index: number) => void;
  };
  const pendingStageUpdateRef = useRef<{ data: StageUpdateData; callbacks: StageCallbacks } | null>(null);

  /**
   * Applies a stage update with notification coordination.
   *
   * If the stage is advancing (not resetting), it queues the notification first
   * and delays the actual state update until after the notification completes.
   *
   * In auto-advance mode (all players all-in), signals server after each stage completes.
   */
  const applyStageUpdate = useCallback((
    data: StageUpdateData,
    setStage: (stage: number) => void,
    setCommunalCards: (cards: Card[]) => void,
    setCurrentPlayerIndex?: (index: number) => void,
  ) => {
    const { stage, communalCards, currentPlayerIndex } = data;
    const prevStage = currentStageRef.current;


    // If stage is not advancing (same or going backwards), check for action notifications
    if (stage <= prevStage) {

      // Even for non-advancing stages, we should wait for action notifications
      // This is especially important for game start (stage 0 -> 0) when blinds are being posted
      if (isActionNotificationActive()) {

        // Store the pending update to be applied after notification completes
        pendingStageUpdateRef.current = {
          data: { stage, communalCards, currentPlayerIndex },
          callbacks: { setStage, setCommunalCards, setCurrentPlayerIndex },
        };

        return;
      }

      setStage(stage);
      setCommunalCards(communalCards);
      if (currentPlayerIndex !== undefined && setCurrentPlayerIndex) {
        setCurrentPlayerIndex(currentPlayerIndex);
      }
      currentStageRef.current = stage;

      // NOTE: For non-advancing stages (same stage or going backwards),
      // we do NOT play sounds because no new cards are being dealt.
      // Sounds only play when stage actually advances (new cards revealed).

      return;
    }

    // Stage is advancing - coordinate with notification
    // Check if there's an action notification that needs to complete first
    if (isActionNotificationActive()) {

      // Store the pending stage update to be applied after notification completes
      pendingStageUpdateRef.current = {
        data: { stage, communalCards, currentPlayerIndex },
        callbacks: { setStage, setCommunalCards, setCurrentPlayerIndex },
      };

      return;
    }


    // Apply stage update immediately without notification
    setStage(stage);
    setCommunalCards(communalCards);
    if (currentPlayerIndex !== undefined && setCurrentPlayerIndex) {
      setCurrentPlayerIndex(currentPlayerIndex);
    }
    currentStageRef.current = stage;

    playStageSound(playSound, stage, communalCards);

    // NOTE: Server handles turn advancement automatically with 2-second delay - no client signaling needed
  }, [isActionNotificationActive, playSound]);


  /**
   * Resets the coordinator state (for game reset)
   */
  const resetCoordinator = useCallback(() => {
    currentStageRef.current = 0;
    pendingStageUpdateRef.current = null;
  }, []);

  /**
   * Check if we have a pending stage update and no action notification is active
   * If so, apply the pending stage update
   */
  useEffect(() => {
    const pending = pendingStageUpdateRef.current;

    if (!pending) return;

    // Check if action notification has completed
    if (!isActionNotificationActive()) {

      const { data, callbacks } = pending;

      // Clear the pending update
      pendingStageUpdateRef.current = null;

      // Check if this is a stage advancement or just a non-advancing update
      const isStageAdvancing = data.stage > currentStageRef.current;

      if (isStageAdvancing) {
        callbacks.setStage(data.stage);
        callbacks.setCommunalCards(data.communalCards);
        if (data.currentPlayerIndex !== undefined && callbacks.setCurrentPlayerIndex) {
          callbacks.setCurrentPlayerIndex(data.currentPlayerIndex);
        }
        currentStageRef.current = data.stage;

        playStageSound(playSound, data.stage, data.communalCards);

        // NOTE: Server handles turn advancement automatically - no client signaling needed
      } else {
        // Non-advancing stage update (e.g., card dealing at same stage) - apply immediately
        callbacks.setStage(data.stage);
        callbacks.setCommunalCards(data.communalCards);
        if (data.currentPlayerIndex !== undefined && callbacks.setCurrentPlayerIndex) {
          callbacks.setCurrentPlayerIndex(data.currentPlayerIndex);
        }
        currentStageRef.current = data.stage;

        // NOTE: For non-advancing stages, we do NOT play sounds
        // Sounds only play when stage actually advances (new cards revealed)
      }
    }
  }, [isActionNotificationActive, playSound]);

  return { applyStageUpdate, resetCoordinator };
}
