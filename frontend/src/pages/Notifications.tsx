import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Bell, CheckCircle2, AlertCircle, AlertTriangle, Info, Loader2 } from 'lucide-react';
import { notificationService } from '@/services/notificationService';
import type { NotificationItem } from '@/services/notificationService';
import { cn } from '@/lib/utils';

const iconMap = { success: CheckCircle2, error: AlertCircle, warning: AlertTriangle, info: Info };
const colorMap = { success: 'text-primary bg-primary/10', error: 'text-red-600 bg-red-100', warning: 'text-primary bg-amber-100', info: 'text-blue-600 bg-blue-100' };

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function Notifications() {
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
    } catch (err) { console.error('Failed to mark all read:', err); }
  };

  const markOneRead = async (id: string) => {
    try {
      await notificationService.markAsRead(id);
      setItems(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
    } catch (err) { console.error('Failed to mark read:', err); }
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
            <motion.div key={n.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}
              className={cn('flex items-start gap-4 p-4 rounded-xl border transition-colors', !n.is_read ? 'bg-primary/5 border-primary/20' : 'bg-card border-border')}>
              <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0', colorMap[n.type])}><Icon className="w-5 h-5" /></div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p className={cn('text-sm font-semibold', !n.is_read ? 'text-foreground' : 'text-muted-foreground')}>{n.title}</p>
                  <span className="text-xs text-muted-foreground flex-shrink-0">{timeAgo(n.created_at)}</span>
                </div>
                <p className="text-sm text-muted-foreground mt-0.5">{n.message}</p>
              </div>
              {!n.is_read && (
                <button onClick={() => markOneRead(n.id)} className="p-1.5 hover:bg-secondary rounded-lg text-muted-foreground flex-shrink-0"><CheckCircle2 className="w-4 h-4" /></button>
              )}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
