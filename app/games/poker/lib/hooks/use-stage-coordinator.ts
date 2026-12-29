// app/poker/lib/hooks/use-stage-coordinator.ts

'use client';

import { useCallback, useRef, useEffect } from 'react';
import type { MutableRefObject } from 'react';
import { useNotifications } from '../providers/notification-provider';
import type { Card } from '../definitions/poker';

interface StageUpdateData {
  stage: number;
  communalCards: Card[];
  currentPlayerIndex?: number;
}

type PlaySoundFn = (soundType: 'card-deal' | 'single-card') => void;

type StageCallbacks = {
  setStage: (stage: number) => void;
  setCommunalCards: (cards: Card[]) => void;
  setCurrentPlayerIndex?: (index: number) => void;
};

function playStageSound(playSound: PlaySoundFn | undefined, stage: number, communalCards: Card[]) {
  if (!playSound) return;
  const count = communalCards.length;
  if (stage === 1 && count === 3) playSound('card-deal');
  else if ((stage === 2 || stage === 3) && count > 0) playSound('single-card');
}

function commitStage(
  data: StageUpdateData,
  callbacks: StageCallbacks,
  stageRef: MutableRefObject<number>
) {
  callbacks.setStage(data.stage);
  callbacks.setCommunalCards(data.communalCards);
  if (data.currentPlayerIndex !== undefined && callbacks.setCurrentPlayerIndex) {
    callbacks.setCurrentPlayerIndex(data.currentPlayerIndex);
  }
  stageRef.current = data.stage;
}

export function useStageCoordinator(playSound?: PlaySoundFn) {
  const { isActionNotificationActive, currentNotification } = useNotifications();
  const currentStageRef = useRef<number>(0);
  const pendingStageUpdateRef = useRef<{ data: StageUpdateData; callbacks: StageCallbacks } | null>(null);

  const applyStageUpdate = useCallback((
    data: StageUpdateData,
    setStage: (stage: number) => void,
    setCommunalCards: (cards: Card[]) => void,
    setCurrentPlayerIndex?: (index: number) => void,
  ) => {
    const prevStage = currentStageRef.current;
    const callbacks = { setStage, setCommunalCards, setCurrentPlayerIndex };

    // Defer if a blind/action notification is still showing — game start (stage 0→0)
    // during blind posting is the most important case.
    if (isActionNotificationActive()) {
      pendingStageUpdateRef.current = { data, callbacks };
      return;
    }

    commitStage(data, callbacks, currentStageRef);
    if (data.stage > prevStage) {
      playStageSound(playSound, data.stage, data.communalCards);
    }
  }, [isActionNotificationActive, playSound]);

  const resetCoordinator = useCallback(() => {
    currentStageRef.current = 0;
    pendingStageUpdateRef.current = null;
  }, []);

  useEffect(() => {
    const pending = pendingStageUpdateRef.current;
    if (!pending || isActionNotificationActive()) return;

    const { data, callbacks } = pending;
    pendingStageUpdateRef.current = null;

    const isAdvancing = data.stage > currentStageRef.current;
    commitStage(data, callbacks, currentStageRef);
    if (isAdvancing) {
      playStageSound(playSound, data.stage, data.communalCards);
    }
  }, [isActionNotificationActive, playSound, currentNotification]);

  return { applyStageUpdate, resetCoordinator };
}
