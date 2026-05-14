import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Bell, Loader2 } from 'lucide-react';
import { notificationService, type NotificationItem } from '@/services/notificationService';
import { useNotifications } from '@/context/NotificationContext';
import { cn } from '@/lib/utils';

function timeAgo(dateStr: string): string {
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return '';
  const diff = Date.now() - date.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

const typeColor: Record<NotificationItem['type'], string> = {
  success: 'border-l-green-500',
  error:   'border-l-red-500',
  warning: 'border-l-amber-500',
  info:    'border-l-primary',
};

/**
 * Self-contained notification panel used on dashboard overview pages.
 * Handles fetching, mark-as-read, navigation, and badge decrement automatically.
 */
export function InlineNotifications({ limit = 5 }: { limit?: number }) {
  const navigate = useNavigate();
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
      } catch { /* silent — UI already updated optimistically via state */ }
    }
    const dest = n.link ?? '/notifications';
    // If the link is an absolute URL (shouldn't happen in practice), fall back
    if (dest.startsWith('http')) {
      window.location.href = dest;
    } else {
      navigate(dest);
    }
  };

  return (
    <div className="bg-card border border-border rounded-2xl p-6">
      <div className="flex items-center justify-between mb-5">
        <h3 className="text-lg font-bold flex items-center gap-2">
          <Bell className="text-primary" size={20} /> Updates
        </h3>
        {unread > 0 && (
          <span className="bg-primary text-primary-foreground text-[10px] font-black px-2 py-0.5 rounded-full">
            {unread} New
          </span>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-8">
          <Loader2 className="animate-spin text-primary" size={20} />
        </div>
      ) : items.length === 0 ? (
        <p className="text-center py-6 text-sm text-muted-foreground italic">No recent notifications.</p>
      ) : (
        <div className="space-y-2">
          {items.map(n => (
            <button
              key={n.id}
              onClick={() => handleClick(n)}
              className={cn(
                'w-full text-left p-3 rounded-xl transition-all border-l-4',
                !n.is_read
                  ? cn('border-opacity-100', typeColor[n.type], 'bg-primary/5 hover:bg-primary/10')
                  : 'border-transparent bg-secondary/30 hover:bg-secondary/50'
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <p className={cn('text-xs font-bold leading-snug', !n.is_read ? 'text-foreground' : 'text-muted-foreground')}>
                  {n.title}
                </p>
                {!n.is_read && (
                  <span className="w-2 h-2 rounded-full bg-primary flex-shrink-0 mt-0.5" />
                )}
              </div>
              <p className="text-[11px] text-muted-foreground line-clamp-2 leading-relaxed mt-0.5">{n.message}</p>
              <p className="text-[9px] text-muted-foreground/50 mt-1.5 font-medium">{timeAgo(n.created_at)}</p>
            </button>
          ))}
          <Link
            to="/notifications"
            className="block text-center text-xs font-bold text-primary hover:underline pt-2"
          >
            View All Notifications
          </Link>
        </div>
      )}
    </div>
  );
}
