// app/poker/lib/hooks/use-poker-sounds.ts

'use client';

import { useCallback, useRef } from 'react';

export type PokerSoundType =
  | 'card-deal'     // Cards being dealt (flop, hole cards - multiple cards)
  | 'single-card'   // Single card dealt (turn, river)
  | 'card-reveal'   // Current player's hole cards flip face-up
  | 'check'         // Player checks
  | 'call'          // Player calls
  | 'raise'         // Player raises/bets
  | 'fold'          // Player folds
  | 'chips'         // Chips moving to pot
  | 'winner'        // Winner determined
  | 'blind';        // Blind posted

/**
 * Hook for playing poker game sound effects
 *
 * Provides a simple interface to play various poker sounds.
 * Sounds are played using the Web Audio API with volume control.
 */
export function usePokerSounds() {
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioBuffersRef = useRef<Map<PokerSoundType, AudioBuffer>>(new Map());
  const enabledRef = useRef(true);
  const volumeRef = useRef(0.5); // Default volume 50%

  // Get or create AudioContext
  const getAudioContext = useCallback(() => {
    if (!audioContextRef.current) {
      const AudioCtx = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) audioContextRef.current = new AudioCtx();
    }
    return audioContextRef.current;
  }, []);

  // Load a sound file
  const loadSound = useCallback(async (type: PokerSoundType, url: string) => {
    try {
      const context = getAudioContext();
      if (!context) return;
      const response = await fetch(url);
      if (!response.ok) return;
      const arrayBuffer = await response.arrayBuffer();
      const audioBuffer = await context.decodeAudioData(arrayBuffer);
      audioBuffersRef.current.set(type, audioBuffer);
    } catch (error) {
      console.error(`Failed to load sound: ${type}`, error);
    }
  }, [getAudioContext]);

  // Play a sound
  const playSound = useCallback((type: PokerSoundType) => {

    if (!enabledRef.current) {
      return;
    }

    const buffer = audioBuffersRef.current.get(type);
    if (!buffer) {
      console.warn(`[PokerSounds] Sound not loaded: ${type}`);
      return;
    }

    try {
      const context = getAudioContext();
      if (!context) return;
      const source = context.createBufferSource();
      const gainNode = context.createGain();

      source.buffer = buffer;
      gainNode.gain.value = volumeRef.current;

      source.connect(gainNode);
      gainNode.connect(context.destination);

      source.start(0);
    } catch (error) {
      console.error(`[PokerSounds] Failed to play sound: ${type}`, error);
    }
  }, [getAudioContext]);

  // Set volume (0.0 to 1.0)
  const setVolume = useCallback((volume: number) => {
    volumeRef.current = Math.max(0, Math.min(1, volume));
  }, []);

  // Enable/disable sounds
  const setEnabled = useCallback((enabled: boolean) => {
    enabledRef.current = enabled;
  }, []);

  // Initialize sounds - load all sound files
  const initSounds = useCallback(async () => {
    const base = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
    const soundMap: Record<PokerSoundType, string> = {
      'card-deal':   `${base}/sounds/poker/card-deal.mp3`,
      'single-card': `${base}/sounds/poker/single-card.mp3`,
      'card-reveal': `${base}/sounds/poker/card-reveal.mp3`,
      'check':       `${base}/sounds/poker/check.mp3`,
      'call':        `${base}/sounds/poker/call.mp3`,
      'raise':       `${base}/sounds/poker/raise.mp3`,
      'fold':        `${base}/sounds/poker/fold.mp3`,
      'chips':       `${base}/sounds/poker/chips.mp3`,
      'winner':      `${base}/sounds/poker/winner.mp3`,
      'blind':       `${base}/sounds/poker/blind.mp3`,
    };

    // Load all sounds in parallel
    await Promise.all(
      Object.entries(soundMap).map(([type, url]) =>
        loadSound(type as PokerSoundType, url)
      )
    );
  }, [loadSound]);

  return {
    playSound,
    setVolume,
    setEnabled,
    initSounds,
  };
}
