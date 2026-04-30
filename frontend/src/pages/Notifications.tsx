import { useState } from 'react';
import { motion } from 'framer-motion';
import { Bell, CheckCircle2, AlertCircle, AlertTriangle, Info, X, Filter } from 'lucide-react';
import { notifications } from '@/lib/demo-data';
import { cn } from '@/lib/utils';

const iconMap = {
  success: CheckCircle2,
  error: AlertCircle,
  warning: AlertTriangle,
  info: Info
};

const colorMap = {
  success: 'text-primary bg-primary/10',
  error: 'text-red-600 bg-red-100',
  warning: 'text-primary bg-amber-100',
  info: 'text-blue-600 bg-blue-100'
};

export function Notifications() {
  const [filter, setFilter] = useState('all');
  const [items, setItems] = useState(notifications);

  const filtered = items.filter(n => {
    if (filter === 'all') return true;
    if (filter === 'unread') return !n.read;
    return n.type === filter;
  });

  const markAllRead = () => setItems(prev => prev.map(n => ({ ...n, read: true })));

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-foreground">Notifications</h2>
        <button
          onClick={markAllRead}
          className="text-sm text-primary hover:underline"
        >
          Mark all as read
        </button>
      </div>

      {/* Filters */}
      <div className="flex gap-2 overflow-x-auto pb-2">
        {['all', 'unread', 'success', 'error', 'warning', 'info'].map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={cn(
              'px-3 py-1.5 rounded-full text-xs font-medium capitalize transition-colors whitespace-nowrap',
              filter === f ? 'bg-primary text-white' : 'bg-card text-muted-foreground border border-border hover:bg-secondary'
            )}
          >
            {f}
          </button>
        ))}
      </div>

      {/* List */}
      <div className="space-y-2">
        {filtered.map((n, i) => {
          const Icon = iconMap[n.type];
          return (
            <motion.div
              key={n.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              className={cn(
                'flex items-start gap-4 p-4 rounded-xl border transition-colors',
                !n.read ? 'bg-primary/10/30 border-primary/20' : 'bg-card border-border'
              )}
            >
              <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0', colorMap[n.type])}>
                <Icon className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p className={cn('text-sm font-semibold', !n.read ? 'text-foreground' : 'text-muted-foreground')}>{n.title}</p>
                  <span className="text-xs text-muted-foreground flex-shrink-0">{n.timestamp}</span>
                </div>
                <p className="text-sm text-muted-foreground mt-0.5">{n.message}</p>
              </div>
              {!n.read && (
                <button
                  onClick={() => setItems(prev => prev.map(item => item.id === n.id ? { ...item, read: true } : item))}
                  className="p-1.5 hover:bg-secondary rounded-lg text-muted-foreground flex-shrink-0"
                >
                  <CheckCircle2 className="w-4 h-4" />
                </button>
              )}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
