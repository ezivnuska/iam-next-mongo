'use client';

import { createContext, useContext, useState, useCallback, useMemo, ReactNode, useRef, useEffect } from 'react';

export interface PlayerNotification {
  playerId: string;
  message: string;
  timestamp: number;
  isBlind?: boolean; // Flag to identify blind notifications for sound effects
  duration?: number;
  onComplete?: () => void;
}

interface PlayerNotificationContextType {
  activeNotifications: Map<string, PlayerNotification>;
  showPlayerNotification: (notification: PlayerNotification) => void;
  clearPlayerNotification: (playerId: string) => void;
  clearAllPlayerNotifications: () => void;
  getPlayerNotification: (playerId: string) => PlayerNotification | undefined;
}

const PlayerNotificationContext = createContext<PlayerNotificationContextType | undefined>(undefined);

export function PlayerNotificationProvider({ children }: { children: ReactNode }) {
  const [activeNotifications, setActiveNotifications] = useState<Map<string, PlayerNotification>>(new Map());
  const timersRef = useRef<Map<string, NodeJS.Timeout>>(new Map());

  // New notifications automatically replace any existing notification for the same player
  const showPlayerNotification = useCallback((notification: PlayerNotification) => {
    const { playerId, duration, onComplete } = notification;

    // handles replacement case
    const existingTimer = timersRef.current.get(playerId);
    if (existingTimer) {
      clearTimeout(existingTimer);
      timersRef.current.delete(playerId);
    }

    // persists until cleared by stage advance or timer
    setActiveNotifications(prev => {
      const next = new Map(prev);
      next.set(playerId, notification);
      return next;
    });

    if (duration) {
      const timer = setTimeout(() => {
        if (onComplete) {
          try {
            onComplete();
          } catch (error) {
            console.error('[PlayerNotificationProvider] onComplete callback error:', error);
          }
        }

        setActiveNotifications(prev => {
          const next = new Map(prev);
          next.delete(playerId);
          return next;
        });

        timersRef.current.delete(playerId);
      }, duration);

      timersRef.current.set(playerId, timer);
    }
  }, []);

  const clearPlayerNotification = useCallback((playerId: string) => {
    const timer = timersRef.current.get(playerId);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(playerId);
    }

    setActiveNotifications(prev => {
      const next = new Map(prev);
      next.delete(playerId);
      return next;
    });
  }, []);

  // called on stage advance
  const clearAllPlayerNotifications = useCallback(() => {
    timersRef.current.forEach(timer => clearTimeout(timer));
    timersRef.current.clear();
    setActiveNotifications(new Map());
  }, []);

  const getPlayerNotification = useCallback((playerId: string) => {
    return activeNotifications.get(playerId);
  }, [activeNotifications]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach(timer => clearTimeout(timer));
      timersRef.current.clear();
    };
  }, []);

  const value = useMemo(() => ({
    activeNotifications,
    showPlayerNotification,
    clearPlayerNotification,
    clearAllPlayerNotifications,
    getPlayerNotification,
  }), [activeNotifications, showPlayerNotification, clearPlayerNotification, clearAllPlayerNotifications, getPlayerNotification]);

  return (
    <PlayerNotificationContext.Provider value={value}>
      {children}
    </PlayerNotificationContext.Provider>
  );
}

export function usePlayerNotifications() {
  const context = useContext(PlayerNotificationContext);
  if (!context) {
    throw new Error('usePlayerNotifications must be used within PlayerNotificationProvider');
  }
  return context;
}
