import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { notificationService, type NotificationItem } from '@/services/notificationService';
import {
  getToastedNotificationIds,
  markNotificationsToasted,
} from '@/lib/notificationToasts';
import { useAuth } from './AuthContext';
import { useToast } from '@/hooks/useToast';

interface NotificationContextType {
  unreadCount: number;
  refreshUnreadCount: () => Promise<void>;
  decrementCount: (by?: number) => void;
  resetCount: () => void;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

const POLL_LIMIT = 25;
const POLL_MS = 30000;

function toastMessage(n: NotificationItem): string {
  const raw = n.title?.trim() || n.message?.trim() || 'New notification';
  return raw.length > 72 ? `${raw.slice(0, 69)}…` : raw;
}

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, user } = useAuth();
  const { addToast } = useToast();
  const [unreadCount, setUnreadCount] = useState(0);
  const userIdRef = useRef<string | null>(null);
  const isFirstPollRef = useRef(true);

  const pollUnreadAndToast = useCallback(async () => {
    if (!isAuthenticated || !user?.id) return;
    try {
      const res = await notificationService.getNotifications({
        unread_only: true,
        limit: POLL_LIMIT,
      });
      setUnreadCount(res.unread_count ?? 0);

      const unread = res.data.filter((n) => !n.is_read);
      const unreadIds = unread.map((n) => n.id);

      if (isFirstPollRef.current) {
        if (unreadIds.length) {
          markNotificationsToasted(user.id, unreadIds);
        }
        isFirstPollRef.current = false;
        return;
      }

      const toasted = getToastedNotificationIds(user.id);
      const fresh = unread.filter((n) => !toasted.has(n.id));
      if (!fresh.length) return;

      fresh.forEach((n, i) => {
        window.setTimeout(() => {
          addToast(n.type, toastMessage(n), 5000);
        }, i * 350);
      });
      markNotificationsToasted(
        user.id,
        fresh.map((n) => n.id)
      );
    } catch (err: unknown) {
      console.error('[Notifications] Failed to poll unread:', err);
    }
  }, [isAuthenticated, user?.id, addToast]);

  const refreshUnreadCount = useCallback(async () => {
    await pollUnreadAndToast();
  }, [pollUnreadAndToast]);

  useEffect(() => {
    if (!isAuthenticated) {
      setUnreadCount(0);
      userIdRef.current = null;
      isFirstPollRef.current = true;
      return;
    }

    if (user?.id && userIdRef.current && userIdRef.current !== user.id) {
      isFirstPollRef.current = true;
    }
    userIdRef.current = user?.id ?? null;

    pollUnreadAndToast();
    const interval = setInterval(pollUnreadAndToast, POLL_MS);
    return () => clearInterval(interval);
  }, [isAuthenticated, user?.id, pollUnreadAndToast]);

  const decrementCount = useCallback((by = 1) => {
    setUnreadCount((prev) => Math.max(0, prev - by));
  }, []);

  const resetCount = useCallback(() => setUnreadCount(0), []);

  return (
    <NotificationContext.Provider value={{ unreadCount, refreshUnreadCount, decrementCount, resetCount }}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error('useNotifications must be used within NotificationProvider');
  return ctx;
}
