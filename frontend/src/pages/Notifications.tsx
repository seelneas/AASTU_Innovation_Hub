import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Inbox, CheckCheck, ChevronRight, Loader2, Bell } from 'lucide-react';
import { notificationService } from '@/services/notificationService';
import type { NotificationItem } from '@/services/notificationService';
import { useNotifications } from '@/context/NotificationContext';
import { useAuth, getDashboardPath } from '@/context/AuthContext';
import { cn } from '@/lib/utils';

function timeAgo(dateStr: string): string {
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return '';
  const diff = Date.now() - date.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function getSender(n: NotificationItem): string {
  const t = (n.title + ' ' + n.message).toLowerCase();
  if (t.includes('grant')) return 'Grant Office';
  if (t.includes('application')) return 'Applications';
  if (t.includes('mentor')) return 'Mentor Office';
  if (t.includes('advisor')) return 'Advisory Team';
  if (t.includes('stage') || t.includes('advanced') || t.includes('graduated')) return 'Coordinator';
  if (t.includes('evaluation') || t.includes('progress')) return 'Evaluation Team';
  if (t.includes('competition')) return 'Competitions';
  if (t.includes('document') || t.includes('proposal')) return 'Document Center';
  if (t.includes('resource')) return 'Resource Office';
  if (t.includes('budget') || t.includes('approval')) return 'Finance Office';
  if (t.includes('reminder') || t.includes('deadline')) return 'Reminders';
  return 'AASTU System';
}

const typeDot: Record<NotificationItem['type'], string> = {
  success: 'bg-green-500',
  error:   'bg-red-500',
  warning: 'bg-amber-500',
  info:    'bg-blue-500',
};

type FilterType = 'all' | 'unread' | NotificationItem['type'];

const FILTERS: { key: FilterType; label: string }[] = [
  { key: 'all',     label: 'All' },
  { key: 'unread',  label: 'Unread' },
  { key: 'info',    label: 'Info' },
  { key: 'success', label: 'Success' },
  { key: 'warning', label: 'Warning' },
  { key: 'error',   label: 'Alerts' },
];

export function Notifications() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { decrementCount, resetCount } = useNotifications();
  const [filter, setFilter] = useState<FilterType>('all');
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    notificationService.getNotifications({ limit: 50 })
      .then(res => setItems(res.data))
      .catch(() => setError('Failed to load notifications.'))
      .finally(() => setLoading(false));
  }, []);

  const filtered = items.filter(n => {
    if (filter === 'all') return true;
    if (filter === 'unread') return !n.is_read;
    return n.type === filter;
  });

  const unreadCount = items.filter(n => !n.is_read).length;

  const markAllRead = async () => {
    try {
      await notificationService.markAllAsRead();
      setItems(prev => prev.map(n => ({ ...n, is_read: true })));
      resetCount();
    } catch { /* silent */ }
  };

  const handleClick = async (n: NotificationItem) => {
    if (!n.is_read) {
      try {
        await notificationService.markAsRead(n.id);
        setItems(prev => prev.map(item => item.id === n.id ? { ...item, is_read: true } : item));
        decrementCount(1);
      } catch { /* silent */ }
    }
    const dest = n.link ?? getDashboardPath(user?.role ?? '');
    if (dest.startsWith('http')) {
      window.location.href = dest;
    } else {
      navigate(dest);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Inbox className="w-5 h-5 text-primary" />
          <h2 className="text-xl font-bold">Inbox</h2>
          {unreadCount > 0 && (
            <span className="bg-primary text-primary-foreground text-xs font-bold px-2 py-0.5 rounded-full leading-none">
              {unreadCount}
            </span>
          )}
        </div>
        {unreadCount > 0 && (
          <button
            onClick={markAllRead}
            className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            Mark all read
          </button>
        )}
      </div>

      {/* Filter chips */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {FILTERS.map(f => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={cn(
              'px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors',
              filter === f.key
                ? 'bg-primary text-primary-foreground'
                : 'bg-card text-muted-foreground border border-border hover:bg-secondary'
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Error */}
      {error && (
        <div className="text-center py-8 text-red-400 text-sm">{error}</div>
      )}

      {/* Empty state */}
      {!error && filtered.length === 0 && (
        <div className="text-center py-20">
          <Bell className="w-10 h-10 text-muted-foreground/20 mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">
            {filter === 'all' ? 'Your inbox is empty' : `No ${filter} messages`}
          </p>
        </div>
      )}

      {/* Email list */}
      {filtered.length > 0 && (
        <div className="bg-card border border-border rounded-2xl overflow-hidden divide-y divide-border">
          <AnimatePresence initial={false}>
            {filtered.map((n, i) => (
              <motion.button
                key={n.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: i * 0.02 }}
                onClick={() => handleClick(n)}
                className={cn(
                  'w-full text-left flex items-start gap-3 px-4 py-3.5 transition-colors group',
                  !n.is_read
                    ? 'bg-primary/[0.03] hover:bg-primary/[0.07]'
                    : 'hover:bg-secondary/50'
                )}
              >
                {/* Unread indicator */}
                <div className="flex-shrink-0 w-2 pt-[7px]">
                  {!n.is_read && (
                    <span className={cn('block w-2 h-2 rounded-full', typeDot[n.type])} />
                  )}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  {/* Sender + timestamp */}
                  <div className="flex items-baseline justify-between gap-2 mb-0.5">
                    <span className={cn(
                      'text-xs truncate',
                      !n.is_read ? 'font-bold text-foreground' : 'font-semibold text-muted-foreground'
                    )}>
                      {getSender(n)}
                    </span>
                    <span className="text-[10px] text-muted-foreground/60 flex-shrink-0">
                      {timeAgo(n.created_at)}
                    </span>
                  </div>

                  {/* Subject */}
                  <p className={cn(
                    'text-sm truncate',
                    !n.is_read ? 'font-semibold text-foreground' : 'font-medium text-muted-foreground'
                  )}>
                    {n.title}
                  </p>

                  {/* Preview */}
                  <p className="text-xs text-muted-foreground/60 truncate mt-0.5">
                    {n.message}
                  </p>
                </div>

                {/* Chevron */}
                <div className="flex-shrink-0 pt-2">
                  <ChevronRight className={cn(
                    'w-4 h-4 transition-colors',
                    n.link
                      ? 'text-muted-foreground/30 group-hover:text-muted-foreground'
                      : 'text-transparent'
                  )} />
                </div>
              </motion.button>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
