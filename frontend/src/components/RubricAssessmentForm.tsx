import { useState } from 'react';
import { Loader2, Send, Lock } from 'lucide-react';
import { cn } from '@/lib/utils';
import { submitAssessment, type EvaluationRubric, type RubricCriterion, type ScoreEntry } from '@/services/evaluationService';

interface Props {
  rubric: EvaluationRubric;
  /** Frozen criteria from the period's snapshot — takes precedence over rubric.criteria */
  periodCriteria?: RubricCriterion[];
  startupId: string;
  startupName: string;
  onSubmitted: () => void;
  onCancel: () => void;
  evaluationPeriodId?: string;
  progressReportId?: string;
  periodLabel?: string;
}

const SCORE_LABELS: Record<number, string> = { 1: 'Poor', 2: 'Below Avg', 3: 'Average', 4: 'Good', 5: 'Excellent' };

export function RubricAssessmentForm({ rubric, periodCriteria, startupId, startupName, onSubmitted, onCancel, evaluationPeriodId, progressReportId, periodLabel: defaultPeriodLabel }: Props) {
  // Use the period's frozen snapshot; fall back to live rubric criteria
  const activeCriteria = periodCriteria ?? rubric.criteria;
  const usingSnapshot = !!periodCriteria;

  const [periodLabel, setPeriodLabel] = useState(defaultPeriodLabel ?? '');
  const [scores, setScores] = useState<ScoreEntry[]>(
    activeCriteria.map(c => ({ criterion_name: c.name, score: 3, comment: '' }))
  );
  const [overallComment, setOverallComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const setScore = (idx: number, score: number) =>
    setScores(prev => prev.map((s, i) => i === idx ? { ...s, score } : s));

  const setComment = (idx: number, comment: string) =>
    setScores(prev => prev.map((s, i) => i === idx ? { ...s, comment } : s));

  const weightedPreview = activeCriteria.reduce((total, c, idx) => {
    return total + (scores[idx]?.score ?? 3) / 5 * c.weight;
  }, 0);

  const handleSubmit = async () => {
    setError('');
    if (!periodLabel.trim()) { setError('Period label is required (e.g. "Month 3" or "Q2 2026").'); return; }
    setSubmitting(true);
    try {
      await submitAssessment(rubric.id, {
        startup_id: startupId,
        period_label: periodLabel,
        scores,
        overall_comment: overallComment,
        evaluation_period_id: evaluationPeriodId,
        progress_report_id: progressReportId,
      });
      onSubmitted();
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Failed to submit assessment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-0.5">Evaluating</p>
          <p className="text-base font-black text-foreground">{startupName}</p>
          {usingSnapshot && (
            <span className="inline-flex items-center gap-1 mt-1 text-[10px] font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-full">
              <Lock size={9} /> Period criteria
            </span>
          )}
        </div>
        <div className="text-right">
          <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-0.5">Preview Score</p>
          <p className={cn('text-2xl font-black', weightedPreview / 20 >= 3.5 ? 'text-green-600' : weightedPreview / 20 >= 2.5 ? 'text-amber-600' : 'text-red-600')}>
            {(weightedPreview / 20).toFixed(2)}<span className="text-sm font-medium text-muted-foreground"> / 5</span>
          </p>
        </div>
      </div>

      <div>
        <label className="block text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1.5">Period Label</label>
        <input
          className="w-full px-3 py-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-60 disabled:cursor-not-allowed"
          placeholder="e.g. Month 3, Q2 2026"
          value={periodLabel}
          onChange={e => setPeriodLabel(e.target.value)}
          disabled={!!defaultPeriodLabel}
        />
      </div>

      <div className="space-y-4">
        {activeCriteria.map((criterion, idx) => (
          <div key={criterion.name} className="bg-secondary/20 rounded-2xl p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-bold text-foreground">{criterion.name}</p>
                {criterion.description && (
                  <p className="text-xs text-muted-foreground mt-0.5">{criterion.description}</p>
                )}
              </div>
              <span className="shrink-0 text-xs font-bold text-muted-foreground bg-background border border-border px-2 py-0.5 rounded-full">
                {criterion.weight}%
              </span>
            </div>

            {/* Score selector */}
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map(s => (
                <button
                  key={s}
                  onClick={() => setScore(idx, s)}
                  className={cn(
                    'flex-1 py-2 rounded-xl text-xs font-bold transition border',
                    scores[idx].score === s
                      ? 'bg-primary text-primary-foreground border-primary shadow'
                      : 'bg-background text-muted-foreground border-border hover:border-primary/50 hover:text-primary'
                  )}
                >
                  {s}
                </button>
              ))}
            </div>
            <p className="text-[10px] text-center text-muted-foreground font-medium">
              {SCORE_LABELS[scores[idx].score]}
            </p>

            <input
              className="w-full px-3 py-2 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
              placeholder="Optional comment for this criterion…"
              value={scores[idx].comment || ''}
              onChange={e => setComment(idx, e.target.value)}
            />
          </div>
        ))}
      </div>

      <div>
        <label className="block text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1.5">Overall Comment</label>
        <textarea
          rows={3}
          className="w-full px-3 py-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
          placeholder="Overall assessment notes…"
          value={overallComment}
          onChange={e => setOverallComment(e.target.value)}
        />
      </div>

      {error && (
        <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-3">{error}</p>
      )}

      <div className="flex gap-3 justify-end pt-2">
        <button onClick={onCancel} className="px-5 py-2 text-sm font-bold border border-border rounded-xl hover:bg-secondary transition">
          Cancel
        </button>
        <button
          onClick={handleSubmit}
          disabled={submitting}
          className="flex items-center gap-2 px-5 py-2 text-sm font-bold bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 transition disabled:opacity-60"
        >
          {submitting ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
          Submit Assessment
        </button>
      </div>
    </div>
  );
}
