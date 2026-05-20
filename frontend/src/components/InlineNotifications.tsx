import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Inbox, Loader2, ChevronRight } from 'lucide-react';
import { notificationService, type NotificationItem } from '@/services/notificationService';
import { useNotifications } from '@/context/NotificationContext';
import { useAuth, getDashboardPath } from '@/context/AuthContext';
import { cn } from '@/lib/utils';

function timeAgo(dateStr: string): string {
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return '';
  const diff = Date.now() - date.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Now';
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return days === 1 ? 'Yday' : `${days}d`;
}

const typeDot: Record<NotificationItem['type'], string> = {
  success: 'bg-green-500',
  error:   'bg-red-500',
  warning: 'bg-amber-500',
  info:    'bg-blue-500',
};

/**
 * Compact email-style notification widget for dashboard overview panels.
 * Marks as read and navigates to the notification's link on click.
 */
export function InlineNotifications({ limit = 5, bare = false }: { limit?: number; bare?: boolean }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { decrementCount } = useNotifications();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    notificationService.getNotifications({ limit })
      .then(r => {
        setItems(r.data);
        setUnread(r.unread_count ?? r.data.filter(n => !n.is_read).length);
      })
      .catch(() => null)
      .finally(() => setLoading(false));
  }, [limit]);

  const handleClick = async (n: NotificationItem) => {
    if (!n.is_read) {
      try {
        await notificationService.markAsRead(n.id);
        setItems(prev => prev.map(item => item.id === n.id ? { ...item, is_read: true } : item));
        setUnread(prev => Math.max(0, prev - 1));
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

  const inner = (
    <>
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-1.5">
          <Inbox className="w-3.5 h-3.5 text-muted-foreground" />
          <p className="text-[10px] font-black uppercase tracking-[0.15em] text-muted-foreground">
            Inbox
          </p>
        </div>
        {unread > 0 && (
          <span className="bg-primary text-primary-foreground text-[10px] font-black px-2 py-0.5 rounded-full leading-none">
            {unread}
          </span>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-6">
          <Loader2 className="animate-spin text-primary" size={18} />
        </div>
      ) : items.length === 0 ? (
        <p className="py-6 text-xs text-muted-foreground italic text-center">No messages.</p>
      ) : (
        <div className="divide-y divide-border -mx-1">
          {items.map(n => (
            <button
              key={n.id}
              onClick={() => handleClick(n)}
              className="w-full text-left flex items-start gap-2 px-1 py-2.5 hover:bg-secondary/50 transition-colors rounded group"
            >
              {/* Unread dot */}
              <div className="flex-shrink-0 pt-[5px]">
                <span className={cn(
                  'block w-1.5 h-1.5 rounded-full',
                  !n.is_read ? typeDot[n.type] : 'bg-transparent'
                )} />
              </div>

              {/* Content */}
              <div className="flex-1 min-w-0">
                <div className="flex items-baseline justify-between gap-1">
                  <p className={cn(
                    'text-[11px] truncate',
                    !n.is_read ? 'font-bold text-foreground' : 'font-medium text-muted-foreground'
                  )}>
                    {n.title}
                  </p>
                  <span className="text-[9px] text-muted-foreground/50 flex-shrink-0">
                    {timeAgo(n.created_at)}
                  </span>
                </div>
                <p className="text-[10px] text-muted-foreground/60 truncate">
                  {n.message}
                </p>
              </div>

              {/* Chevron */}
              {n.link && (
                <ChevronRight className="w-3 h-3 text-muted-foreground/20 flex-shrink-0 mt-1 group-hover:text-muted-foreground/50 transition-colors" />
              )}
            </button>
          ))}

          <div className="pt-2.5 px-1">
            <Link
              to="/notifications"
              className="block text-center text-[10px] font-bold text-primary hover:underline"
            >
              Open Inbox →
            </Link>
          </div>
        </div>
      )}
    </>
  );

  if (bare) return <>{inner}</>;

  return (
    <div className="bg-card border border-border rounded-2xl p-5">
      {inner}
    </div>
  );
}
