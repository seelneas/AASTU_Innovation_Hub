import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Bell, CheckCircle2, AlertCircle, AlertTriangle, Info, Loader2 } from 'lucide-react';
import { notificationService } from '@/services/notificationService';
import type { NotificationItem } from '@/services/notificationService';
import { useNotifications } from '@/context/NotificationContext';
import { cn } from '@/lib/utils';

const iconMap = { success: CheckCircle2, error: AlertCircle, warning: AlertTriangle, info: Info };
const colorMap = { success: 'text-primary bg-primary/10', error: 'text-red-600 bg-red-100', warning: 'text-primary bg-amber-100', info: 'text-blue-600 bg-blue-100' };

function formatTimestamp(dateStr: string): string {
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return 'Unknown';
  const now = new Date();
  const isToday = date.toDateString() === now.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday = date.toDateString() === yesterday.toDateString();
  const time = date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  if (isToday) return `Today at ${time}`;
  if (isYesterday) return `Yesterday at ${time}`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) + ` at ${time}`;
}

export function Notifications() {
  const navigate = useNavigate();
  const { decrementCount, resetCount } = useNotifications();
  const [filter, setFilter] = useState('all');
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchNotifications = async () => {
      try {
        setLoading(true);
        const res = await notificationService.getNotifications({ limit: 50 });
        setItems(res.data);
      } catch (err) {
        console.error('Failed to load notifications:', err);
        setError('Failed to load notifications.');
      } finally { setLoading(false); }
    };
    fetchNotifications();
  }, []);

  const filtered = items.filter(n => {
    if (filter === 'all') return true;
    if (filter === 'unread') return !n.is_read;
    return n.type === filter;
  });

  const markAllRead = async () => {
    try {
      await notificationService.markAllAsRead();
      setItems(prev => prev.map(n => ({ ...n, is_read: true })));
      resetCount();
    } catch (err) { console.error('Failed to mark all read:', err); }
  };

  const handleRowClick = async (n: NotificationItem) => {
    if (!n.is_read) {
      try {
        await notificationService.markAsRead(n.id);
        setItems(prev => prev.map(item => item.id === n.id ? { ...item, is_read: true } : item));
        decrementCount(1);
      } catch (err) { console.error('Failed to mark read:', err); }
    }
    if (n.link) navigate(n.link);
  };

  if (loading) {
    return <div className="min-h-[60vh] flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-foreground">Notifications</h2>
        <button onClick={markAllRead} className="text-sm text-primary hover:underline">Mark all as read</button>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-2">
        {['all', 'unread', 'success', 'error', 'warning', 'info'].map(f => (
          <button key={f} onClick={() => setFilter(f)} className={cn('px-3 py-1.5 rounded-full text-xs font-medium capitalize transition-colors whitespace-nowrap', filter === f ? 'bg-primary text-white' : 'bg-card text-muted-foreground border border-border hover:bg-secondary')}>{f}</button>
        ))}
      </div>
      {error && <div className="text-center py-8 text-red-400 text-sm">{error}</div>}
      {!error && filtered.length === 0 && (
        <div className="text-center py-16">
          <Bell className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
          <p className="text-muted-foreground text-sm">{filter === 'all' ? 'No notifications yet' : `No ${filter} notifications`}</p>
        </div>
      )}
      <div className="space-y-2">
        {filtered.map((n, i) => {
          const Icon = iconMap[n.type];
          return (
            <motion.div
              key={n.id}
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}
              onClick={() => handleRowClick(n)}
              className={cn(
                'flex items-start gap-4 p-4 rounded-xl border transition-colors cursor-pointer',
                !n.is_read
                  ? 'bg-primary/5 border-primary/20 hover:bg-primary/10'
                  : 'bg-card border-border hover:bg-secondary'
              )}
            >
              <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0', colorMap[n.type])}><Icon className="w-5 h-5" /></div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p className={cn('text-sm font-semibold', !n.is_read ? 'text-foreground' : 'text-muted-foreground')}>{n.title}</p>
                  <span className="text-xs text-muted-foreground flex-shrink-0">{formatTimestamp(n.created_at)}</span>
                </div>
                <p className="text-sm text-muted-foreground mt-0.5">{n.message}</p>
              </div>
              {!n.is_read && (
                <span className="w-2 h-2 rounded-full bg-primary flex-shrink-0 mt-2" />
              )}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
