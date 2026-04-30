import { cn } from '@/lib/utils';

interface StatusBadgeProps {
  status: 'pending' | 'approved' | 'rejected' | 'in-progress' | 'overdue';
  className?: string;
}

const statusMap = {
  pending: { text: 'Pending', class: 'bg-amber-100 text-amber-700' },
  approved: { text: 'Approved', class: 'bg-primary text-primary-foreground' },
  rejected: { text: 'Rejected', class: 'bg-red-100 text-red-700' },
  'in-progress': { text: 'In Progress', class: 'bg-blue-100 text-blue-700' },
  overdue: { text: 'Overdue', class: 'bg-orange-100 text-orange-700' }
};

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const config = statusMap[status];
  return (
    <span className={cn('inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold', config.class, className)}>
      {config.text}
    </span>
  );
}
