import { cn } from '@/lib/utils';
import { User, Calendar, Star } from 'lucide-react';
import type { DetailedAssessment, RubricCriterion, ScoreEntry } from '@/services/evaluationService';

interface Props {
  assessment: DetailedAssessment;
}

const SCORE_LABELS: Record<number, string> = { 1: 'Poor', 2: 'Below Avg', 3: 'Average', 4: 'Good', 5: 'Excellent' };

function scoreBadgeClass(score: number) {
  if (score >= 4) return 'bg-green-100 text-green-800 border-green-200';
  if (score >= 2.5) return 'bg-amber-100 text-amber-800 border-amber-200';
  return 'bg-red-100 text-red-800 border-red-200';
}

function weightedBadgeClass(score: number) {
  if (score >= 3.5) return 'text-green-600';
  if (score >= 2.5) return 'text-amber-600';
  return 'text-red-600';
}

export function AssessmentDetailCard({ assessment }: Props) {
  const submittedDate = new Date(assessment.submitted_at).toLocaleDateString('en-US', {
    year: 'numeric', month: 'short', day: 'numeric'
  });

  const criteriaMap = new Map<string, RubricCriterion>(
    (assessment.rubric_criteria ?? []).map(c => [c.name, c])
  );

  return (
    <div className="border border-border rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 bg-secondary/30 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold text-primary bg-primary/10 px-2.5 py-0.5 rounded-full">
              {assessment.ep_label ?? assessment.period_label}
            </span>
            <span className="text-xs text-muted-foreground font-medium">{assessment.rubric_name}</span>
          </div>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <User size={11} />
              {assessment.mentor_name}
            </span>
            <span className="flex items-center gap-1">
              <Calendar size={11} />
              {submittedDate}
            </span>
          </div>
        </div>
        <div className="text-right">
          <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-0.5">Score</p>
          <p className={cn('text-3xl font-black', weightedBadgeClass(assessment.weighted_score))}>
            {assessment.weighted_score.toFixed(2)}
            <span className="text-base font-medium text-muted-foreground"> / 5</span>
          </p>
        </div>
      </div>

      {/* Criteria breakdown */}
      <div className="divide-y divide-border">
        {(assessment.scores as ScoreEntry[]).map((entry, idx) => {
          const criterion = criteriaMap.get(entry.criterion_name);
          return (
            <div key={idx} className="px-5 py-3.5">
              <div className="flex items-start justify-between gap-3 mb-1.5">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">{entry.criterion_name}</p>
                  {criterion?.description && (
                    <p className="text-xs text-muted-foreground mt-0.5">{criterion.description}</p>
                  )}
                </div>
                <div className="shrink-0 flex items-center gap-1.5">
                  {criterion && (
                    <span className="text-xs text-muted-foreground border border-border px-1.5 py-0.5 rounded-full">
                      {criterion.weight}%
                    </span>
                  )}
                  <span className={cn('text-xs font-bold border px-2 py-0.5 rounded-full', scoreBadgeClass(entry.score))}>
                    <Star size={9} className="inline mr-0.5" />{entry.score}/5 · {SCORE_LABELS[entry.score]}
                  </span>
                </div>
              </div>
              {entry.comment && (
                <p className="text-xs text-muted-foreground bg-secondary/30 rounded-lg px-3 py-2 mt-2 italic">
                  "{entry.comment}"
                </p>
              )}
            </div>
          );
        })}
      </div>

      {/* Overall comment */}
      {assessment.overall_comment && (
        <div className="px-5 py-4 bg-secondary/10 border-t border-border">
          <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-2">Mentor's Overall Comment</p>
          <p className="text-sm text-foreground leading-relaxed">{assessment.overall_comment}</p>
        </div>
      )}
    </div>
  );
}
