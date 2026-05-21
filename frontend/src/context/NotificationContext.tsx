import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { notificationService } from '@/services/notificationService';
import { useAuth } from './AuthContext';
import { useToast } from '@/hooks/useToast';

interface NotificationContextType {
  unreadCount: number;
  refreshUnreadCount: () => Promise<void>;
  decrementCount: (by?: number) => void;
  resetCount: () => void;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

const LOGIN_TOAST_LIMIT = 5;

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, user } = useAuth();
  const { addToast } = useToast();
  const [unreadCount, setUnreadCount] = useState(0);
  const loginToastsShownRef = useRef<string | null>(null);

  const refreshUnreadCount = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const res = await notificationService.getNotifications({ unread_only: true, limit: 1 });
      setUnreadCount(res.unread_count ?? 0);
    } catch (err: unknown) {
      console.error('[Notifications] Failed to fetch unread count:', err);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) {
      setUnreadCount(0);
      loginToastsShownRef.current = null;
      return;
    }
    refreshUnreadCount();
    const interval = setInterval(refreshUnreadCount, 30000);
    return () => clearInterval(interval);
  }, [isAuthenticated, refreshUnreadCount]);

  useEffect(() => {
    if (!isAuthenticated || !user?.id) return;
    if (loginToastsShownRef.current === user.id) return;

    let cancelled = false;
    (async () => {
      try {
        const res = await notificationService.getNotifications({ unread_only: true, limit: LOGIN_TOAST_LIMIT });
        if (cancelled) return;
        const unread = res.data.filter((n) => !n.is_read);
        unread.slice(0, LOGIN_TOAST_LIMIT).forEach((n, i) => {
          window.setTimeout(() => {
            const raw = n.title?.trim() || n.message?.trim() || 'New notification';
            const text = raw.length > 72 ? `${raw.slice(0, 69)}…` : raw;
            addToast(n.type, text, 5000);
          }, i * 350);
        });
        loginToastsShownRef.current = user.id;
      } catch {
        /* silent */
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, user?.id, addToast]);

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
