import { CheckCircle2, Clock, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ComplianceRow } from '@/services/evaluationService';

interface Props {
  rows: ComplianceRow[];
  loading: boolean;
}

function StatusChip({ done, label }: { done: boolean; label: string }) {
  return (
    <span className={cn(
      'inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full border',
      done
        ? 'bg-green-50 text-green-700 border-green-200'
        : 'bg-amber-50 text-amber-700 border-amber-200'
    )}>
      {done ? <CheckCircle2 size={10} /> : <Clock size={10} />}
      {label}
    </span>
  );
}

export function ComplianceTable({ rows, loading }: Props) {
  const total = rows.length;
  const reportsDone = rows.filter(r => r.progress_report_id).length;
  const evalsDone = rows.filter(r => r.assessment_id).length;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-10 gap-2 text-muted-foreground text-sm">
        <Loader2 size={16} className="animate-spin" /> Loading compliance data…
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <p className="text-sm text-muted-foreground text-center py-8">
        No active mentor-startup pairs found for this period.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {/* Summary bar */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Total Pairs', value: total, color: 'text-foreground' },
          { label: 'Reports Submitted', value: `${reportsDone}/${total}`, color: reportsDone === total ? 'text-green-600' : 'text-amber-600' },
          { label: 'Evaluated', value: `${evalsDone}/${total}`, color: evalsDone === total ? 'text-green-600' : 'text-amber-600' },
        ].map(stat => (
          <div key={stat.label} className="bg-secondary/20 rounded-xl px-4 py-3 text-center">
            <p className={cn('text-xl font-black', stat.color)}>{stat.value}</p>
            <p className="text-xs text-muted-foreground font-medium mt-0.5">{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="border border-border rounded-2xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-secondary/30">
            <tr>
              <th className="text-left px-4 py-3 text-xs font-bold text-muted-foreground uppercase tracking-widest">Mentor</th>
              <th className="text-left px-4 py-3 text-xs font-bold text-muted-foreground uppercase tracking-widest">Startup</th>
              <th className="text-center px-4 py-3 text-xs font-bold text-muted-foreground uppercase tracking-widest">Progress Report</th>
              <th className="text-center px-4 py-3 text-xs font-bold text-muted-foreground uppercase tracking-widest">Evaluation</th>
              <th className="text-center px-4 py-3 text-xs font-bold text-muted-foreground uppercase tracking-widest">Score</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((row, i) => (
              <tr key={i} className="hover:bg-secondary/10 transition-colors">
                <td className="px-4 py-3 font-medium text-foreground">{row.mentor_name}</td>
                <td className="px-4 py-3">
                  <p className="font-medium text-foreground">{row.startup_name}</p>
                  <p className="text-xs text-muted-foreground">{row.founder_name}</p>
                </td>
                <td className="px-4 py-3 text-center">
                  <StatusChip done={!!row.progress_report_id} label={row.progress_report_id ? 'Submitted' : 'Pending'} />
                  {row.report_submitted_at && (
                    <p className="text-[10px] text-muted-foreground mt-1">
                      {new Date(row.report_submitted_at).toLocaleDateString()}
                    </p>
                  )}
                </td>
                <td className="px-4 py-3 text-center">
                  <StatusChip done={!!row.assessment_id} label={row.assessment_id ? 'Done' : 'Pending'} />
                  {row.assessment_submitted_at && (
                    <p className="text-[10px] text-muted-foreground mt-1">
                      {new Date(row.assessment_submitted_at).toLocaleDateString()}
                    </p>
                  )}
                </td>
                <td className="px-4 py-3 text-center">
                  {row.weighted_score != null ? (
                    (() => {
                      const score = parseFloat(String(row.weighted_score));
                      return (
                        <span className={cn(
                          'text-sm font-black',
                          score >= 3.5 ? 'text-green-600' : score >= 2.5 ? 'text-amber-600' : 'text-red-600'
                        )}>
                          {score.toFixed(2)}<span className="text-xs font-normal text-muted-foreground">/5</span>
                        </span>
                      );
                    })()
                  ) : (
                    <span className="text-xs text-muted-foreground">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
