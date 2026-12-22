// app/poker/lib/providers/notification-provider.tsx

'use client';

import { createContext, useContext, useState, useEffect, useCallback, useMemo, ReactNode, useRef } from 'react';
import type { PokerNotificationPayload } from '@/app/lib/socket/events';

// Notification types
export type NotificationType = 'blind' | 'deal' | 'action' | 'info' | 'countdown';

export interface Notification {
  id: string;
  message: string;
  type: NotificationType;
  timestamp: number;
  duration: number; // Duration in ms (default 5000)
  metadata?: PokerNotificationPayload;
  onComplete?: () => void; // Callback when notification timer completes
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

  // Process the notification queue
  const processQueue = useCallback(() => {
    // If already processing or queue is empty, return
    if (isProcessingRef.current || notificationQueueRef.current.length === 0) {
      return;
    }

    isProcessingRef.current = true;

    const nextNotification = notificationQueueRef.current.shift()!;

    // Keep ref in sync synchronously so isActionNotificationActive() reads the right value
    // immediately (before React re-renders), avoiding a one-render stale window.
    currentNotificationRef.current = nextNotification;
    setCurrentNotification(nextNotification);

    // Auto-clear after duration and execute callback
    timerRef.current = setTimeout(() => {

      // Execute onComplete callback if present
      if (nextNotification.onComplete) {
        try {
          nextNotification.onComplete();
        } catch (error) {
          console.error('[NotificationProvider] ❌ onComplete callback error:', error);
        }
      }

      currentNotificationRef.current = null;
      setCurrentNotification(null);
      timerRef.current = null;
      isProcessingRef.current = false;

      // Process next notification in queue
      processQueue();
    }, nextNotification.duration);
  }, []);

  // Add a new notification to the queue
  const showNotification = useCallback((
    notification: Omit<Notification, 'id' | 'timestamp'>
  ) => {
    const newNotification: Notification = {
      ...notification,
      id: `${Date.now()}-${Math.random()}`,
      timestamp: Date.now(),
      duration: notification.duration ?? 5000, // Default 5 seconds
    };

    // Add to queue
    notificationQueueRef.current.push(newNotification);

    // Start processing if not already processing
    processQueue();
  }, [processQueue]);

  // Clear current notification and process next in queue
  const clearNotification = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    // Execute callback if present
    const notification = currentNotificationRef.current;
    if (notification?.onComplete) {
      notification.onComplete();
    }

    currentNotificationRef.current = null;
    setCurrentNotification(null);
    isProcessingRef.current = false;

    // Process next notification in queue
    processQueue();
  }, [processQueue]);

  // Reset all notifications (for game reset)
  const resetNotifications = useCallback(() => {

    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    // Clear the queue
    notificationQueueRef.current = [];
    isProcessingRef.current = false;

    currentNotificationRef.current = null;
    setCurrentNotification(null);
  }, []);

  // Check if an action notification is currently active
  // Reads from ref so this callback is stable — does not trigger re-renders in consumers
  const isActionNotificationActive = useCallback(() => {
    return currentNotificationRef.current?.type === 'action' ||
           currentNotificationRef.current?.type === 'blind' ||
           currentNotificationRef.current?.type === 'deal';
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const value = useMemo(() => ({
    currentNotification,
    showNotification,
    clearNotification,
    resetNotifications,
    isActionNotificationActive,
  }), [currentNotification, showNotification, clearNotification, resetNotifications]);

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
