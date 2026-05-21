import { parseApplicationAreas } from '@/lib/applicationAreas';
import { cn } from '@/lib/utils';

/** Readable chips for application_area (supports JSON array storage). */
export function ApplicationAreasDisplay({
  value,
  className,
  chipClassName,
  empty = '—',
}: {
  value: string | null | undefined;
  className?: string;
  chipClassName?: string;
  empty?: string;
}) {
  const areas = parseApplicationAreas(value);
  if (!areas.length) {
    return <span className="text-muted-foreground">{empty}</span>;
  }
  return (
    <div className={cn('flex flex-wrap gap-1.5 items-start', className)}>
      {areas.map((area) => (
        <span
          key={area}
          className={cn(
            'inline-flex max-w-full text-left px-2 py-0.5 rounded-md text-[11px] font-medium leading-snug',
            'bg-primary/10 text-primary border border-primary/20',
            chipClassName
          )}
        >
          {area}
        </span>
      ))}
    </div>
  );
}
