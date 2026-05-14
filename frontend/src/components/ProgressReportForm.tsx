import { useState } from 'react';
import { Loader2, Send, CheckCircle2 } from 'lucide-react';
import { submitProgressReport, type ProgressReportPayload, type ProgressReport } from '@/services/evaluationService';

interface Props {
  periodId: string;
  periodLabel: string;
  onSubmitted: (report: ProgressReport) => void;
}

export function ProgressReportForm({ periodId, periodLabel, onSubmitted }: Props) {
  const [completed, setCompleted] = useState('');
  const [blockers, setBlockers] = useState('');
  const [nextSteps, setNextSteps] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async () => {
    setError('');
    if (!completed.trim()) {
      setError('Please describe what you completed this period.');
      return;
    }
    setSubmitting(true);
    try {
      const payload: ProgressReportPayload = {
        completed: completed.trim(),
        blockers: blockers.trim() || undefined,
        next_steps: nextSteps.trim() || undefined,
      };
      const result = await submitProgressReport(periodId, payload);
      onSubmitted(result.data);
    } catch (err: any) {
      const msg = err?.response?.data?.error?.message;
      if (err?.response?.status === 409) {
        setError('A progress report has already been submitted for this period.');
      } else if (err?.response?.status === 400 && msg?.includes('not currently open')) {
        setError('This evaluation period is not currently open for submissions.');
      } else {
        setError(msg || 'Failed to submit progress report.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">
        Submit your progress report for <span className="font-bold text-foreground">"{periodLabel}"</span>. Your mentor will review this before evaluating your project.
      </p>

      <div>
        <label className="block text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1.5">
          What did you complete? <span className="text-red-500">*</span>
        </label>
        <textarea
          rows={4}
          className="w-full px-3 py-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
          placeholder="Describe the work you completed this period — what was built, tested, or validated…"
          value={completed}
          onChange={e => setCompleted(e.target.value)}
        />
      </div>

      <div>
        <label className="block text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1.5">Blockers & Challenges</label>
        <textarea
          rows={3}
          className="w-full px-3 py-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
          placeholder="Any technical, resource, or team challenges you faced (optional)…"
          value={blockers}
          onChange={e => setBlockers(e.target.value)}
        />
      </div>

      <div>
        <label className="block text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1.5">Next Steps</label>
        <textarea
          rows={3}
          className="w-full px-3 py-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
          placeholder="What are you planning to work on next? (optional)…"
          value={nextSteps}
          onChange={e => setNextSteps(e.target.value)}
        />
      </div>

      {error && (
        <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-3">{error}</p>
      )}

      <button
        onClick={handleSubmit}
        disabled={submitting}
        className="w-full flex items-center justify-center gap-2 py-2.5 text-sm font-bold bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 transition disabled:opacity-60"
      >
        {submitting ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
        Submit Progress Report
      </button>

      <p className="text-[10px] text-center text-muted-foreground flex items-center justify-center gap-1">
        <CheckCircle2 size={10} />
        Once submitted, your report cannot be edited. Your mentor will be notified.
      </p>
    </div>
  );
}
