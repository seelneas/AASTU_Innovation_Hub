import { cn } from '@/lib/utils';
import { getPasswordChecks } from '@/lib/validation';

export function PasswordRequirementRow({ password }: { password: string }) {
  if (!password) return null;
  const checks = getPasswordChecks(password);
  return (
    <div className="mt-2 flex flex-wrap gap-1.5" role="list" aria-label="Password requirements">
      {checks.map((req) => (
        <span
          key={req.key}
          role="listitem"
          className={cn(
            'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium border transition-colors',
            req.met
              ? 'bg-primary/10 text-primary border-primary/35'
              : 'bg-muted/40 text-muted-foreground border-border'
          )}
        >
          <span aria-hidden>{req.met ? '✓' : '○'}</span>
          <span>{req.shortLabel ?? req.label}</span>
        </span>
      ))}
    </div>
  );
}
