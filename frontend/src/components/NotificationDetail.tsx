import { ChevronLeft, ArrowRight } from 'lucide-react';
import type { NotificationItem } from '@/services/notificationService';
import { resolveNotificationAction } from '@/lib/notificationDestinations';
import type { UserRole } from '@/types';
import { cn } from '@/lib/utils';

const typeBadge: Record<NotificationItem['type'], string> = {
  success: 'bg-green-500/10 text-green-700 border-green-500/20 dark:text-green-400',
  error: 'bg-red-500/10 text-red-700 border-red-500/20 dark:text-red-400',
  warning: 'bg-amber-500/10 text-amber-800 border-amber-500/20 dark:text-amber-400',
  info: 'bg-blue-500/10 text-blue-700 border-blue-500/20 dark:text-blue-400',
};

export function NotificationDetail({
  notification,
  role,
  sender,
  timeLabel,
  onBack,
  onAction,
}: {
  notification: NotificationItem;
  role: UserRole | string;
  sender: string;
  timeLabel: string;
  onBack: () => void;
  onAction: (path: string) => void;
}) {
  const action = resolveNotificationAction(notification, role);

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <button
        type="button"
        onClick={onBack}
        className="flex items-center gap-1 text-sm text-primary hover:underline"
      >
        <ChevronLeft className="w-4 h-4" />
        Back to inbox
      </button>

      <div className="bg-card border border-border rounded-2xl p-6 space-y-4">
        <div>
          <span
            className={cn(
              'inline-block text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded border mb-2',
              typeBadge[notification.type]
            )}
          >
            {notification.type}
          </span>
          <p className="text-xs text-muted-foreground">
            {sender} · {timeLabel}
          </p>
          <h2 className="text-xl font-bold text-foreground mt-2 leading-snug">{notification.title}</h2>
        </div>

        <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">{notification.message}</p>

        {action && (
          <button
            type="button"
            onClick={() => onAction(action.path)}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground text-sm font-semibold rounded-lg hover:bg-primary/90 transition-colors"
          >
            {action.label}
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}
