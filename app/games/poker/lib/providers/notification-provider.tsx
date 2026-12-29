'use client';

import { createContext, useContext, useState, useEffect, useCallback, useMemo, ReactNode, useRef } from 'react';
import type { PokerNotificationPayload } from '@/app/lib/socket/events';

export type NotificationType = 'blind' | 'deal' | 'action' | 'info' | 'countdown';

export interface Notification {
  id: string;
  message: string;
  type: NotificationType;
  timestamp: number;
  duration: number; // Duration in ms
  metadata?: PokerNotificationPayload;
  onComplete?: () => void;
}

interface NotificationContextType {
  currentNotification: Notification | null;
  showNotification: (notification: Omit<Notification, 'id' | 'timestamp'>) => void;
  clearNotification: () => void;
  resetNotifications: () => void;
  isActionNotificationActive: () => boolean;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [currentNotification, setCurrentNotification] = useState<Notification | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const currentNotificationRef = useRef<Notification | null>(null);
  const notificationQueueRef = useRef<Notification[]>([]);
  const isProcessingRef = useRef(false);

  const processQueue = useCallback(() => {
    if (isProcessingRef.current || notificationQueueRef.current.length === 0) return;

    isProcessingRef.current = true;

    const nextNotification = notificationQueueRef.current.shift()!;

    // Keep ref in sync synchronously so isActionNotificationActive() reads the right value
    // immediately (before React re-renders), avoiding a one-render stale window.
    currentNotificationRef.current = nextNotification;
    setCurrentNotification(nextNotification);

    timerRef.current = setTimeout(() => {
      if (nextNotification.onComplete) {
        try {
          nextNotification.onComplete();
        } catch (error) {
          console.error('[NotificationProvider] onComplete callback error:', error);
        }
      }

      currentNotificationRef.current = null;
      setCurrentNotification(null);
      timerRef.current = null;
      isProcessingRef.current = false;

      processQueue();
    }, nextNotification.duration);
  }, []);

  const showNotification = useCallback((
    notification: Omit<Notification, 'id' | 'timestamp'>
  ) => {
    const newNotification: Notification = {
      ...notification,
      id: `${Date.now()}-${Math.random()}`,
      timestamp: Date.now(),
    };

    notificationQueueRef.current.push(newNotification);
    processQueue();
  }, [processQueue]);

  const clearNotification = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    const notification = currentNotificationRef.current;
    if (notification?.onComplete) {
      notification.onComplete();
    }

    currentNotificationRef.current = null;
    setCurrentNotification(null);
    isProcessingRef.current = false;

    processQueue();
  }, [processQueue]);

  const resetNotifications = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    notificationQueueRef.current = [];
    isProcessingRef.current = false;

    currentNotificationRef.current = null;
    setCurrentNotification(null);
  }, []);

  // Reads from ref so this callback is stable — does not trigger re-renders in consumers
  const isActionNotificationActive = useCallback(() => {
    return currentNotificationRef.current?.type === 'action' ||
           currentNotificationRef.current?.type === 'blind' ||
           currentNotificationRef.current?.type === 'deal';
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const value = useMemo(() => ({
    currentNotification,
    showNotification,
    clearNotification,
    resetNotifications,
    isActionNotificationActive,
  }), [currentNotification, showNotification, clearNotification, resetNotifications, isActionNotificationActive]);

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within NotificationProvider');
  }
  return context;
}
