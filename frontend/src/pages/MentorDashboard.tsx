import { useState, useEffect, useCallback } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ClipboardCheck, Users, Clock, CheckCircle2, XCircle,
  AlertCircle, ArrowLeft, ChevronRight, Loader2, Eye, Search, Filter,
  FileText, Calendar, RotateCcw, X, Building2, BookOpen,
  Send, RefreshCw, Download, BarChart2, Package, Star,
  Plus, Trash2, PenLine, Boxes, MapPin, Lock,
  Sparkles, ExternalLink,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { InlineNotifications } from '@/components/InlineNotifications';
import { applicationService } from '@/services/applicationService';
import type { MentorStats, ApplicationListItem, ApplicationDetail } from '@/services/applicationService';
import { cn } from '@/lib/utils';
import { formatApplicationAreasDisplay } from '@/lib/applicationAreas';
import {
  listRubrics, getAssessments, getMyStartups, listPeriods, getPeriodPendingEvaluations,
  getMentorActionSummary, getApplicationEvaluationCriteria, submitApplicationEvaluation,
  getApplicationEvaluations,
  type EvaluationRubric, type RubricAssessment, type EvaluationPeriod, type PendingEval,
  type MentorStartupActionSummary, type ApplicationCriterion, type ApplicationEvaluation,
  type ApplicationEvaluationScore,
} from '@/services/evaluationService';
import {
  MENTOR_PANELS,
  actionCountForPanel,
  mentorStartupsListPath,
  mentorStartupPath,
  type MentorStartupPanel,
} from '@/lib/mentorWorkspace';
import { RubricAssessmentForm } from '@/components/RubricAssessmentForm';
import { listEvents, registerForEvent, cancelRegistration, type EventItem } from '@/services/eventService';
import { EventAttendancePanel } from '@/components/EventAttendancePanel';
import {
  getIncomingRequests, reviewRequest, type ResourceRequest,
  getMyListings, createListing, updateListing, deleteListing,
  type ResourceListing, type CreateListingPayload,
} from '@/services/resourceService';
import {
  getMentorReviewQueue, getMentorReviewedDocs, reviewDocument, getMentorCompletedAgreements,
  getAwardLetterPrefill, issueAwardLetter, fetchPdfBlobUrl,
  getMentorAgreementStartups, mentorGenerateAgreementLetter, saveDocument,
  type MentorAgreementStartup,
} from '@/services/incubationDocService';
import { AgreementForm } from '@/components/IncubationDocumentForm';
import { AgreementLetterTemplate, AwardLetterTemplate, ProposalTemplate } from '@/components/DocumentTemplates';
import { getMentorEvidenceQueue, getMentorCompletedEvidence, verifyEvidence } from '@/services/grantService';
import {
  scrapeOpportunities, listOpportunities, publishOpportunity, deleteOpportunity,
  type ScrapedOpportunity, type PublishedOpportunity,
} from '@/services/opportunityService';
import { DocStatusBadge } from '@/components/ScrollToSign';
import type { IncubationDocument, GrantEvidence } from '@/types';
import { MentorAIReviewSidebar } from '@/components/MentorAIReviewSidebar';

const statusConfig: Record<string, { label: string; color: string; icon: React.ElementType }> = {
  submitted: { label: 'Pending Review', color: 'bg-blue-100 text-blue-700', icon: Clock },
  under_review: { label: 'Under Review', color: 'bg-amber-100 text-amber-700', icon: Eye },
  approved: { label: 'Approved', color: 'bg-green-100 text-green-700', icon: CheckCircle2 },
  rejected: { label: 'Rejected', color: 'bg-red-100 text-red-700', icon: XCircle },
  revision_requested: { label: 'Revision Needed', color: 'bg-orange-100 text-orange-700', icon: AlertCircle },
};

function timeAgo(dateStr: string): string {
  if (!dateStr) return '';
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

// ─── Review Page (full-page, replaces side-panel modal) ─────────────────────

interface ReviewPageProps {
  appId: string;
  onClose: () => void;
  onSuccess: () => void;
}

function ReviewPage({ appId, onClose, onSuccess }: ReviewPageProps) {
  const [detail, setDetail] = useState<ApplicationDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [criteria, setCriteria] = useState<ApplicationCriterion[]>([]);
  const [scores, setScores] = useState<Record<string, string>>({});
  const [generalComment, setGeneralComment] = useState('');
  const [existingEval, setExistingEval] = useState<ApplicationEvaluation | null>(null);

  useEffect(() => {
    Promise.all([
      applicationService.getApplication(appId),
      getApplicationEvaluationCriteria(),
      getApplicationEvaluations(appId),
    ])
      .then(([app, criRes, evalRes]) => {
        setDetail(app);
        setCriteria(criRes.data);
        const myEval = evalRes.data[0] ?? null;
        setExistingEval(myEval);
        if (myEval) {
          const pre: Record<string, string> = {};
          myEval.scores.forEach((s: ApplicationEvaluationScore) => { pre[s.criterion] = String(s.score); });
          setScores(pre);
          setGeneralComment(myEval.general_comment ?? '');
        } else {
          const initial: Record<string, string> = {};
          criRes.data.forEach((c: ApplicationCriterion) => { initial[c.name] = ''; });
          setScores(initial);
        }
      })
      .catch(() => setError('Failed to load application.'))
      .finally(() => setLoading(false));
  }, [appId]);

  const total = criteria.reduce((sum, c) => {
    const v = parseFloat(scores[c.name] ?? '');
    return sum + (isNaN(v) ? 0 : v);
  }, 0);

  const allFilled = criteria.length > 0 && criteria.every(c => {
    const v = parseFloat(scores[c.name] ?? '');
    return !isNaN(v) && v >= 0 && v <= c.max_score;
  });

  const handleSubmit = async () => {
    if (!allFilled) return;
    setSubmitting(true);
    setError('');
    try {
      const numericScores: Record<string, number> = {};
      criteria.forEach(c => { numericScores[c.name] = parseFloat(scores[c.name]); });
      const res = await submitApplicationEvaluation(appId, {
        scores: numericScores,
        general_comment: generalComment.trim() || undefined,
      });
      setSuccessMsg(`Evaluation submitted! Your total score: ${res.data.total_score}/100.`);
      setExistingEval({
        id: '', application_id: appId, mentor_id: '', mentor_name: '', assigned_area: '',
        scores: [], total_score: res.data.total_score, general_comment: generalComment || null,
        submitted_at: new Date().toISOString(),
      });
      onSuccess();
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Failed to submit evaluation.');
    } finally {
      setSubmitting(false);
    }
  };

  const alreadySubmitted = !!existingEval?.submitted_at;
  const [step, setStep] = useState<'application' | 'evaluate'>('application');

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 16 }}
      className="space-y-6"
    >
      {/* Back button */}
      <button
        onClick={step === 'evaluate' ? () => setStep('application') : onClose}
        className="flex items-center gap-1.5 text-sm font-bold text-muted-foreground hover:text-foreground transition"
      >
        ← {step === 'evaluate' ? 'Back to Application' : 'Back to Applications'}
      </button>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-32">
          <Loader2 className="w-10 h-10 animate-spin text-primary mb-4" />
          <p className="text-sm text-muted-foreground">Loading application...</p>
        </div>
      ) : !detail ? (
        <div className="text-center py-24 text-red-500">
          <AlertCircle className="w-10 h-10 mx-auto mb-3" />
          <p className="font-bold">{error || 'Application not found.'}</p>
        </div>
      ) : step === 'application' ? (
        <>
          <MentorAIReviewSidebar
            applicationId={appId}
            onUseSuggestedNotes={(text) => !alreadySubmitted && setGeneralComment(text)}
          />
          <div className="space-y-5">
            {/* Applicant info */}
            <div className="bg-card border border-border rounded-2xl p-6">
              <div className="flex items-start gap-4">
                <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center font-black text-primary text-xl flex-shrink-0">
                  {detail.full_name?.charAt(0) || '?'}
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-lg font-bold text-foreground">{detail.project_title}</h2>
                  <p className="text-sm text-muted-foreground mt-0.5">{detail.full_name} · {detail.department}</p>
                  <p className="text-xs text-muted-foreground">{detail.school_college} · Year {detail.year_of_study}</p>
                </div>
                <span className={cn('px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wide flex-shrink-0', statusConfig[detail.status]?.color)}>
                  {statusConfig[detail.status]?.label}
                </span>
              </div>
            </div>

            {/* Content sections */}
            {[
              { title: 'Innovation Summary', content: detail.short_summary },
              { title: 'Background & Justification', content: detail.background_justification },
              { title: 'General Objective', content: detail.general_objective },
              { title: 'Specific Objectives', content: detail.specific_objectives },
              { title: 'Application Area', content: formatApplicationAreasDisplay(detail.application_area) || '—' },
              { title: 'Methodology', content: detail.methodology },
              { title: 'Expected Output', content: detail.expected_output },
              { title: 'Timeline / Work Plan', content: detail.timeline_workplan },
              { title: 'Budget & Materials', content: detail.budget_materials },
            ].map(({ title, content }) => content && (
              <div key={title} className="bg-card border border-border rounded-2xl p-5 space-y-2">
                <h4 className="text-[10px] font-black uppercase tracking-[0.15em] text-primary">{title}</h4>
                <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">{content}</p>
              </div>
            ))}

            {/* Attachments */}
            {(detail.gantt_chart_original_name || detail.budget_table_original_name) && (
              <div className="bg-card border border-border rounded-2xl p-5 space-y-3">
                <h4 className="text-[10px] font-black uppercase tracking-[0.15em] text-primary">Attachments</h4>
                <div className="flex flex-wrap gap-2">
                  {detail.gantt_chart_original_name && (
                    <button
                      onClick={() => { const name = detail.gantt_chart_original_name; if (name) applicationService.downloadApplicationFile(detail.id, 'gantt_chart', name); }}
                      className="flex items-center gap-2 px-3 py-2 bg-primary/10 border border-primary/20 rounded-xl text-xs font-medium text-primary hover:bg-primary/20 transition"
                    >
                      <FileText className="w-3.5 h-3.5" /> {detail.gantt_chart_original_name} <Download className="w-3 h-3 ml-1" />
                    </button>
                  )}
                  {detail.budget_table_original_name && (
                    <button
                      onClick={() => { const name = detail.budget_table_original_name; if (name) applicationService.downloadApplicationFile(detail.id, 'budget_table', name); }}
                      className="flex items-center gap-2 px-3 py-2 bg-primary/10 border border-primary/20 rounded-xl text-xs font-medium text-primary hover:bg-primary/20 transition"
                    >
                      <FileText className="w-3.5 h-3.5" /> {detail.budget_table_original_name} <Download className="w-3 h-3 ml-1" />
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Proceed button */}
            <div className="flex justify-end pt-2 pb-4">
              <button
                onClick={() => setStep('evaluate')}
                className="flex items-center gap-2 px-6 py-3 bg-primary text-primary-foreground rounded-xl font-bold text-sm hover:bg-primary/90 transition"
              >
                {alreadySubmitted ? <Eye className="w-4 h-4" /> : <ClipboardCheck className="w-4 h-4" />}
                {alreadySubmitted ? 'View Submitted Evaluation' : 'Proceed to Evaluate'} →
              </button>
            </div>
          </div>
        </>
      ) : (
        /* ── Evaluate step ── */
        <div className="space-y-6">
          {/* Project header */}
          <div className="bg-card border border-border rounded-2xl p-6">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center font-black text-primary text-lg flex-shrink-0">
                {detail.full_name?.charAt(0) || '?'}
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-bold text-foreground">{detail.project_title}</h2>
                <p className="text-sm text-muted-foreground mt-0.5">{detail.full_name} · {detail.department}</p>
              </div>
              {alreadySubmitted && (
                <span className="flex items-center gap-1.5 px-3 py-1 bg-green-100 text-green-700 rounded-full text-[10px] font-black uppercase tracking-wide flex-shrink-0">
                  <CheckCircle2 className="w-3 h-3" /> Submitted
                </span>
              )}
            </div>
          </div>

          {alreadySubmitted && !successMsg && (
            <div className="flex items-center gap-2 text-sm text-green-700 bg-green-50 border border-green-200 rounded-xl px-4 py-3">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              <span>You already submitted your evaluation. Score: <strong>{existingEval?.total_score}/100</strong>.</span>
            </div>
          )}

          {successMsg && (
            <div className="flex items-center gap-2 text-sm text-green-700 bg-green-50 border border-green-200 rounded-xl px-4 py-3">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" /> {successMsg}
            </div>
          )}

          {/* Criteria table */}
          <div className="bg-card border border-border rounded-2xl overflow-hidden">
            <div className="px-6 py-4 bg-secondary/20 border-b border-border">
              <h3 className="text-sm font-black uppercase tracking-widest text-muted-foreground">Evaluation Criteria</h3>
              <p className="text-xs text-muted-foreground mt-0.5">Enter a score for each criterion within its maximum weight. Total out of 100.</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="border-b border-border text-[11px] font-black uppercase tracking-widest text-muted-foreground bg-secondary/10">
                  <tr>
                    <th className="px-6 py-3 w-10">#</th>
                    <th className="px-6 py-3">Criterion</th>
                    <th className="px-6 py-3 text-center w-28">Max Weight</th>
                    <th className="px-6 py-3 text-center w-36">Your Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {criteria.map((c, idx) => {
                    const val = scores[c.name] ?? '';
                    const num = parseFloat(val);
                    const isValid = val === '' || (!isNaN(num) && num >= 0 && num <= c.max_score);
                    return (
                      <tr key={c.name} className="hover:bg-secondary/10 transition">
                        <td className="px-6 py-4 text-sm text-muted-foreground font-bold">{idx + 1}</td>
                        <td className="px-6 py-4">
                          <p className="text-sm font-medium text-foreground">{c.name}</p>
                        </td>
                        <td className="px-6 py-4 text-center">
                          <span className="inline-flex items-center justify-center w-10 h-8 bg-primary/10 text-primary text-sm font-black rounded-lg">
                            {c.max_score}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-center">
                          <input
                            type="number"
                            min={0}
                            max={c.max_score}
                            step={0.5}
                            value={val}
                            onChange={e => !alreadySubmitted && setScores(prev => ({ ...prev, [c.name]: e.target.value }))}
                            disabled={alreadySubmitted}
                            placeholder="—"
                            className={cn(
                              'w-20 px-3 py-2 text-center bg-background border rounded-xl text-sm font-bold text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 transition disabled:opacity-60 disabled:cursor-not-allowed',
                              !isValid ? 'border-red-400 bg-red-50' : 'border-border focus:border-primary'
                            )}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className={cn('border-t-2', total > 100 ? 'bg-red-50 border-red-300' : 'bg-secondary/20 border-border')}>
                    <td colSpan={2} className="px-6 py-4 text-sm font-black uppercase tracking-wider text-foreground">Total</td>
                    <td className="px-6 py-4 text-center">
                      <span className="inline-flex items-center justify-center w-10 h-8 bg-secondary text-foreground text-sm font-black rounded-lg">100</span>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className={cn('text-xl font-black', total > 100 ? 'text-red-600' : total === 100 ? 'text-green-600' : 'text-foreground')}>
                        {total.toFixed(1)}
                        <span className="text-sm font-normal text-muted-foreground ml-1">/ 100</span>
                      </span>
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* General comment */}
          <div className="bg-card border border-border rounded-2xl p-6 space-y-3">
            <label className="block text-sm font-bold text-foreground">
              General Comment <span className="font-normal text-muted-foreground text-xs ml-1">(optional)</span>
            </label>
            <textarea
              rows={4}
              value={generalComment}
              onChange={e => !alreadySubmitted && setGeneralComment(e.target.value)}
              disabled={alreadySubmitted}
              placeholder="Overall feedback or observations about this project..."
              className="w-full px-4 py-3 bg-background border border-border rounded-xl text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:ring-2 focus:ring-primary/20 transition resize-none disabled:opacity-60 disabled:cursor-not-allowed"
            />
          </div>

          {error && (
            <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
              <AlertCircle className="w-4 h-4 flex-shrink-0" /> {error}
            </div>
          )}

          {!alreadySubmitted && (
            <div className="flex items-center justify-between gap-4 pb-4">
              <p className="text-xs text-muted-foreground">
                {allFilled
                  ? total > 100
                    ? 'Total exceeds 100 — please correct your scores.'
                    : 'All criteria scored. Ready to submit.'
                  : 'Score all criteria to enable submission.'}
              </p>
              <button
                onClick={handleSubmit}
                disabled={submitting || !allFilled || total > 100}
                className="flex items-center gap-2 px-6 py-3 bg-primary text-primary-foreground rounded-xl font-bold text-sm hover:bg-primary/90 transition disabled:opacity-40"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ClipboardCheck className="w-4 h-4" />}
                Submit Evaluation
              </button>
            </div>
          )}
        </div>
      )}
    </motion.div>
  );
}

// ─── Overview ────────────────────────────────────────────────────────────────

function isNewlyAssigned(assignedAt?: string): boolean {
  if (!assignedAt) return false;
  return (Date.now() - new Date(assignedAt).getTime()) < 48 * 60 * 60 * 1000;
}

function PendingCard({ app, onReview }: { app: ApplicationListItem; onReview: (id: string) => void }) {
  const isNew = isNewlyAssigned(app.assigned_at);
  return (
    <div className={cn(
      'group flex items-center gap-4 p-4 rounded-xl border transition-all',
      isNew
        ? 'border-primary/40 bg-primary/5 hover:bg-primary/10'
        : 'border-border hover:border-primary/30 hover:bg-primary/5'
    )}>
      <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center font-black text-blue-600 text-sm flex-shrink-0 relative">
        {app.full_name?.charAt(0) || '?'}
        {isNew && (
          <span className="absolute -top-1 -right-1 w-3 h-3 bg-primary rounded-full animate-pulse" />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <p className="font-bold text-foreground truncate group-hover:text-primary transition-colors">{app.project_title}</p>
          {isNew && (
            <span className="text-[10px] font-black uppercase tracking-wide px-1.5 py-0.5 rounded bg-primary text-primary-foreground shrink-0">
              New
            </span>
          )}
        </div>
        <p className="text-xs text-muted-foreground mt-0.5">
          {app.full_name} · {app.department}
          {app.application_area && <span className="ml-1.5 text-primary/70">· {app.application_area}</span>}
        </p>
      </div>
      <div className="flex items-center gap-3 flex-shrink-0">
        <span className="text-[10px] text-muted-foreground hidden sm:block">
          {app.assigned_at ? timeAgo(app.assigned_at) : timeAgo(app.created_at)}
        </span>
        <button
          onClick={() => onReview(app.id)}
          className="px-4 py-1.5 bg-primary text-primary-foreground text-xs font-bold rounded-lg hover:opacity-90 transition"
        >
          Assess
        </button>
      </div>
    </div>
  );
}

function OverviewView({ data, user, onReview }: { data: MentorStats; user: any; onReview: (id: string) => void }) {
  const { stats, recent_pending } = data;
  const newlyAssigned = recent_pending.filter(a => isNewlyAssigned(a.assigned_at));

  const metrics = [
    { label: 'Pending Review', val: stats.pending, icon: Clock, bg: 'bg-blue-500/10', color: 'text-blue-500', alert: parseInt(stats.pending) > 0 },
    { label: 'Revision Requested', val: stats.revision_requested, icon: AlertCircle, bg: 'bg-orange-500/10', color: 'text-orange-500', alert: false },
    { label: 'Approved', val: stats.approved, icon: CheckCircle2, bg: 'bg-green-500/10', color: 'text-green-500', alert: false },
    { label: 'Rejected', val: stats.rejected, icon: XCircle, bg: 'bg-red-500/10', color: 'text-red-500', alert: false },
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* New assignment alert banner */}
      {newlyAssigned.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-3 p-4 rounded-xl bg-primary/10 border border-primary/30"
        >
          <span className="w-2.5 h-2.5 rounded-full bg-primary animate-pulse shrink-0" />
          <p className="text-sm font-semibold text-foreground flex-1">
            {newlyAssigned.length === 1
              ? `1 new project was just assigned to you for review.`
              : `${newlyAssigned.length} new projects were just assigned to you for review.`}
          </p>
          <button
            onClick={() => onReview(newlyAssigned[0].id)}
            className="shrink-0 px-3 py-1.5 bg-primary text-primary-foreground text-xs font-bold rounded-lg hover:opacity-90 transition"
          >
            Review Now
          </button>
        </motion.div>
      )}

      {/* Welcome */}
      <div className="bg-primary rounded-2xl p-8 text-primary-foreground shadow-lg shadow-primary/20 relative overflow-hidden group">
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -mr-32 -mt-32 transition-transform duration-700 group-hover:scale-110" />
        <div className="relative z-10">
          <h1 className="text-3xl font-bold mb-2">Hello, {user?.name?.split(' ')[0] || 'Mentor'}! 👋</h1>
          <p className="text-primary-foreground/80 max-w-md">
            {parseInt(stats.pending) === 0
              ? 'No applications pending review. Check back soon.'
              : `You have ${stats.pending} application${parseInt(stats.pending) === 1 ? '' : 's'} waiting for your review.`}
          </p>
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {metrics.map((m, i) => (
          <motion.div key={m.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }}
            className="bg-card border border-border rounded-2xl p-6 hover:shadow-md transition">
            <div className="flex items-center justify-between mb-4">
              <div className={cn('p-3 rounded-xl', m.bg)}>
                <m.icon className={cn('w-6 h-6', m.color)} />
              </div>
              <div className="flex items-center gap-2">
                {m.alert && <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />}
                <span className="text-3xl font-bold text-foreground">{m.val}</span>
              </div>
            </div>
            <p className="text-sm font-medium text-muted-foreground">{m.label}</p>
          </motion.div>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Pending queue */}
        <div className="lg:col-span-2 bg-card border border-border rounded-2xl p-6">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-bold flex items-center gap-2">
              <ClipboardCheck className="text-primary" size={20} /> Pending Review
            </h3>
            <Link to="/dashboard/mentor?tab=assessments" className="text-sm text-primary font-bold hover:underline flex items-center gap-1">
              View All <ChevronRight size={14} />
            </Link>
          </div>

          {recent_pending.length === 0 ? (
            <div className="text-center py-16 bg-secondary/20 rounded-xl border border-dashed border-border">
              <CheckCircle2 className="w-12 h-12 text-green-400/40 mx-auto mb-3" />
              <p className="text-muted-foreground font-medium">All caught up — no pending reviews.</p>
            </div>
          ) : (() => {
            const newSubs = recent_pending.filter(a => !a.resubmission_count || a.resubmission_count === 0);
            const reSubs = recent_pending.filter(a => a.resubmission_count && a.resubmission_count > 0);
            return (
              <div className="space-y-5">
                {newSubs.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[10px] font-black uppercase tracking-widest text-blue-600 flex items-center gap-1.5">
                      <Send size={10} /> New Submissions ({newSubs.length})
                    </p>
                    {newSubs.map(app => <PendingCard key={app.id} app={app} onReview={onReview} />)}
                  </div>
                )}
                {reSubs.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[10px] font-black uppercase tracking-widest text-orange-600 flex items-center gap-1.5">
                      <RotateCcw size={10} /> Resubmissions ({reSubs.length})
                    </p>
                    {reSubs.map(app => <PendingCard key={app.id} app={app} onReview={onReview} />)}
                  </div>
                )}
              </div>
            );
          })()}
        </div>

        {/* Notifications */}
        <InlineNotifications />
      </div>
    </div>
  );
}

// ─── Assessments ────────────────────────────────��────────────────────────────

function AssessmentsView({ onReview }: { onReview: (id: string) => void }) {
  const [apps, setApps] = useState<ApplicationListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const LIMIT = 15;

  const fetchApps = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, any> = { page, limit: LIMIT };
      if (statusFilter) params.status = statusFilter;
      const res = await applicationService.getAllApplications(params);
      setApps(res.data);
      setTotal(res.pagination.total);
    } catch {
      setApps([]);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => { fetchApps(); }, [fetchApps]);

  const filtered = apps.filter(a =>
    !search ||
    a.project_title.toLowerCase().includes(search.toLowerCase()) ||
    a.full_name.toLowerCase().includes(search.toLowerCase()) ||
    a.department.toLowerCase().includes(search.toLowerCase())
  );

  const statusOptions = [
    { value: '', label: 'All Statuses' },
    { value: 'submitted', label: 'Pending Review' },
    { value: 'under_review', label: 'Under Review' },
    { value: 'approved', label: 'Approved' },
    { value: 'rejected', label: 'Rejected' },
    { value: 'revision_requested', label: 'Revision Needed' },
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <Users className="text-primary" size={24} /> All Applications
          <span className="text-sm font-normal text-muted-foreground ml-1">({total})</span>
        </h2>
        <button onClick={fetchApps} className="flex items-center gap-2 px-4 py-2 bg-secondary text-foreground rounded-xl text-sm font-medium hover:bg-secondary/70 transition">
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search by title, name, or department..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 bg-card border border-border rounded-xl text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
          />
        </div>
        <div className="relative">
          <Filter size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
          <select
            value={statusFilter}
            onChange={e => { setStatus(e.target.value); setPage(1); }}
            className="pl-8 pr-8 py-2.5 bg-card border border-border rounded-xl text-sm text-foreground focus:border-primary focus:ring-2 focus:ring-primary/20 transition appearance-none"
          >
            {statusOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-primary mb-3" />
            <p className="text-sm text-muted-foreground">Loading applications...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20">
            <BookOpen className="w-12 h-12 text-muted-foreground/20 mx-auto mb-3" />
            <p className="text-muted-foreground font-medium">No applications found.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-secondary/30 border-b border-border text-[11px] font-black uppercase tracking-widest text-muted-foreground">
                <tr>
                  <th className="px-6 py-4">Applicant</th>
                  <th className="px-6 py-4 hidden md:table-cell">Department</th>
                  <th className="px-6 py-4 hidden lg:table-cell">Submitted</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map(app => {
                  const cfg = statusConfig[app.status] || statusConfig.submitted;
                  const Icon = cfg.icon;
                  const canReview = ['submitted', 'under_review'].includes(app.status);
                  return (
                    <tr key={app.id} className="hover:bg-secondary/10 transition group">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center font-black text-primary text-sm flex-shrink-0">
                            {app.full_name?.charAt(0) || '?'}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-foreground truncate max-w-[220px] group-hover:text-primary transition-colors">{app.project_title}</p>
                            <p className="text-xs text-muted-foreground">{app.full_name}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 hidden md:table-cell">
                        <span className="text-xs text-muted-foreground font-medium">{app.department}</span>
                      </td>
                      <td className="px-6 py-4 hidden lg:table-cell">
                        <span className="text-xs text-muted-foreground">{new Date(app.created_at).toLocaleDateString()}</span>
                      </td>
                      <td className="px-6 py-4">
                        <span className={cn('inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wide', cfg.color)}>
                          <Icon size={11} /> {cfg.label}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        {canReview ? (
                          <button
                            onClick={() => onReview(app.id)}
                            className="px-4 py-1.5 bg-primary text-primary-foreground text-xs font-bold rounded-lg hover:opacity-90 transition"
                          >
                            Assess
                          </button>
                        ) : (
                          <button
                            onClick={() => onReview(app.id)}
                            className="px-4 py-1.5 bg-secondary text-foreground text-xs font-bold rounded-lg hover:bg-secondary/70 transition flex items-center gap-1.5 ml-auto"
                          >
                            <Eye size={12} /> View
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination */}
      {total > LIMIT && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground">
            Showing {(page - 1) * LIMIT + 1}–{Math.min(page * LIMIT, total)} of {total}
          </p>
          <div className="flex gap-2">
            <button disabled={page === 1} onClick={() => setPage(p => p - 1)}
              className="px-4 py-2 bg-card border border-border rounded-xl text-sm font-medium disabled:opacity-40 hover:bg-secondary transition">
              Previous
            </button>
            <button disabled={page * LIMIT >= total} onClick={() => setPage(p => p + 1)}
              className="px-4 py-2 bg-card border border-border rounded-xl text-sm font-medium disabled:opacity-40 hover:bg-secondary transition">
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Evaluations Tab ─────────────────────────────────────────────────────────

function EvaluationsTab({
  startupId,
  onWorkDone,
}: {
  startupId?: string;
  onWorkDone?: () => void;
} = {}) {
  const [periods, setPeriods] = useState<EvaluationPeriod[]>([]);
  const [rubrics, setRubrics] = useState<EvaluationRubric[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedPeriod, setSelectedPeriod] = useState<EvaluationPeriod | null>(null);
  const [pendingEvals, setPendingEvals] = useState<PendingEval[]>([]);
  const [completedAssessments, setCompletedAssessments] = useState<Array<RubricAssessment & { startup_name: string }>>([]);
  const [loadingPeriod, setLoadingPeriod] = useState(false);

  // Assessment form state
  const [assessingEval, setAssessingEval] = useState<PendingEval | null>(null);
  const [submittedOk, setSubmittedOk] = useState(false);

  useEffect(() => {
    Promise.all([listPeriods('prototyping'), listRubrics('prototyping')])
      .then(([periodsRes, rubricsRes]) => {
        const sorted = periodsRes.data;
        setPeriods(sorted);
        setRubrics(rubricsRes.data.filter(r => r.is_active));
        // Auto-select the currently open period, else the most recent
        const now = new Date();
        const open = sorted.find(p => new Date(p.start_date) <= now && now <= new Date(p.end_date));
        setSelectedPeriod(open ?? sorted[0] ?? null);
      })
      .catch(() => setError('Failed to load evaluation data.'))
      .finally(() => setLoading(false));
  }, []);

  // Load pending + completed whenever the selected period changes
  const refreshPeriodData = useCallback(async (period: EvaluationPeriod, showSpinner = false) => {
    if (showSpinner) setLoadingPeriod(true);
    try {
      const [pendingRes, completed] = await Promise.all([
        getPeriodPendingEvaluations(period.id),
        getMyStartups().then(async r => {
          const all: Array<RubricAssessment & { startup_name: string }> = [];
          await Promise.all(r.data.map(s =>
            getAssessments(s.id).then(a =>
              all.push(...a.data
                .filter(x => x.evaluation_period_id === period.id)
                .map(x => ({ ...x, startup_name: s.name }))
              )
            )
          ));
          return all;
        }),
      ]);
      setPendingEvals(pendingRes.data);
      setCompletedAssessments(completed);
    } catch { /* non-fatal */ }
    finally { if (showSpinner) setLoadingPeriod(false); }
  }, []);

  useEffect(() => {
    if (!selectedPeriod) return;
    setAssessingEval(null);
    setSubmittedOk(false);
    refreshPeriodData(selectedPeriod, true);
  }, [selectedPeriod, refreshPeriodData]);

  const rubricForPeriod = selectedPeriod?.rubric_id
    ? rubrics.find(r => r.id === selectedPeriod.rubric_id) ?? null
    : null;

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="animate-spin text-primary" size={28} /></div>;

  // ── Assessment Form ───────────────────────────────────────────────────────────
  if (assessingEval && rubricForPeriod && selectedPeriod) {
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
        <button
          onClick={async () => {
            if (submittedOk && selectedPeriod) await refreshPeriodData(selectedPeriod);
            setAssessingEval(null);
            setSubmittedOk(false);
          }}
          className="flex items-center gap-1.5 text-sm font-bold text-muted-foreground hover:text-foreground transition"
        >
          ← Back to {selectedPeriod.label}
        </button>

        {submittedOk ? (
          <div className="bg-card border border-border rounded-2xl p-10 text-center">
            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-8 h-8 text-primary" />
            </div>
            <p className="font-black text-foreground text-lg mb-1">Assessment Submitted!</p>
            <p className="text-sm text-muted-foreground">The innovator has been notified.</p>
            <button
              onClick={async () => {
                if (selectedPeriod) await refreshPeriodData(selectedPeriod);
                setAssessingEval(null);
                setSubmittedOk(false);
              }}
              className="mt-6 px-5 py-2.5 text-sm font-bold bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 transition"
            >
              Back to period
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Innovator progress report */}
            <div className="bg-card border border-border rounded-2xl p-5 space-y-3">
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Innovator Progress Report</p>
              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  { label: 'Completed', value: assessingEval.completed },
                  { label: 'Blockers', value: assessingEval.blockers },
                  { label: 'Next Steps', value: assessingEval.next_steps },
                ].map(({ label, value }) => value && (
                  <div key={label} className="bg-secondary/20 rounded-xl p-3">
                    <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1">{label}</p>
                    <p className="text-sm text-foreground">{value}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Assessment form */}
            <div className="bg-card border border-border rounded-2xl p-6">
              <div className="mb-5 pb-4 border-b border-border">
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-0.5">Rubric</p>
                <p className="font-black text-foreground">{rubricForPeriod.name}</p>
              </div>
              <RubricAssessmentForm
                rubric={rubricForPeriod}
                periodCriteria={selectedPeriod.criteria_snapshot ?? undefined}
                startupId={assessingEval.startup_id}
                startupName={assessingEval.startup_name}
                evaluationPeriodId={selectedPeriod.id}
                progressReportId={assessingEval.progress_report_id}
                periodLabel={selectedPeriod.label}
                onSubmitted={() => {
                  setSubmittedOk(true);
                  onWorkDone?.();
                  // Refresh in background so moving back shows updated columns
                  if (selectedPeriod) refreshPeriodData(selectedPeriod);
                }}
                onCancel={() => setAssessingEval(null)}
              />
            </div>
          </div>
        )}
      </motion.div>
    );
  }

  const scopedPending = startupId
    ? pendingEvals.filter(e => e.startup_id === startupId)
    : pendingEvals;
  const scopedCompleted = startupId
    ? completedAssessments.filter(a => a.startup_id === startupId)
    : completedAssessments;

  // ── Period list view ──────────────────────────────────────────────────────────
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
      <div>
        <h2 className="text-xl font-black text-foreground">
          {startupId ? 'Evaluations' : 'Startup Evaluations'}
        </h2>
        <p className="text-sm text-muted-foreground mt-0.5">
          {startupId
            ? 'Review progress reports and submit rubric assessments for this startup.'
            : 'Evaluate assigned startups within coordinator-defined periods.'}
        </p>
      </div>

      {error && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-3">{error}</p>}

      {periods.length === 0 ? (
        <div className="bg-card border border-dashed border-border rounded-2xl p-14 text-center">
          <Calendar size={36} className="mx-auto text-muted-foreground/20 mb-4" />
          <p className="font-bold text-foreground mb-1">No evaluation periods yet</p>
          <p className="text-sm text-muted-foreground">The coordinator hasn't created any evaluation periods yet.</p>
        </div>
      ) : (
        <>
          {/* Period selector */}
          <div className="flex gap-2 flex-wrap">
            {periods.map(p => {
              const now = new Date();
              const isOpen = new Date(p.start_date) <= now && now <= new Date(p.end_date);
              return (
                <button
                  key={p.id}
                  onClick={() => setSelectedPeriod(p)}
                  className={cn(
                    'px-4 py-2 text-sm font-bold rounded-xl border transition',
                    selectedPeriod?.id === p.id
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-background border-border text-muted-foreground hover:border-primary/50 hover:text-foreground'
                  )}
                >
                  {p.label}
                  {isOpen && <span className="ml-1.5 text-[9px] font-black bg-green-400/20 text-green-700 px-1 py-0.5 rounded-full">OPEN</span>}
                </button>
              );
            })}
          </div>

          {selectedPeriod && (
            <div className="space-y-4">
              {/* Period info */}
              <div className="bg-secondary/20 border border-border rounded-xl px-4 py-3 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                <span><span className="font-bold text-foreground">Deadline:</span> {new Date(selectedPeriod.end_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                {selectedPeriod.rubric_name
                  ? <span><span className="font-bold text-foreground">Rubric:</span> {selectedPeriod.rubric_name}</span>
                  : <span className="text-amber-600">No rubric assigned to this period</span>}
              </div>

              {loadingPeriod ? (
                <div className="flex justify-center py-10"><Loader2 className="animate-spin text-primary" size={22} /></div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {/* Pending column */}
                  <div className="space-y-3">
                    <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
                      <Clock size={12} /> Pending ({scopedPending.length})
                    </p>
                    {scopedPending.length === 0 ? (
                      <p className="text-sm text-muted-foreground text-center py-8 border border-dashed border-border rounded-xl">
                        No pending evaluations — all done!
                      </p>
                    ) : scopedPending.map(ev => (
                      <div
                        key={ev.startup_id}
                        onClick={() => rubricForPeriod && setAssessingEval(ev)}
                        className={cn(
                          'bg-card border border-border rounded-2xl p-4 space-y-3 transition-all',
                          rubricForPeriod ? 'cursor-pointer hover:border-primary/60 hover:shadow-sm' : ''
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-bold text-foreground text-sm">{ev.startup_name}</p>
                            <p className="text-xs text-muted-foreground">{ev.founder_name} · {ev.department}</p>
                            <p className="text-[10px] text-muted-foreground mt-1">
                              Report submitted {new Date(ev.report_submitted_at).toLocaleDateString()}
                            </p>
                          </div>
                          {rubricForPeriod && (
                            <ChevronRight size={16} className="text-muted-foreground shrink-0 mt-0.5" />
                          )}
                        </div>
                        {!rubricForPeriod && (
                          <p className="text-xs text-amber-600 text-center">No rubric assigned — coordinator must set one.</p>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Completed column */}
                  <div className="space-y-3">
                    <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
                      <CheckCircle2 size={12} /> Completed ({scopedCompleted.length})
                    </p>
                    {scopedCompleted.length === 0 ? (
                      <p className="text-sm text-muted-foreground text-center py-8 border border-dashed border-border rounded-xl">
                        No assessments submitted yet.
                      </p>
                    ) : scopedCompleted.map(a => {
                      const score = parseFloat(String(a.weighted_score));
                      const scoreColor = score >= 3.5 ? 'text-green-700' : score >= 2.5 ? 'text-amber-700' : 'text-red-700';
                      const scoreBg = score >= 3.5 ? 'bg-green-100' : score >= 2.5 ? 'bg-amber-100' : 'bg-red-100';
                      return (
                        <div key={a.id} className="bg-card border border-green-200 rounded-2xl p-4 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-black text-foreground text-sm truncate">{a.startup_name}</p>
                              <p className="text-xs text-muted-foreground mt-0.5">{a.rubric_name}</p>
                            </div>
                            <span className={cn('text-sm font-black px-2.5 py-1 rounded-xl flex-shrink-0', scoreBg, scoreColor)}>
                              {score.toFixed(2)}<span className="text-[10px] font-normal text-muted-foreground">/5</span>
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-[10px] text-muted-foreground border-t border-border pt-2">
                            <span>Submitted {new Date(a.submitted_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                            {a.overall_comment && (
                              <span className="truncate max-w-[120px] italic" title={a.overall_comment}>
                                &ldquo;{a.overall_comment}&rdquo;
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </motion.div>
  );
}

// ─── Opportunities Tab (Mentor) ───────────────────────────────────────────────

const MTR_OPP_COLORS: Record<string, string> = {
  hackathon: 'bg-purple-100 text-purple-700',
  grant: 'bg-green-100 text-green-700',
  competition: 'bg-amber-100 text-amber-700',
  conference: 'bg-blue-100 text-blue-700',
  other: 'bg-gray-100 text-gray-600',
};

function MentorOpportunitiesTab() {
  const [scraped, setScraped] = useState<ScrapedOpportunity[]>([]);
  const [published, setPublished] = useState<PublishedOpportunity[]>([]);
  const [scanning, setScanning] = useState(false);
  const [publishing, setPublishing] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [confirmOpp, setConfirmOpp] = useState<ScrapedOpportunity | null>(null);
  const [view, setView] = useState<'scan' | 'published'>('scan');

  const loadPublished = useCallback(async () => {
    try { const r = await listOpportunities(); setPublished(r.data); } catch { /* non-fatal */ }
  }, []);

  useEffect(() => { loadPublished(); }, [loadPublished]);

  const handleScan = async () => {
    setScanning(true); setError(''); setSuccessMsg('');
    try {
      const res = await scrapeOpportunities();
      setScraped(res.data.opportunities);
      if (res.data.opportunities.length === 0) setError('No open opportunities found right now.');
    } catch { setError('Failed to reach the AI service.'); }
    finally { setScanning(false); }
  };

  const handlePublish = async (opp: ScrapedOpportunity) => {
    setPublishing(opp.title); setError(''); setSuccessMsg('');
    try {
      await publishOpportunity({ title: opp.title, description: opp.description, type: opp.type, deadline: opp.deadline, url: opp.url, source: opp.source });
      setSuccessMsg(`"${opp.title}" is now visible to all innovators.`);
      setConfirmOpp(null);
      await loadPublished();
    } catch { setError('Failed to publish.'); }
    finally { setPublishing(null); }
  };

  const handleDelete = async (id: string) => {
    setDeleting(id);
    try { await deleteOpportunity(id); setPublished(p => p.filter(o => o.id !== id)); }
    catch { setError('Failed to remove.'); }
    finally { setDeleting(null); }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-xl font-black text-foreground flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-primary" /> Opportunities
          </h2>
          <p className="text-sm text-muted-foreground mt-0.5">Scan for open hackathons, grants & competitions and post them for innovators.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setView('scan')} className={`px-3 py-1.5 rounded-lg text-sm font-semibold transition ${view === 'scan' ? 'bg-primary text-primary-foreground' : 'border border-border hover:bg-secondary'}`}>Scan</button>
          <button onClick={() => { setView('published'); loadPublished(); }} className={`px-3 py-1.5 rounded-lg text-sm font-semibold transition ${view === 'published' ? 'bg-primary text-primary-foreground' : 'border border-border hover:bg-secondary'}`}>Published ({published.length})</button>
        </div>
      </div>

      {error && <div className="flex items-center gap-2 p-3 rounded-lg bg-destructive/10 text-destructive text-sm"><AlertCircle className="w-4 h-4 shrink-0" />{error}</div>}
      {successMsg && <div className="flex items-center gap-2 p-3 rounded-lg bg-green-50 text-green-700 text-sm"><CheckCircle2 className="w-4 h-4 shrink-0" />{successMsg}</div>}

      {view === 'scan' && (
        <div className="space-y-4">
          <button onClick={handleScan} disabled={scanning} className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 disabled:opacity-60 transition">
            {scanning ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            {scanning ? 'Scanning…' : 'Scan for Open Opportunities'}
          </button>
          {!scanning && scraped.length === 0 && !error && (
            <div className="text-center py-16 text-muted-foreground">
              <Sparkles className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="font-semibold">Click Scan to fetch live opportunities</p>
              <p className="text-sm mt-1">Only open deadlines from Devpost, Opportunity Desk, MLH, and Opportunities For Africans.</p>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            {scraped.map((opp, i) => (
              <div key={i} className="rounded-xl border border-border bg-card p-4 flex flex-col gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full capitalize ${MTR_OPP_COLORS[opp.type] || MTR_OPP_COLORS.other}`}>{opp.type}</span>
                    {opp.deadline && <span className="text-xs text-muted-foreground">Deadline: {opp.deadline}</span>}
                    <span className="text-xs text-muted-foreground ml-auto">Score {opp.relevance_score.toFixed(1)}/10</span>
                  </div>
                  <h3 className="font-bold text-sm text-foreground leading-snug">{opp.title}</h3>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3">{opp.description}</p>
                <div className="flex items-center gap-2 mt-auto">
                  <a href={opp.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-xs text-primary hover:underline"><ExternalLink className="w-3 h-3" />{opp.source}</a>
                  <button onClick={() => setConfirmOpp(opp)} disabled={publishing === opp.title} className="ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/10 text-primary text-xs font-semibold hover:bg-primary/20 transition disabled:opacity-50">
                    <Send className="w-3 h-3" /> Post to Innovators
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {view === 'published' && (
        <div className="space-y-3">
          {published.length === 0 && <div className="text-center py-12 text-muted-foreground"><p className="font-semibold">No opportunities published yet</p></div>}
          {published.map(opp => (
            <div key={opp.id} className="rounded-xl border border-border bg-card p-4 flex items-start gap-3">
              <span className={`text-xs font-bold px-2 py-0.5 rounded-full capitalize shrink-0 mt-0.5 ${MTR_OPP_COLORS[opp.type] || MTR_OPP_COLORS.other}`}>{opp.type}</span>
              <div className="flex-1 min-w-0">
                <h3 className="font-bold text-sm text-foreground">{opp.title}</h3>
                {opp.deadline && <p className="text-xs text-muted-foreground mt-0.5">Deadline: {opp.deadline}</p>}
                {opp.url && <a href={opp.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-xs text-primary hover:underline mt-1"><ExternalLink className="w-3 h-3" />{opp.source || opp.url}</a>}
              </div>
              <button onClick={() => handleDelete(opp.id)} disabled={deleting === opp.id} className="shrink-0 p-1.5 rounded-lg text-destructive hover:bg-destructive/10 transition disabled:opacity-50">
                {deleting === opp.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
              </button>
            </div>
          ))}
        </div>
      )}

      <AnimatePresence>
        {confirmOpp && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
            onClick={e => { if (e.target === e.currentTarget) setConfirmOpp(null); }}
          >
            <motion.div initial={{ scale: 0.95 }} animate={{ scale: 1 }} exit={{ scale: 0.95 }}
              className="bg-card rounded-2xl border border-border shadow-xl w-full max-w-md p-6 space-y-4"
            >
              <h3 className="font-black text-foreground">Post to Innovators?</h3>
              <p className="text-sm text-muted-foreground">This will publish <span className="font-semibold text-foreground">"{confirmOpp.title}"</span> to the Opportunities board.</p>
              {confirmOpp.deadline && <p className="text-xs text-muted-foreground">Deadline: {confirmOpp.deadline}</p>}
              <div className="flex gap-2 justify-end">
                <button onClick={() => setConfirmOpp(null)} className="px-4 py-2 rounded-lg border border-border text-sm font-semibold hover:bg-secondary transition">Cancel</button>
                <button onClick={() => handlePublish(confirmOpp)} disabled={!!publishing}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 disabled:opacity-60 transition"
                >
                  {publishing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  Publish
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ─── Events Tab (Mentor) ──────────────────────────────────────────────────────

function MentorEventsTab() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [registering, setRegistering] = useState<string | null>(null);
  const [attendanceEventId, setAttendanceEventId] = useState<string | null>(null);

  useEffect(() => {
    listEvents().then(r => setEvents(r.data))
      .catch(() => setError('Failed to load events.'))
      .finally(() => setLoading(false));
  }, []);

  const handleToggleReg = async (ev: EventItem, registered: boolean) => {
    setRegistering(ev.id);
    try {
      if (registered) await cancelRegistration(ev.id);
      else await registerForEvent(ev.id);
      // Reload
      const res = await listEvents();
      setEvents(res.data);
    } catch { setError('Failed to update registration.'); }
    finally { setRegistering(null); }
  };

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="animate-spin text-primary" size={28} /></div>;

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
      <div>
        <h2 className="text-xl font-black text-foreground">Events & Trainings</h2>
        <p className="text-sm text-muted-foreground mt-0.5">Upcoming training sessions and workshops for innovators and mentors.</p>
      </div>

      {error && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-3">{error}</p>}

      {events.length === 0 ? (
        <div className="bg-card border border-dashed border-border rounded-2xl p-14 text-center">
          <Calendar className="w-12 h-12 text-muted-foreground/20 mx-auto mb-4" />
          <p className="font-bold text-foreground mb-1">No events scheduled</p>
          <p className="text-sm text-muted-foreground">Check back later for upcoming trainings and workshops.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {events.map(ev => (
            <div key={ev.id} className="bg-card border border-border rounded-2xl p-5 flex items-center gap-5">
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                <Calendar className="text-primary" size={20} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-black text-foreground truncate">{ev.title}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {new Date(ev.date).toLocaleString()} {ev.location ? `· ${ev.location}` : ''}
                </p>
                <p className="text-xs text-muted-foreground">{ev.registration_count} registered{ev.max_attendees ? ` / ${ev.max_attendees}` : ''}</p>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setAttendanceEventId(ev.id)}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-secondary border border-border rounded-xl hover:bg-primary/10"
                >
                  <CheckCircle2 size={13} /> Roster
                </button>
                <button
                  onClick={() => handleToggleReg(ev, false)}
                  disabled={registering === ev.id}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold border border-primary text-primary rounded-xl hover:bg-primary/10 transition disabled:opacity-50"
                >
                  {registering === ev.id ? <Loader2 size={12} className="animate-spin" /> : null}
                  Register
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {attendanceEventId && (
        <EventAttendancePanel
          eventId={attendanceEventId}
          onClose={() => {
            setAttendanceEventId(null);
            listEvents().then((r) => setEvents(r.data));
          }}
        />
      )}
    </motion.div>
  );
}

// ─── Resource Requests Tab (Mentor) ──────────────────────────────────────────

function ResourceRequestsTab({
  startupId,
  onWorkDone,
}: {
  startupId?: string;
  onWorkDone?: () => void;
} = {}) {
  const [requests, setRequests] = useState<ResourceRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reviewing, setReviewing] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getIncomingRequests();
      setRequests(res.data);
    } catch { setError('Failed to load resource requests.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleReview = async (id: string, status: 'approved' | 'rejected') => {
    if (status === 'rejected' && !notes[id]?.trim()) {
      setError('Please add a reason when rejecting a request so the innovator knows why.');
      return;
    }
    setReviewing(id);
    setError('');
    try {
      await reviewRequest(id, { status, mentor_notes: notes[id] || undefined });
      await load();
      onWorkDone?.();
    } catch { setError('Failed to submit review.'); }
    finally { setReviewing(null); }
  };

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="animate-spin text-primary" size={28} /></div>;

  const scoped = startupId ? requests.filter(r => r.startup_id === startupId) : requests;
  const pending = scoped.filter(r => r.status === 'pending');
  const resolved = scoped.filter(r => r.status === 'approved' || r.status === 'rejected');

  const statusBadge = (status: ResourceRequest['status']) => {
    if (status === 'approved') return 'bg-green-100 text-green-700';
    if (status === 'rejected') return 'bg-red-100 text-red-700';
    if (status === 'needs_revision') return 'bg-orange-100 text-orange-700';
    return 'bg-amber-100 text-amber-700';
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
      <div>
        <h2 className="text-xl font-black text-foreground">Resource Requests</h2>
        <p className="text-sm text-muted-foreground mt-0.5">
          {startupId
            ? 'Review and respond to this startup’s resource requests.'
            : 'Review, approve, reject, or request revisions on startup resource requests.'}
        </p>
      </div>

      {error && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-3">{error}</p>}

      {/* Pending — awaiting mentor review */}
      {pending.length > 0 && (
        <div className="space-y-3">
          <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Pending Review ({pending.length})</p>
          {pending.map(req => (
            <div key={req.id} className="bg-card border border-amber-200 rounded-2xl p-5 space-y-4">
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center shrink-0">
                  <Package className="text-amber-600" size={18} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-black text-foreground">{req.title}</p>
                    {req.revision_count > 0 && (
                      <span className="text-[10px] px-2 py-0.5 bg-blue-100 text-blue-700 rounded-full font-black shrink-0">
                        Revision #{req.revision_count}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {req.startup_name} · {req.resource_type.replace('_', ' ')}{req.quantity ? ` · ${req.quantity}` : ''}
                  </p>
                  {req.description && <p className="text-sm text-foreground/80 mt-2">{req.description}</p>}
                </div>
              </div>
              <div className="space-y-2">
                <input
                  className="w-full px-3 py-2 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                  placeholder="Rejection reason (required when rejecting)…"
                  value={notes[req.id] || ''}
                  onChange={e => setNotes(prev => ({ ...prev, [req.id]: e.target.value }))}
                />
                <div className="flex gap-2 justify-end flex-wrap">
                  <button
                    onClick={() => handleReview(req.id, 'rejected')}
                    disabled={reviewing === req.id || !notes[req.id]?.trim()}
                    title={!notes[req.id]?.trim() ? 'Add a rejection reason first' : ''}
                    className="px-4 py-2 text-sm font-bold border border-red-200 text-red-600 rounded-xl hover:bg-red-50 transition disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {reviewing === req.id ? <Loader2 size={13} className="animate-spin" /> : null}
                    Reject
                  </button>
                  <button
                    onClick={() => handleReview(req.id, 'approved')}
                    disabled={reviewing === req.id}
                    className="flex items-center gap-1.5 px-4 py-2 text-sm font-bold bg-green-600 text-white rounded-xl hover:bg-green-700 transition disabled:opacity-50"
                  >
                    {reviewing === req.id ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle2 size={13} />}
                    Approve
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Resolved */}
      {resolved.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Resolved ({resolved.length})</p>
          {resolved.map(req => (
            <div key={req.id} className="bg-card border border-border rounded-xl px-5 py-3 flex items-center gap-4">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-foreground truncate">{req.title}</p>
                <p className="text-xs text-muted-foreground">{req.startup_name}</p>
              </div>
              <span className={cn('text-[10px] px-3 py-1 rounded-full font-black uppercase tracking-widest', statusBadge(req.status))}>
                {req.status.replace('_', ' ')}
              </span>
            </div>
          ))}
        </div>
      )}

      {requests.length === 0 && (
        <div className="bg-card border border-dashed border-border rounded-2xl p-14 text-center">
          <BarChart2 className="w-12 h-12 text-muted-foreground/20 mx-auto mb-4" />
          <p className="font-bold text-foreground mb-1">No resource requests</p>
          <p className="text-sm text-muted-foreground">Requests from your assigned startups will appear here.</p>
        </div>
      )}
    </motion.div>
  );
}

// ─── Startups Tab ─────────────────────────────────────────────────────────────

const STAGE_LABEL: Record<number, string> = {
  2: 'Prototyping', 3: 'Competition', 4: 'Proposal Review',
  5: 'Incubating', 6: 'Business', 7: 'Graduated',
};

const STAGE_DESCRIPTION: Record<number, string> = {
  2: 'Actively building and testing a working prototype of their innovation.',
  3: 'Preparing for and participating in innovation competitions.',
  4: 'Detailed proposal under review by advisors and mentors.',
  5: 'Accepted into the incubation program — receiving funding and support.',
  6: 'Developing a sustainable business model around the innovation.',
  7: 'Successfully completed the program and graduated.',
};

type MentorStartup = import('@/services/evaluationService').MentorStartup;

function StartupOverview({ startup }: { startup: MentorStartup }) {
  const statusColor = cn(
    'text-[10px] px-2.5 py-1 rounded-full font-black uppercase tracking-widest',
    startup.pipeline_status === 'approved' || startup.pipeline_status === 'incubating'
      ? 'bg-green-100 text-green-700'
      : startup.pipeline_status === 'prototyping'
        ? 'bg-blue-100 text-blue-700'
        : 'bg-amber-100 text-amber-700'
  );

  return (
    <div className="space-y-5">
      <div className="bg-secondary/20 border border-border rounded-2xl p-5 space-y-4">
        <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Current Status</p>
        <div className="flex items-center justify-between flex-wrap gap-2">
          <span className={statusColor}>{startup.pipeline_status.replace(/_/g, ' ')}</span>
          <span className="text-xs text-muted-foreground font-medium">
            Stage {startup.pipeline_stage} — {STAGE_LABEL[startup.pipeline_stage] ?? 'Unknown'}
          </span>
        </div>
        <p className="text-sm text-foreground/80 leading-relaxed">
          {STAGE_DESCRIPTION[startup.pipeline_stage] ?? 'This startup is progressing through the innovation pipeline.'}
        </p>
      </div>

      <div className="space-y-3">
        <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Details</p>
        {[
          { label: 'Startup Name', value: startup.name },
          { label: 'Founder', value: startup.founder_name },
          { label: 'Department', value: startup.department },
          { label: 'Pipeline Stage', value: `${startup.pipeline_stage} — ${STAGE_LABEL[startup.pipeline_stage] ?? 'Unknown'}` },
          { label: 'Pipeline Status', value: startup.pipeline_status.replace(/_/g, ' ') },
        ].map(({ label, value }) => (
          <div key={label} className="flex items-center justify-between gap-4 py-2 border-b border-border/50">
            <span className="text-xs text-muted-foreground">{label}</span>
            <span className="text-xs font-semibold text-foreground text-right">{value}</span>
          </div>
        ))}
      </div>

      <div className="space-y-3">
        <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Pipeline Progress</p>
        <div className="space-y-2">
          {Object.entries(STAGE_LABEL).map(([stageNum, label]) => {
            const stage = Number(stageNum);
            const isPast = stage < startup.pipeline_stage;
            const isCurrent = stage === startup.pipeline_stage;
            return (
              <div key={stage} className={cn(
                'flex items-center gap-3 px-3 py-2 rounded-xl text-xs',
                isCurrent ? 'bg-primary/10 border border-primary/20' : isPast ? 'opacity-50' : 'opacity-30'
              )}>
                <div className={cn(
                  'w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0',
                  isCurrent ? 'bg-primary text-primary-foreground' : isPast ? 'bg-green-500 text-white' : 'bg-border text-muted-foreground'
                )}>
                  {isPast ? <CheckCircle2 size={12} /> : isCurrent ? <span className="text-[9px] font-black">{stage}</span> : <span className="text-[9px]">{stage}</span>}
                </div>
                <span className={cn('font-medium', isCurrent && 'font-bold text-primary')}>{label}</span>
                {isCurrent && <span className="ml-auto text-[9px] font-black text-primary uppercase tracking-wider">Current</span>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function StartupDetailPanel({ startup, onClose }: { startup: MentorStartup; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <motion.div
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'spring', damping: 30, stiffness: 300 }}
        className="relative z-10 w-full max-w-md h-screen bg-card border-l border-border shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-5 border-b border-border flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center font-black text-primary">
              {startup.name.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <h2 className="text-base font-bold text-foreground leading-tight">{startup.name}</h2>
              <p className="text-xs text-muted-foreground">{startup.founder_name}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-secondary rounded-lg transition">
            <X className="w-5 h-5 text-muted-foreground" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-6">
          <StartupOverview startup={startup} />
        </div>
      </motion.div>
    </div>
  );
}

function StartupsTab() {
  const [startups, setStartups] = useState<MentorStartup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<MentorStartup | null>(null);

  useEffect(() => {
    getMyStartups()
      .then(r => setStartups(r.data))
      .catch(() => setError('Failed to load assigned startups.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="animate-spin text-primary" size={28} /></div>;

  return (
    <>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
        <div>
          <h2 className="text-xl font-black text-foreground">My Assigned Startups</h2>
          <p className="text-sm text-muted-foreground mt-0.5">Click a startup to view its status and pipeline details.</p>
        </div>
        {error && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-3">{error}</p>}
        {startups.length === 0 ? (
          <div className="bg-card border border-dashed border-border rounded-2xl p-14 text-center">
            <Building2 className="w-12 h-12 text-muted-foreground/20 mx-auto mb-4" />
            <p className="font-bold text-foreground mb-1">No startups assigned yet</p>
            <p className="text-sm text-muted-foreground">The coordinator will assign startups to you.</p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {startups.map(s => (
              <button
                key={s.id}
                onClick={() => setSelected(s)}
                className="text-left bg-card border border-border rounded-2xl p-5 space-y-3 hover:border-primary/50 hover:shadow-md transition-all group"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center font-black text-primary text-sm flex-shrink-0">
                    {s.name.slice(0, 2).toUpperCase()}
                  </div>
                  <span className="text-[10px] px-2.5 py-1 rounded-full font-black uppercase tracking-widest bg-secondary/50 text-muted-foreground">
                    Stage {s.pipeline_stage}
                  </span>
                </div>
                <div>
                  <p className="font-black text-foreground group-hover:text-primary transition-colors">{s.name}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{s.founder_name}</p>
                  <p className="text-xs text-muted-foreground">{s.department}</p>
                </div>
                <div className="pt-1 border-t border-border flex items-center justify-between">
                  <span className={cn(
                    'text-[10px] px-2.5 py-1 rounded-full font-black uppercase tracking-widest',
                    s.pipeline_status === 'approved' || s.pipeline_status === 'incubating'
                      ? 'bg-green-100 text-green-700'
                      : s.pipeline_status === 'prototyping'
                        ? 'bg-blue-100 text-blue-700'
                        : 'bg-amber-100 text-amber-700'
                  )}>
                    {s.pipeline_status.replace(/_/g, ' ')}
                  </span>
                  <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
                </div>
              </button>
            ))}
          </div>
        )}
      </motion.div>

      <AnimatePresence>
        {selected && (
          <StartupDetailPanel key={selected.id} startup={selected} onClose={() => setSelected(null)} />
        )}
      </AnimatePresence>
    </>
  );
}

// ─── Calendar Tab ──────────────────────────────────────────────────────────────

function CalendarTab() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    listEvents()
      .then(r => setEvents(r.data))
      .catch(() => setError('Failed to load events.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="animate-spin text-primary" size={28} /></div>;

  // Group events by month
  const grouped: Record<string, EventItem[]> = {};
  for (const ev of events) {
    const key = new Date(ev.date).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    (grouped[key] ??= []).push(ev);
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div>
        <h2 className="text-xl font-black text-foreground">Calendar</h2>
        <p className="text-sm text-muted-foreground mt-0.5">Upcoming events, workshops, and competitions.</p>
      </div>
      {error && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-3">{error}</p>}
      {events.length === 0 ? (
        <div className="bg-card border border-dashed border-border rounded-2xl p-14 text-center">
          <Calendar className="w-12 h-12 text-muted-foreground/20 mx-auto mb-4" />
          <p className="font-bold text-foreground mb-1">No events scheduled</p>
          <p className="text-sm text-muted-foreground">Check back later for upcoming events.</p>
        </div>
      ) : (
        Object.entries(grouped).map(([month, evs]) => (
          <div key={month} className="space-y-3">
            <p className="text-xs font-black uppercase tracking-widest text-muted-foreground">{month}</p>
            {evs.map(ev => {
              const d = new Date(ev.date);
              return (
                <div key={ev.id} className="bg-card border border-border rounded-2xl p-4 flex items-center gap-4 hover:border-primary/40 transition">
                  <div className="w-14 h-14 rounded-xl bg-primary/10 flex flex-col items-center justify-center shrink-0">
                    <p className="text-[10px] font-black text-primary uppercase tracking-widest">{d.toLocaleDateString('en-US', { month: 'short' })}</p>
                    <p className="text-xl font-black text-primary leading-none">{d.getDate()}</p>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-black text-foreground truncate">{ev.title}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                      {ev.location ? ` · ${ev.location}` : ''}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-bold text-foreground">{ev.registration_count}</p>
                    <p className="text-[10px] text-muted-foreground font-medium">registered</p>
                  </div>
                </div>
              );
            })}
          </div>
        ))
      )}
    </motion.div>
  );
}

// ─── Incubation Documents Review Tab ──────────────────────────────────────────

const DOC_LABELS: Record<string, string> = {
  detailed_proposal: 'Detailed Proposal',
  agreement_letter: 'Agreement Letter',
  budget_list: 'Budget List',
};

// ── Budget detail panel shown inside the mentor's review card ─────────────────

interface BudgetRow { item: string; quantity: string; unit_price: string; total: string; }
interface ServiceRow { service: string; provider: string; cost: string; purpose: string; }

function MentorBudgetView({ formData }: { formData: Record<string, unknown> }) {
  const materials: BudgetRow[] = Array.isArray(formData.materials) ? formData.materials as BudgetRow[] : [];
  const services: ServiceRow[] = Array.isArray(formData.services) ? formData.services as ServiceRow[] : [];
  const totalMat = materials.reduce((s, r) => s + (parseFloat(r.total) || 0), 0);
  const totalSvc = services.reduce((s, r) => s + (parseFloat(r.cost) || 0), 0);
  const grand = totalMat + totalSvc;

  return (
    <div className="mt-3 space-y-4">
      {/* Materials */}
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1.5">Material Budget</p>
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-xs">
            <thead className="bg-secondary/30 text-muted-foreground">
              <tr>{['Item', 'Qty', 'Unit Price (ETB)', 'Total (ETB)'].map(h => <th key={h} className="px-3 py-2 text-left font-semibold">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-border">
              {materials.length === 0
                ? <tr><td colSpan={4} className="px-3 py-3 text-center text-muted-foreground">No materials.</td></tr>
                : materials.map((r, i) => (
                  <tr key={i} className="bg-card">
                    <td className="px-3 py-1.5">{r.item || '—'}</td>
                    <td className="px-3 py-1.5">{r.quantity || '—'}</td>
                    <td className="px-3 py-1.5">{r.unit_price || '—'}</td>
                    <td className="px-3 py-1.5 font-medium">{r.total || '0.00'}</td>
                  </tr>
                ))
              }
              {materials.length > 0 && (
                <tr className="bg-secondary/20 font-bold">
                  <td colSpan={3} className="px-3 py-1.5 text-right text-muted-foreground">Subtotal</td>
                  <td className="px-3 py-1.5 text-primary">{totalMat.toLocaleString()} ETB</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Services */}
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1.5">Service Budget</p>
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-xs">
            <thead className="bg-secondary/30 text-muted-foreground">
              <tr>{['Service', 'Provider', 'Cost (ETB)', 'Purpose'].map(h => <th key={h} className="px-3 py-2 text-left font-semibold">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-border">
              {services.length === 0
                ? <tr><td colSpan={4} className="px-3 py-3 text-center text-muted-foreground">No services.</td></tr>
                : services.map((r, i) => (
                  <tr key={i} className="bg-card">
                    <td className="px-3 py-1.5">{r.service || '—'}</td>
                    <td className="px-3 py-1.5">{r.provider || '—'}</td>
                    <td className="px-3 py-1.5 font-medium">{r.cost || '0.00'}</td>
                    <td className="px-3 py-1.5">{r.purpose || '—'}</td>
                  </tr>
                ))
              }
              {services.length > 0 && (
                <tr className="bg-secondary/20 font-bold">
                  <td colSpan={2} className="px-3 py-1.5 text-right text-muted-foreground">Subtotal</td>
                  <td className="px-3 py-1.5 text-primary">{totalSvc.toLocaleString()} ETB</td>
                  <td />
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Grand total */}
      <div className="flex justify-end">
        <div className="bg-primary/10 border border-primary/20 rounded-xl px-5 py-2.5 text-right">
          <p className="text-[10px] text-muted-foreground">Grand Total</p>
          <p className="text-lg font-bold text-primary">{grand.toLocaleString()} ETB</p>
        </div>
      </div>
    </div>
  );
}

// ── Agreement PDF panel (blob-URL approach, avoids direct token in src) ──────

// ── Proposal document panel shown to mentor (full document + signatures) ─────

function ProposalDocPanel({ doc }: { doc: IncubationDocument }) {
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const blobUrl = await fetchPdfBlobUrl(`/incubation/documents/${doc.startup_id}/proposal/pdf`);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = doc.pdf_original_name || 'AASTU_Detailed_Proposal.pdf';
      a.click();
      URL.revokeObjectURL(blobUrl);
    } catch { /* silent */ } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Detailed Proposal — Signed Document</p>
        <button
          onClick={handleDownload}
          disabled={downloading}
          className="flex items-center gap-1.5 px-3 py-1.5 border border-border rounded-lg text-xs font-medium hover:bg-secondary transition disabled:opacity-40"
        >
          {downloading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
          Download PDF
        </button>
      </div>

      {/* Inline document rendering with signatures at the end */}
      <div className="border border-border rounded-xl overflow-hidden bg-white">
        <div className="overflow-y-auto p-5" style={{ maxHeight: 560 }}>
          <ProposalTemplate
            data={doc.form_data || {}}
            innovatorSignature={doc.innovator_signature_data}
            advisorSignature={doc.advisor_signature_data}
          />
        </div>
      </div>
    </div>
  );
}

function AgreementDocPanel({ doc }: { doc: IncubationDocument }) {
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async () => {
    if (!doc.pdf_file_path) return;
    setDownloading(true);
    try {
      const blobUrl = await fetchPdfBlobUrl(`/incubation/documents/${doc.startup_id}/agreement/pdf`);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = doc.pdf_original_name || 'AASTU_Agreement_Letter.pdf';
      a.click();
      URL.revokeObjectURL(blobUrl);
    } catch { /* silent */ } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
          Agreement Letter — {doc.innovator_signed && doc.advisor_signed && doc.vp_signed && doc.uil_signed ? 'Fully Executed' : 'Signatures In Progress'}
        </p>
        {doc.pdf_file_path && (
          <button
            onClick={handleDownload}
            disabled={downloading}
            className="flex items-center gap-1.5 px-3 py-1.5 border border-border rounded-lg text-xs font-medium hover:bg-secondary transition disabled:opacity-40"
          >
            {downloading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
            Download PDF
          </button>
        )}
      </div>

      {/* Inline template with all 4 signatures embedded */}
      <div className="border border-border rounded-xl overflow-hidden bg-white">
        <div className="overflow-y-auto p-5" style={{ maxHeight: 560 }}>
          <AgreementLetterTemplate
            data={doc.form_data || {}}
            innovatorSignature={doc.innovator_signature_data}
            advisorSignature={doc.advisor_signature_data}
            vpSignature={doc.vp_signature_data}
            uilSignature={doc.uil_signature_data}
          />
        </div>
      </div>
    </div>
  );
}

// ── Signatures panel shown inside the mentor's review card ────────────────────

function MentorSignaturesView({ doc }: { doc: IncubationDocument }) {
  const sigs = [
    { label: 'Innovator', data: doc.innovator_signature_data },
    { label: 'Advisor', data: doc.advisor_signature_data },
    { label: 'VP (VPRTT)', data: doc.vp_signature_data },
    { label: 'UIL Directorate', data: doc.uil_signature_data },
  ].filter(s => s.data);

  if (sigs.length === 0) return null;

  return (
    <div className="mt-3">
      <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2">Signatures</p>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {sigs.map(({ label, data }) => (
          <div key={label} className="bg-secondary/20 border border-border rounded-xl p-2 text-center">
            <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider mb-1">{label}</p>
            <img src={data!} alt={`${label} signature`} className="h-10 object-contain mx-auto border border-border rounded bg-white p-0.5" />
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Main tab ──────────────────────────────────────────────────────────────────

type DocWithMeta = IncubationDocument & { startup_name: string; innovator_name?: string };

function DocCard({
  doc,
  i,
  expanded,
  setExpanded,
  reviewing,
  setReviewing,
  comment,
  setComment,
  submitting,
  reviewError,
  setReviewError,
  onReview,
  readOnly,
}: {
  doc: DocWithMeta;
  i: number;
  expanded: string | null;
  setExpanded: (v: string | null) => void;
  reviewing: string | null;
  setReviewing: (v: string | null) => void;
  comment: string;
  setComment: (v: string) => void;
  submitting: boolean;
  reviewError: string;
  setReviewError: (v: string) => void;
  onReview: (id: string, status: 'approved' | 'revision_requested' | 'rejected') => void;
  readOnly?: boolean;
}) {
  const isExpanded = expanded === doc.id;
  const isReviewing = reviewing === doc.id;

  return (
    <motion.div key={doc.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
      className="bg-card border border-border rounded-2xl p-5">

      {/* Header row */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <p className="font-bold text-foreground">{doc.startup_name}</p>
            <span className="text-muted-foreground">·</span>
            <p className="text-sm text-muted-foreground">{DOC_LABELS[doc.doc_type]}</p>
            <DocStatusBadge status={doc.status} />
          </div>
          {doc.innovator_name && (
            <p className="text-xs text-muted-foreground">Innovator: {doc.innovator_name}</p>
          )}
          {doc.submitted_at && (
            <p className="text-xs text-muted-foreground">Submitted {new Date(doc.submitted_at).toLocaleDateString()}</p>
          )}
          {readOnly && doc.mentor_comments && (
            <p className="text-xs text-muted-foreground mt-1 italic">Your feedback: {doc.mentor_comments}</p>
          )}
        </div>
        <div className="flex gap-2 flex-shrink-0">
          <button
            onClick={() => setExpanded(isExpanded ? null : doc.id)}
            className="flex items-center gap-1.5 px-3 py-2 border border-border rounded-xl text-xs font-medium hover:bg-secondary transition"
          >
            <Eye className="w-3.5 h-3.5" /> {isExpanded ? 'Hide' : 'View'}
          </button>
          {!readOnly && !isReviewing && (
            <button
              onClick={() => { setReviewing(doc.id); setComment(''); setReviewError(''); setExpanded(doc.id); }}
              className="flex items-center gap-1.5 px-3 py-2 bg-primary text-primary-foreground rounded-xl text-xs font-bold hover:opacity-90 transition"
            >
              <ClipboardCheck className="w-3.5 h-3.5" /> Review
            </button>
          )}
        </div>
      </div>

      {/* Document details (expanded) */}
      {isExpanded && (
        <div className="mt-4 pt-4 border-t border-border space-y-4">
          {doc.doc_type === 'budget_list' && (
            <MentorBudgetView formData={doc.form_data} />
          )}
          {doc.doc_type !== 'budget_list' && (
            <>
              {doc.doc_type === 'detailed_proposal' && (
                <ProposalDocPanel doc={doc} />
              )}
              {doc.doc_type === 'agreement_letter' && (
                <AgreementDocPanel doc={doc} />
              )}
            </>
          )}
        </div>
      )}

      {/* Review panel */}
      {isReviewing && (
        <div className="mt-4 space-y-3 pt-4 border-t border-border">
          {doc.doc_type === 'agreement_letter' ? (
            <div className="space-y-3">
              <div className="flex items-start gap-2 p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-700">
                <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                Agreement letters can only be approved. After approval the VP and UIL will be notified to sign.
              </div>
              {reviewError && (
                <p className="text-xs text-red-500 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" /> {reviewError}
                </p>
              )}
              <div className="flex gap-2">
                <button
                  onClick={() => onReview(doc.id, 'approved')}
                  disabled={submitting}
                  className="flex items-center gap-1.5 px-4 py-2 bg-green-100 text-green-700 rounded-xl text-xs font-bold hover:bg-green-600 hover:text-white transition disabled:opacity-40"
                >
                  {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />} Approve
                </button>
                <button
                  onClick={() => { setReviewing(null); setReviewError(''); }}
                  className="ml-auto text-xs text-muted-foreground hover:text-foreground transition"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <>
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">
                  Feedback / Comment
                  <span className="font-normal text-muted-foreground ml-1">(required for revision request or rejection)</span>
                </label>
                <textarea
                  value={comment}
                  onChange={e => { setComment(e.target.value); setReviewError(''); }}
                  rows={3}
                  className="w-full px-4 py-2.5 border border-border rounded-xl text-sm bg-background resize-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
                  placeholder="Add feedback for the innovator..."
                />
              </div>
              {reviewError && (
                <p className="text-xs text-red-500 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" /> {reviewError}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => onReview(doc.id, 'approved')}
                  disabled={submitting}
                  className="flex items-center gap-1.5 px-4 py-2 bg-green-100 text-green-700 rounded-xl text-xs font-bold hover:bg-green-600 hover:text-white transition disabled:opacity-40"
                >
                  {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />} Approve
                </button>
                <button
                  onClick={() => onReview(doc.id, 'revision_requested')}
                  disabled={submitting || !comment.trim()}
                  className="flex items-center gap-1.5 px-4 py-2 bg-amber-100 text-amber-700 rounded-xl text-xs font-bold hover:bg-amber-600 hover:text-white transition disabled:opacity-40"
                >
                  <AlertCircle className="w-3.5 h-3.5" /> Request Revision
                </button>
                <button
                  onClick={() => onReview(doc.id, 'rejected')}
                  disabled={submitting || !comment.trim()}
                  className="flex items-center gap-1.5 px-4 py-2 bg-red-100 text-red-700 rounded-xl text-xs font-bold hover:bg-red-600 hover:text-white transition disabled:opacity-40"
                >
                  <XCircle className="w-3.5 h-3.5" /> Reject
                </button>
                <button
                  onClick={() => { setReviewing(null); setReviewError(''); }}
                  className="ml-auto text-xs text-muted-foreground hover:text-foreground transition"
                >
                  Cancel
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </motion.div>
  );
}

// ─── Resource Listings Tab (Mentor) ───────────────────────────────────────────

const RESOURCE_TYPE_LABELS: Record<string, string> = {
  lab_access: 'Lab Access',
  materials: 'Materials',
  equipment: 'Equipment',
  other: 'Other',
};

function MentorResourceListingsTab() {
  const [listings, setListings] = useState<ResourceListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [form, setForm] = useState<CreateListingPayload>({
    title: '', resource_type: 'equipment', description: '', quantity: '', location: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getMyListings();
      setListings(res.data);
    } catch { setError('Failed to load listings.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const resetForm = () => {
    setForm({ title: '', resource_type: 'equipment', description: '', quantity: '', location: '' });
    setEditingId(null);
    setShowForm(false);
  };

  const handleSave = async () => {
    if (!form.title.trim()) { setError('Title is required.'); return; }
    setSaving(true);
    setError('');
    try {
      if (editingId) {
        await updateListing(editingId, form);
      } else {
        await createListing(form);
      }
      await load();
      resetForm();
    } catch { setError('Failed to save listing.'); }
    finally { setSaving(false); }
  };

  const handleDelete = async (id: string) => {
    setDeleting(id);
    try {
      await deleteListing(id);
      setListings(prev => prev.filter(l => l.id !== id));
    } catch { setError('Failed to delete listing.'); }
    finally { setDeleting(null); }
  };

  const handleToggleAvailability = async (listing: ResourceListing) => {
    try {
      await updateListing(listing.id, { is_available: !listing.is_available });
      setListings(prev => prev.map(l => l.id === listing.id ? { ...l, is_available: !l.is_available } : l));
    } catch { setError('Failed to update availability.'); }
  };

  const startEdit = (listing: ResourceListing) => {
    setForm({
      title: listing.title,
      resource_type: listing.resource_type,
      description: listing.description || '',
      quantity: listing.quantity || '',
      location: listing.location || '',
    });
    setEditingId(listing.id);
    setShowForm(true);
  };

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="animate-spin text-primary" size={28} /></div>;

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-black text-foreground">Available Resources</h2>
          <p className="text-sm text-muted-foreground mt-0.5">List resources innovators can browse and request from you.</p>
        </div>
        {!showForm && (
          <button
            onClick={() => { resetForm(); setShowForm(true); }}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-xl text-sm font-bold hover:opacity-90 transition"
          >
            <Plus size={15} /> Add Resource
          </button>
        )}
      </div>

      {error && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-3">{error}</p>}

      {/* Add / Edit form */}
      {showForm && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-card border border-primary/30 rounded-2xl p-5 space-y-4"
        >
          <h3 className="text-sm font-black uppercase tracking-widest text-primary">
            {editingId ? 'Edit Listing' : 'New Resource Listing'}
          </h3>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1.5">Title *</label>
              <input
                value={form.title}
                onChange={e => setForm(p => ({ ...p, title: e.target.value }))}
                placeholder="e.g. 3D Printer — FDM"
                className="w-full px-3 py-2.5 border border-border rounded-xl text-sm bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1.5">Resource Type *</label>
              <select
                value={form.resource_type}
                onChange={e => setForm(p => ({ ...p, resource_type: e.target.value as ResourceListing['resource_type'] }))}
                className="w-full px-3 py-2.5 border border-border rounded-xl text-sm bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
              >
                {Object.entries(RESOURCE_TYPE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1.5">Quantity / Availability</label>
              <input
                value={form.quantity}
                onChange={e => setForm(p => ({ ...p, quantity: e.target.value }))}
                placeholder="e.g. 2 units, unlimited, by appointment"
                className="w-full px-3 py-2.5 border border-border rounded-xl text-sm bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1.5">Location</label>
              <input
                value={form.location}
                onChange={e => setForm(p => ({ ...p, location: e.target.value }))}
                placeholder="e.g. Lab 3, Building B"
                className="w-full px-3 py-2.5 border border-border rounded-xl text-sm bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-foreground mb-1.5">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
              placeholder="Any usage conditions, schedule, or notes..."
              className="w-full px-3 py-2.5 border border-border rounded-xl text-sm bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition resize-none"
            />
          </div>
          <div className="flex gap-3 pt-1">
            <button onClick={resetForm} className="px-4 py-2 border border-border rounded-xl text-sm font-medium hover:bg-secondary transition">Cancel</button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex items-center gap-2 px-5 py-2 bg-primary text-primary-foreground rounded-xl text-sm font-bold hover:opacity-90 transition disabled:opacity-40"
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : null}
              {editingId ? 'Save Changes' : 'Add Listing'}
            </button>
          </div>
        </motion.div>
      )}

      {/* Listings grid */}
      {listings.length === 0 && !showForm ? (
        <div className="bg-card border border-dashed border-border rounded-2xl p-14 text-center">
          <Boxes className="w-12 h-12 text-muted-foreground/20 mx-auto mb-4" />
          <p className="font-bold text-foreground mb-1">No resource listings yet</p>
          <p className="text-sm text-muted-foreground">Add resources so innovators can see what's available and request them.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {listings.map((listing, i) => (
            <motion.div
              key={listing.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
              className={cn(
                'bg-card border rounded-2xl p-5 space-y-3 transition',
                listing.is_available ? 'border-border' : 'border-border opacity-60'
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <Package className="text-primary" size={16} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-foreground text-sm truncate">{listing.title}</p>
                  <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wide">
                    {RESOURCE_TYPE_LABELS[listing.resource_type]}
                  </p>
                </div>
                <span className={cn(
                  'text-[10px] px-2 py-0.5 rounded-full font-black uppercase tracking-widest flex-shrink-0',
                  listing.is_available ? 'bg-green-100 text-green-700' : 'bg-secondary text-muted-foreground'
                )}>
                  {listing.is_available ? 'Available' : 'Unavailable'}
                </span>
              </div>

              {listing.description && (
                <p className="text-xs text-muted-foreground leading-relaxed">{listing.description}</p>
              )}

              <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                {listing.quantity && (
                  <span className="flex items-center gap-1">
                    <Boxes size={11} /> {listing.quantity}
                  </span>
                )}
                {listing.location && (
                  <span className="flex items-center gap-1">
                    <MapPin size={11} /> {listing.location}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 pt-1 border-t border-border">
                <button
                  onClick={() => handleToggleAvailability(listing)}
                  className={cn(
                    'flex-1 py-1.5 text-xs font-bold rounded-lg border transition',
                    listing.is_available
                      ? 'border-amber-200 text-amber-700 hover:bg-amber-50'
                      : 'border-green-200 text-green-700 hover:bg-green-50'
                  )}
                >
                  {listing.is_available ? 'Mark Unavailable' : 'Mark Available'}
                </button>
                <button
                  onClick={() => startEdit(listing)}
                  className="p-1.5 text-muted-foreground hover:text-primary rounded-lg hover:bg-secondary transition"
                >
                  <PenLine size={14} />
                </button>
                <button
                  onClick={() => handleDelete(listing.id)}
                  disabled={deleting === listing.id}
                  className="p-1.5 text-muted-foreground hover:text-red-500 rounded-lg hover:bg-red-50 transition disabled:opacity-40"
                >
                  {deleting === listing.id ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </motion.div>
  );
}

// ── Mentor agreement-letter generation card ───────────────────────────────────

function MentorAgreementCard({ startup, onDone }: { startup: MentorAgreementStartup; onDone: () => void }) {
  const APPROVED = ['approved', 'mentor_approved'];
  const canGenerate = APPROVED.includes(startup.proposal_status ?? '') && APPROVED.includes(startup.budget_status ?? '');
  const alreadySent = !!startup.agreement_status;

  const [open, setOpen] = useState(false);
  const [formData, setFormData] = useState<Record<string, unknown>>(() => {
    try { return startup.agreement_form_data ? JSON.parse(startup.agreement_form_data) : {}; } catch { return {}; }
  });
  const [status, setStatus] = useState<'idle' | 'saving' | 'sending'>('idle');
  const [error, setError] = useState('');
  const [showPreview, setShowPreview] = useState(false);

  const handleChange = (k: string, v: unknown) => setFormData(p => ({ ...p, [k]: v }));

  const handleSave = async () => {
    setStatus('saving'); setError('');
    try {
      await saveDocument(startup.startup_id, 'agreement_letter', formData);
    } catch (e: any) {
      setError(e?.response?.data?.error?.message || 'Failed to save.');
    } finally { setStatus('idle'); }
  };

  const handleSend = async () => {
    setStatus('sending'); setError('');
    try {
      await mentorGenerateAgreementLetter(startup.startup_id, formData);
      onDone();
    } catch (e: any) {
      setError(e?.response?.data?.error?.message || 'Failed to send.');
    } finally { setStatus('idle'); }
  };

  return (
    <div className={cn(
      'bg-card border rounded-2xl overflow-hidden',
      canGenerate ? 'border-border' : 'border-border/50 opacity-70'
    )}>
      {/* Header */}
      <div
        className="flex items-center justify-between px-5 py-4 cursor-pointer hover:bg-secondary/10 transition"
        onClick={() => canGenerate && setOpen(o => !o)}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center font-black text-primary text-sm flex-shrink-0">
            {startup.startup_name.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="font-bold text-foreground text-sm truncate">{startup.startup_name}</p>
            <p className="text-xs text-muted-foreground">{startup.innovator_name}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {/* Status pills */}
          <span className={cn('text-[10px] px-2 py-0.5 rounded-full font-black uppercase tracking-widest',
            APPROVED.includes(startup.proposal_status ?? '') ? 'bg-green-100 text-green-700' : 'bg-secondary text-muted-foreground')}>
            Proposal {APPROVED.includes(startup.proposal_status ?? '') ? '✓' : '—'}
          </span>
          <span className={cn('text-[10px] px-2 py-0.5 rounded-full font-black uppercase tracking-widest',
            APPROVED.includes(startup.budget_status ?? '') ? 'bg-green-100 text-green-700' : 'bg-secondary text-muted-foreground')}>
            Budget {APPROVED.includes(startup.budget_status ?? '') ? '✓' : '—'}
          </span>
          {alreadySent && (
            <span className="text-[10px] px-2 py-0.5 rounded-full font-black uppercase tracking-widest bg-blue-100 text-blue-700">
              Sent
            </span>
          )}
          {!canGenerate && <Lock size={14} className="text-muted-foreground ml-1" />}
          {canGenerate && <ChevronRight size={14} className={cn('text-muted-foreground transition', open && 'rotate-90')} />}
        </div>
      </div>

      {/* Locked message */}
      {!canGenerate && (
        <div className="px-5 pb-4">
          <p className="text-xs text-muted-foreground flex items-center gap-1.5">
            <Lock size={11} />
            Agreement letter is locked until both the Detailed Proposal and Budget List are approved.
          </p>
        </div>
      )}

      {/* Form (expanded) */}
      {open && canGenerate && (
        <div className="border-t border-border p-5 space-y-5">
          {error && (
            <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-2.5 flex items-center gap-2">
              <AlertCircle size={13} /> {error}
            </p>
          )}

          <div className="grid xl:grid-cols-2 gap-6">
            {/* Form fields */}
            <div className="space-y-4">
              <p className="text-xs font-black uppercase tracking-widest text-muted-foreground">Agreement Letter Details</p>
              <AgreementForm data={formData} onChange={handleChange} />
            </div>

            {/* Live preview */}
            <div className="flex flex-col">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-black uppercase tracking-widest text-muted-foreground">Preview</p>
                <button
                  onClick={() => setShowPreview(p => !p)}
                  className="text-xs text-primary font-medium hover:underline"
                >
                  {showPreview ? 'Hide' : 'Show'} Preview
                </button>
              </div>
              {showPreview && (
                <div className="flex-1 border border-border rounded-xl overflow-hidden">
                  <div className="overflow-y-auto p-4 bg-white text-black" style={{ maxHeight: '500px' }}>
                    <AgreementLetterTemplate data={formData} />
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex gap-3 pt-2 border-t border-border">
            <button
              onClick={handleSave}
              disabled={status !== 'idle'}
              className="flex items-center gap-2 px-4 py-2.5 border border-border rounded-xl text-sm font-medium hover:bg-secondary transition disabled:opacity-40"
            >
              {status === 'saving' ? <Loader2 size={14} className="animate-spin" /> : null}
              Save Draft
            </button>
            <button
              onClick={handleSend}
              disabled={status !== 'idle'}
              className="flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-xl text-sm font-bold hover:opacity-90 transition disabled:opacity-40"
            >
              {status === 'sending' ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
              {alreadySent ? 'Re-send for Signatures' : 'Send for Signatures'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function IncubationDocsTab({
  startupId,
  variant = 'all',
  onWorkDone,
}: {
  startupId?: string;
  variant?: 'all' | 'documents' | 'award-letters';
  onWorkDone?: () => void;
} = {}) {
  const [queue, setQueue] = useState<DocWithMeta[]>([]);
  const [completed, setCompleted] = useState<DocWithMeta[]>([]);
  const [agreementStartups, setAgreementStartups] = useState<MentorAgreementStartup[]>([]);
  const [loading, setLoading] = useState(true);
  const [reviewing, setReviewing] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState('');

  const load = useCallback(async () => {
    try {
      const [q, c, startups] = await Promise.all([
        getMentorReviewQueue(),
        getMentorReviewedDocs(),
        getMentorAgreementStartups(),
      ]);
      setQueue(q);
      setCompleted(c);
      setAgreementStartups(startups);
    } catch { /* silent */ }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleReview = async (id: string, status: 'approved' | 'revision_requested' | 'rejected') => {
    if ((status === 'revision_requested' || status === 'rejected') && !comment.trim()) {
      setReviewError('Feedback comment is required when requesting a revision or rejecting.');
      return;
    }
    setSubmitting(true);
    setReviewError('');
    try {
      await reviewDocument(id, status, comment);
      setReviewing(null);
      setComment('');
      await load();
      onWorkDone?.();
    } catch (err: any) {
      setReviewError(err?.response?.data?.error?.message || 'Failed to submit review. Please try again.');
    } finally { setSubmitting(false); }
  };

  if (loading) return <div className="flex items-center justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;

  const scopedQueue = startupId ? queue.filter(d => d.startup_id === startupId) : queue;
  const scopedCompleted = startupId ? completed.filter(d => d.startup_id === startupId) : completed;
  const scopedAgreements = startupId
    ? agreementStartups.filter(s => s.startup_id === startupId)
    : agreementStartups;

  const showAgreements = variant === 'all' || variant === 'award-letters';
  const showDocQueue = variant === 'all' || variant === 'documents';

  const sharedProps = { expanded, setExpanded, reviewing, setReviewing, comment, setComment, submitting, reviewError, setReviewError, onReview: handleReview };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8">

      {showAgreements && (
      <div className="space-y-3">
        <div>
          <h3 className="text-base font-black text-foreground flex items-center gap-2">
            <FileText size={16} className="text-primary" /> Agreement Letters
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Generate and send agreement letters to innovators. Unlocks when both Proposal and Budget are approved.
          </p>
        </div>
        {scopedAgreements.length === 0 ? (
          <div className="text-center py-10 bg-card border border-dashed border-border rounded-2xl">
            <FileText className="w-8 h-8 text-muted-foreground/20 mx-auto mb-2" />
            <p className="text-sm text-muted-foreground font-medium">
              {startupId ? 'No agreement letter action needed for this startup.' : 'No assigned startups found.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {scopedAgreements.map(s => (
              <MentorAgreementCard key={s.startup_id} startup={s} onDone={() => { load(); onWorkDone?.(); }} />
            ))}
          </div>
        )}
      </div>
      )}

      {showDocQueue && (
      <div className="space-y-3">
        <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
          <Clock size={12} /> Pending Review ({scopedQueue.length})
        </p>
        {scopedQueue.length === 0 ? (
          <div className="text-center py-12 bg-card border border-dashed border-border rounded-2xl">
            <FileText className="w-10 h-10 text-muted-foreground/20 mx-auto mb-3" />
            <p className="text-muted-foreground font-medium text-sm">No documents pending review.</p>
          </div>
        ) : scopedQueue.map((doc, i) => (
          <DocCard key={doc.id} doc={doc} i={i} {...sharedProps} />
        ))}
      </div>
      )}

      {showDocQueue && scopedCompleted.length > 0 && (
        <div className="space-y-3">
          <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
            <CheckCircle2 size={12} /> Completed Reviews ({scopedCompleted.length})
          </p>
          {scopedCompleted.map((doc, i) => (
            <DocCard key={doc.id} doc={doc} i={i} {...sharedProps} readOnly />
          ))}
        </div>
      )}
    </motion.div>
  );
}

// ─── Award Letters Tab ────────────────────────────────────────────────────────

function numberToWords(n: number): string {
  if (!n || isNaN(n) || n <= 0) return '';
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven',
    'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen',
    'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  function below1000(x: number): string {
    if (x === 0) return '';
    if (x < 20) return ones[x];
    if (x < 100) return tens[Math.floor(x / 10)] + (x % 10 ? '-' + ones[x % 10] : '');
    return ones[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' ' + below1000(x % 100) : '');
  }
  const whole = Math.floor(n);
  const parts: string[] = [];
  if (whole >= 1000000) parts.push(below1000(Math.floor(whole / 1000000)) + ' Million');
  if (Math.floor(whole / 1000) % 1000 !== 0) parts.push(below1000(Math.floor(whole / 1000) % 1000) + ' Thousand');
  if (whole % 1000 !== 0) parts.push(below1000(whole % 1000));
  return parts.join(' ');
}

type CompletedAgreement = IncubationDocument & {
  startup_name: string;
  startup_id: string;
  innovator_name?: string;
  vp_signed: boolean;
  uil_signed: boolean;
  award_letter_id?: string | null;
  award_letter_status?: string | null;
  award_letter_issued_at?: string | null;
  award_letter_form_data?: Record<string, unknown> | null;
};

// ── Per-startup award letter card ─────────────────────────────────────────────

function AwardLetterCard({ item, onIssued }: { item: CompletedAgreement; onIssued: () => void }) {
  const [form, setForm] = useState<Record<string, string>>({
    recipient_title: 'Mr.',
    recipient_name: '',
    ref_no: '',
    date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }),
    project_title: '',
    code_no: '',
    fund_amount: '',
    fund_amount_words: '',
  });
  const [loadingPrefill, setLoadingPrefill] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [issued, setIssued] = useState(!!item.award_letter_id);
  const [issuedAt, setIssuedAt] = useState(item.award_letter_issued_at || '');
  const [showReissue, setShowReissue] = useState(false);
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  const fullySigned = item.vp_signed && item.uil_signed;
  const fd = (item.form_data || {}) as Record<string, unknown>;

  useEffect(() => {
    getAwardLetterPrefill(item.startup_id)
      .then(prefill => {
        const amount = Number(prefill.fund_amount) || 0;
        setForm({
          recipient_title: prefill.recipient_title || 'Mr.',
          recipient_name: prefill.recipient_name || '',
          ref_no: prefill.ref_no || '',
          date: prefill.date || new Date().toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }),
          project_title: prefill.project_title || '',
          code_no: prefill.code_no || '',
          fund_amount: prefill.fund_amount || '',
          fund_amount_words: amount > 0 ? numberToWords(amount) : '',
        });
      })
      .catch(() => {
        setForm(p => ({
          ...p,
          project_title: String(fd.project_title || ''),
          fund_amount: String(fd.fund_amount || ''),
        }));
      })
      .finally(() => setLoadingPrefill(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.startup_id]);

  useEffect(() => {
    if (!issued || showReissue) return;
    let url = '';
    fetchPdfBlobUrl(`/incubation/documents/${item.startup_id}/award-letter/pdf`)
      .then(u => { url = u; setPdfBlobUrl(u); })
      .catch(() => { });
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [issued, showReissue, item.startup_id]);

  const handleIssue = async () => {
    setSubmitting(true);
    setError('');
    try {
      await issueAwardLetter(item.startup_id, form);
      setIssued(true);
      setIssuedAt(new Date().toISOString());
      setShowReissue(false);
      setPdfBlobUrl(null);
      onIssued();
    } catch (e: unknown) {
      setError(
        (e as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message
        || 'Failed to issue award letter.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const updateField = (key: string, value: string) =>
    setForm(p => ({ ...p, [key]: value }));

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const blobUrl = await fetchPdfBlobUrl(`/incubation/documents/${item.startup_id}/award-letter/pdf`);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `award_letter_${item.startup_name.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
      a.click();
      URL.revokeObjectURL(blobUrl);
    } catch {
      // silently fail — iframe already shows any load error
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden">
      {/* Card header */}
      <div className="flex items-start justify-between p-5 border-b border-border">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <p className="font-bold text-foreground">{item.startup_name}</p>
            {issued && !showReissue && (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-green-100 text-green-700 font-black uppercase tracking-wide">
                Award Issued
              </span>
            )}
            {fullySigned ? (
              <span className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-green-50 text-green-700 border border-green-200 font-semibold">
                <CheckCircle2 className="w-3 h-3" /> Agreement Signed
              </span>
            ) : (
              <span className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-semibold">
                <AlertCircle className="w-3 h-3" /> Pending VP / UIL Signatures
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Project: {String(fd.project_title || '—')} &nbsp;·&nbsp;
            Innovator: {item.innovator_name || String(fd.innovator_lead || '—')}
            {fd.fund_amount ? ` · ${Number(fd.fund_amount).toLocaleString()} ETB` : ''}
          </p>
        </div>
        {issued && !showReissue && (
          <button onClick={() => setShowReissue(true)}
            className="text-xs text-muted-foreground hover:text-foreground underline ml-4 flex-shrink-0">
            Re-issue
          </button>
        )}
      </div>

      {/* Card body */}
      {loadingPrefill ? (
        <div className="flex items-center justify-center gap-2 py-10">
          <Loader2 className="w-5 h-5 animate-spin text-primary" />
          <span className="text-sm text-muted-foreground">Loading pre-filled data…</span>
        </div>
      ) : issued && !showReissue ? (
        /* Issued view */
        <div className="p-5 space-y-4">
          <div className="flex items-center gap-3 p-4 bg-green-50 border border-green-200 rounded-xl">
            <CheckCircle2 className="w-5 h-5 text-green-600 flex-shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-semibold text-green-700">Award Letter Issued</p>
              {issuedAt && (
                <p className="text-xs text-green-600 mt-0.5">
                  {new Date(issuedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                </p>
              )}
            </div>
            <button
              onClick={handleDownload}
              disabled={downloading}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-primary text-primary-foreground rounded-xl text-xs font-bold hover:opacity-90 transition disabled:opacity-60">
              {downloading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
              {downloading ? 'Downloading…' : 'Download PDF'}
            </button>
          </div>
          {pdfBlobUrl
            ? <iframe src={pdfBlobUrl} title="Award Letter" className="w-full rounded-xl border border-border" style={{ height: '580px' }} />
            : <div className="flex items-center justify-center h-24 text-xs text-muted-foreground gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Loading PDF…</div>
          }
        </div>
      ) : (
        /* Form + live preview */
        <div className="p-5">
          {!fullySigned && (
            <div className="mb-5 flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-700">
              <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
              The agreement letter is still pending signatures from VP and UIL. You can prepare the award letter now, but issuing it requires all signatures first.
            </div>
          )}

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            {/* Left: form fields */}
            <div className="space-y-4">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Award Letter Details</p>

              {/* Title + Recipient Name */}
              <div className="flex gap-2">
                <div className="w-28 flex-shrink-0">
                  <label className="block text-xs font-semibold text-foreground mb-1.5">Title</label>
                  <select
                    value={form.recipient_title}
                    onChange={e => updateField('recipient_title', e.target.value)}
                    className="w-full px-3 py-2.5 border border-border rounded-xl text-sm bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
                  >
                    {['Mr.', 'Mrs.', 'Ms.', 'Dr.', 'Prof.'].map(t => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div className="flex-1">
                  <label className="block text-xs font-semibold text-foreground mb-1.5">Recipient Name (Mentor/Coach)</label>
                  <input
                    type="text"
                    value={form.recipient_name}
                    onChange={e => updateField('recipient_name', e.target.value)}
                    placeholder="Full name of the mentor"
                    className="w-full px-3 py-2.5 border border-border rounded-xl text-sm bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
                  />
                </div>
              </div>

              {/* Ref No + Date */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">Ref. No. (ቁጥር)</label>
                  <input
                    type="text"
                    value={form.ref_no}
                    onChange={e => updateField('ref_no', e.target.value)}
                    placeholder="e.g. UIL/001/2024"
                    className="w-full px-3 py-2.5 border border-border rounded-xl text-sm bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">Date (ቀን)</label>
                  <input
                    type="text"
                    value={form.date}
                    onChange={e => updateField('date', e.target.value)}
                    placeholder="DD/MM/YYYY"
                    className="w-full px-3 py-2.5 border border-border rounded-xl text-sm bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
                  />
                </div>
              </div>

              {/* Project Title */}
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">Project Title</label>
                <input
                  type="text"
                  value={form.project_title}
                  onChange={e => updateField('project_title', e.target.value)}
                  placeholder="Full project title"
                  className="w-full px-3 py-2.5 border border-border rounded-xl text-sm bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
                />
              </div>

              {/* Code No */}
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">Code No.</label>
                <input
                  type="text"
                  value={form.code_no}
                  onChange={e => updateField('code_no', e.target.value)}
                  placeholder="e.g. IINGP 001/2024"
                  className="w-full px-3 py-2.5 border border-border rounded-xl text-sm bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
                />
              </div>

              {/* Fund Amount */}
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">Grant Amount (ETB)</label>
                <input
                  type="number"
                  value={form.fund_amount}
                  onChange={e => {
                    const v = e.target.value;
                    const n = Number(v);
                    setForm(p => ({
                      ...p,
                      fund_amount: v,
                      fund_amount_words: !isNaN(n) && n > 0 ? numberToWords(n) : p.fund_amount_words,
                    }));
                  }}
                  placeholder="e.g. 494500"
                  className="w-full px-3 py-2.5 border border-border rounded-xl text-sm bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
                />
              </div>

              {/* Fund Amount Words */}
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">Grant Amount in Words</label>
                <input
                  type="text"
                  value={form.fund_amount_words}
                  onChange={e => updateField('fund_amount_words', e.target.value)}
                  placeholder="e.g. Four Hundred Ninety-Four Thousand Five Hundred"
                  className="w-full px-3 py-2.5 border border-border rounded-xl text-sm bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
                />
              </div>

              {error && (
                <div className="flex items-center gap-2 text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                  <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="flex gap-3 pt-1">
                {showReissue && (
                  <button onClick={() => setShowReissue(false)}
                    className="flex-1 py-2.5 border border-border rounded-xl text-sm font-medium hover:bg-secondary transition">
                    Cancel
                  </button>
                )}
                <button
                  onClick={handleIssue}
                  disabled={submitting || !fullySigned}
                  title={!fullySigned ? 'Agreement must be fully signed by VP and UIL first' : ''}
                  className="flex-1 py-2.5 bg-primary text-primary-foreground rounded-xl text-sm font-bold hover:opacity-90 transition disabled:opacity-40 flex items-center justify-center gap-2"
                >
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  {showReissue ? 'Re-issue Award Letter' : 'Issue Award Letter'}
                </button>
              </div>
            </div>

            {/* Right: live preview */}
            <div className="flex flex-col">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Live Preview</p>
              <div className="flex-1 border border-border rounded-xl overflow-hidden">
                <div className="overflow-y-auto p-5 bg-white text-black" style={{ maxHeight: '620px' }}>
                  <AwardLetterTemplate data={form} />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── AwardLettersTab ───────────────────────────────────────────────────────────

function AwardLettersTab({
  startupId,
  onWorkDone,
}: {
  startupId?: string;
  onWorkDone?: () => void;
} = {}) {
  const [agreements, setAgreements] = useState<CompletedAgreement[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const load = useCallback(async () => {
    setLoadError('');
    try {
      const all = await getMentorCompletedAgreements();
      setAgreements(startupId ? all.filter(a => a.startup_id === startupId) : all);
    }
    catch { setLoadError('Failed to load startups. Please try again.'); }
    finally { setLoading(false); }
  }, [startupId]);

  useEffect(() => { load(); }, [load]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-foreground">Award Letters</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Fill in the award letter details for each startup. The live preview updates as you type. Issue the letter once the agreement is fully signed.
        </p>
        {loadError && (
          <div className="mt-2 flex items-center gap-2 text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-2.5">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{loadError}</span>
            <button onClick={load} className="ml-auto text-xs font-semibold underline hover:no-underline">Retry</button>
          </div>
        )}
      </div>

      {agreements.length === 0 ? (
        <div className="bg-card border border-border rounded-2xl p-12 text-center">
          <FileText className="w-10 h-10 text-muted-foreground/20 mx-auto mb-3" />
          <p className="text-muted-foreground font-medium text-sm">No approved agreement letters yet.</p>
          <p className="text-xs text-muted-foreground mt-1">Once the mentor approves an agreement letter for a startup it will appear here.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {agreements.map((item, i) => (
            <motion.div key={item.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
              <AwardLetterCard item={item} onIssued={() => { load(); onWorkDone?.(); }} />
            </motion.div>
          ))}
        </div>
      )}
    </motion.div>
  );
}

// ─── Grant Evidence Verification Tab ─────────────────────────────────────────

function EvidenceRow({ ev, verifying, onVerify, readOnly }: {
  ev: GrantEvidence;
  verifying: string | null;
  onVerify: (id: string, status: 'verified' | 'rejected') => void;
  readOnly?: boolean;
}) {
  const isVerified = ev.status === 'verified';
  const isRejected = ev.status === 'rejected';

  return (
    <div className={cn(
      'bg-card border rounded-2xl p-5',
      readOnly && isVerified ? 'border-green-200' : readOnly && isRejected ? 'border-red-200' : 'border-border'
    )}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <p className="font-bold text-foreground">{ev.startup_name}</p>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-secondary text-muted-foreground capitalize">
              {ev.evidence_type?.replace('_', ' ')}
            </span>
            {readOnly && (
              <span className={cn(
                'text-[10px] px-2 py-0.5 rounded-full font-black uppercase tracking-widest',
                isVerified ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
              )}>
                {isVerified ? 'Verified' : 'Rejected'}
              </span>
            )}
          </div>
          <p className="text-sm text-muted-foreground mb-1">{ev.description}</p>
          {ev.amount && (
            <p className="text-xs text-muted-foreground">Grant: {Number(ev.amount).toLocaleString()} ETB · {ev.purpose}</p>
          )}
          <p className="text-xs text-muted-foreground mt-1">
            Submitted {new Date(ev.submitted_at).toLocaleDateString()}
            {readOnly && ev.verified_at && ` · Reviewed ${new Date(ev.verified_at).toLocaleDateString()}`}
          </p>
        </div>
        {!readOnly && (
          <div className="flex gap-2 flex-shrink-0">
            <button onClick={() => onVerify(ev.id, 'verified')} disabled={verifying === ev.id}
              className="flex items-center gap-1 px-3 py-2 bg-green-100 text-green-700 rounded-xl text-xs font-bold hover:bg-green-600 hover:text-white transition disabled:opacity-40">
              {verifying === ev.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />} Verify
            </button>
            <button onClick={() => onVerify(ev.id, 'rejected')} disabled={verifying === ev.id}
              className="flex items-center gap-1 px-3 py-2 bg-red-100 text-red-700 rounded-xl text-xs font-bold hover:bg-red-600 hover:text-white transition disabled:opacity-40">
              <XCircle className="w-3.5 h-3.5" /> Reject
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function GrantEvidenceTab({
  startupId,
  onWorkDone,
}: {
  startupId?: string;
  onWorkDone?: () => void;
} = {}) {
  const [pending, setPending] = useState<GrantEvidence[]>([]);
  const [done, setDone] = useState<GrantEvidence[]>([]);
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [q, c] = await Promise.all([getMentorEvidenceQueue(), getMentorCompletedEvidence()]);
      const filter = (list: GrantEvidence[]) =>
        startupId ? list.filter(e => e.startup_id === startupId) : list;
      setPending(filter(q));
      setDone(filter(c));
    } catch { /* silent */ }
    finally { setLoading(false); }
  }, [startupId]);

  useEffect(() => { load(); }, [load]);

  const handleVerify = async (id: string, status: 'verified' | 'rejected') => {
    setVerifying(id);
    try {
      await verifyEvidence(id, status);
      await load();
      onWorkDone?.();
    } catch { /* silent */ }
    finally { setVerifying(null); }
  };

  if (loading) return <div className="flex items-center justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="space-y-3">
        <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
          <Clock size={12} /> Pending Verification ({pending.length})
        </p>
        {pending.length === 0 ? (
          <div className="text-center py-12 bg-card border border-dashed border-border rounded-2xl">
            <CheckCircle2 className="w-10 h-10 text-muted-foreground/20 mx-auto mb-3" />
            <p className="text-muted-foreground font-medium text-sm">No evidence items pending verification.</p>
          </div>
        ) : pending.map(ev => (
          <EvidenceRow key={ev.id} ev={ev} verifying={verifying} onVerify={handleVerify} />
        ))}
      </div>

      {/* Completed */}
      {done.length > 0 && (
        <div className="space-y-3">
          <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
            <CheckCircle2 size={12} /> Reviewed ({done.length})
          </p>
          {done.map(ev => (
            <EvidenceRow key={ev.id} ev={ev} verifying={verifying} onVerify={handleVerify} readOnly />
          ))}
        </div>
      )}
    </motion.div>
  );
}

// ─── Mentor startup hub ───────────────────────────────────────────────────────

function HubActionBadge({ count, className }: { count: number; className?: string }) {
  if (count <= 0) return null;
  return (
    <span
      className={cn(
        'min-w-[18px] h-[18px] flex items-center justify-center rounded-full bg-red-500 text-white text-[10px] font-black px-1',
        className
      )}
      title="Action needed"
    >
      {count > 99 ? '99+' : count}
    </span>
  );
}

function hubFirstPanelWithAction(
  actions: MentorStartupActionSummary['actions']
): MentorStartupPanel {
  const order: MentorStartupPanel[] = ['evaluations', 'documents', 'resources', 'grants', 'award-letters'];
  for (const p of order) {
    if (actionCountForPanel(actions, p) > 0) return p;
  }
  return 'overview';
}

function MentorStartupsListHub() {
  const [startups, setStartups] = useState<MentorStartupActionSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await getMentorActionSummary();
      setStartups(data.startups);
    } catch {
      try {
        const { data } = await getMyStartups();
        setStartups(
          data.map(s => ({
            ...s,
            actions: { evaluations: 0, documents: 0, grants: 0, resources: 0, award_letters: 0 },
            total: 0,
          }))
        );
      } catch {
        setError('Failed to load your startups.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="animate-spin text-primary" size={28} />
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
      <div>
        <h2 className="text-xl font-black text-foreground">My Startups</h2>
        <p className="text-sm text-muted-foreground mt-0.5">
          Open a startup workspace to review evaluations, documents, grants, and resource requests in one place.
        </p>
      </div>
      {error && (
        <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-3">{error}</p>
      )}
      {startups.length === 0 ? (
        <div className="bg-card border border-dashed border-border rounded-2xl p-14 text-center">
          <Building2 className="w-12 h-12 text-muted-foreground/20 mx-auto mb-4" />
          <p className="font-bold text-foreground mb-1">No startups assigned yet</p>
          <p className="text-sm text-muted-foreground">The coordinator will assign startups to you.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {startups.map(s => (
            <Link
              key={s.id}
              to={mentorStartupPath(s.id, s.total > 0 ? hubFirstPanelWithAction(s.actions) : 'overview')}
              className="text-left bg-card border border-border rounded-2xl p-5 space-y-3 hover:border-primary/50 hover:shadow-md transition-all group relative"
            >
              {s.total > 0 && (
                <span className="absolute top-3 right-3 flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-red-600 bg-red-50 border border-red-200 rounded-full px-2 py-0.5">
                  <AlertCircle size={10} /> Action needed
                </span>
              )}
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center font-black text-primary text-sm">
                {s.name.slice(0, 2).toUpperCase()}
              </div>
              <div>
                <p className="font-black text-foreground group-hover:text-primary transition-colors pr-16">{s.name}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{s.founder_name}</p>
                <p className="text-xs text-muted-foreground">{s.department}</p>
              </div>
              <div className="pt-1 border-t border-border flex items-center justify-between">
                <span className="text-[10px] px-2.5 py-1 rounded-full font-black uppercase tracking-widest bg-secondary/50 text-muted-foreground">
                  Stage {s.pipeline_stage}
                </span>
                <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </motion.div>
  );
}

function MentorStartupWorkspaceHub({ startupId, panel }: { startupId: string; panel: MentorStartupPanel }) {
  const navigate = useNavigate();
  const [, setSearchParams] = useSearchParams();
  const [startup, setStartup] = useState<MentorStartup | null>(null);
  const [actions, setActions] = useState<MentorStartupActionSummary['actions'] | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshSummary = useCallback(async () => {
    try {
      const { data } = await getMentorActionSummary();
      const row = data.startups.find(s => s.id === startupId);
      if (row) {
        setActions(row.actions);
        setStartup({
          id: row.id,
          name: row.name,
          founder_name: row.founder_name,
          department: row.department,
          pipeline_stage: row.pipeline_stage,
          pipeline_status: row.pipeline_status,
        });
      }
    } catch { /* keep previous */ }
  }, [startupId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const { data } = await getMentorActionSummary();
        const row = data.startups.find(s => s.id === startupId);
        if (row && !cancelled) {
          setStartup({
            id: row.id,
            name: row.name,
            founder_name: row.founder_name,
            department: row.department,
            pipeline_stage: row.pipeline_stage,
            pipeline_status: row.pipeline_status,
          });
          setActions(row.actions);
        } else {
          const { data: list } = await getMyStartups();
          const s = list.find(x => x.id === startupId);
          if (s && !cancelled) {
            setStartup(s);
            setActions({ evaluations: 0, documents: 0, grants: 0, resources: 0, award_letters: 0 });
          }
        }
      } catch {
        if (!cancelled) setStartup(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [startupId]);

  const setPanel = (p: MentorStartupPanel) => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      next.set('tab', 'startups');
      next.set('startup', startupId);
      next.set('panel', p);
      return next;
    });
  };

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="animate-spin text-primary" size={28} />
      </div>
    );
  }

  if (!startup) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => navigate(mentorStartupsListPath())}
          className="flex items-center gap-1.5 text-sm font-bold text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft size={16} /> All startups
        </button>
        <p className="text-sm text-red-600">Startup not found or you are not assigned to it.</p>
      </div>
    );
  }

  const workDone = () => { refreshSummary(); };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to={mentorStartupsListPath()}
            className="p-2 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground shrink-0"
            title="All startups"
          >
            <ArrowLeft size={18} />
          </Link>
          <div className="min-w-0">
            <h2 className="text-xl font-black text-foreground truncate">{startup.name}</h2>
            <p className="text-sm text-muted-foreground truncate">
              {startup.founder_name} · Stage {startup.pipeline_stage}
            </p>
          </div>
        </div>
      </div>

      <nav className="flex flex-wrap gap-1.5 p-1 bg-secondary/30 rounded-xl border border-border">
        {MENTOR_PANELS.map(({ id, label }) => {
          const count = actions ? actionCountForPanel(actions, id) : 0;
          const active = panel === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setPanel(id)}
              className={cn(
                'relative flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold transition',
                active
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:bg-card hover:text-foreground'
              )}
            >
              {label}
              <HubActionBadge count={count} className={active ? 'bg-primary-foreground text-primary' : undefined} />
              {count > 0 && !active && (
                <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-red-500" aria-hidden />
              )}
            </button>
          );
        })}
      </nav>

      {actions && Object.values(actions).some(n => n > 0) && (
        <p className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-2 flex items-center gap-2">
          <AlertCircle size={14} className="shrink-0" />
          This startup has pending items — check sections with a red badge.
        </p>
      )}

      <div key={`${startupId}-${panel}`}>
        {panel === 'overview' && <StartupOverview startup={startup} />}
        {panel === 'evaluations' && <EvaluationsTab startupId={startupId} onWorkDone={workDone} />}
        {panel === 'documents' && (
          <IncubationDocsTab startupId={startupId} variant="documents" onWorkDone={workDone} />
        )}
        {panel === 'award-letters' && (
          <div className="space-y-8">
            <IncubationDocsTab startupId={startupId} variant="award-letters" onWorkDone={workDone} />
            <AwardLettersTab startupId={startupId} onWorkDone={workDone} />
          </div>
        )}
        {panel === 'grants' && <GrantEvidenceTab startupId={startupId} onWorkDone={workDone} />}
        {panel === 'resources' && <ResourceRequestsTab startupId={startupId} onWorkDone={workDone} />}
      </div>
    </div>
  );
}

function MentorHub() {
  const [searchParams] = useSearchParams();
  const startupId = searchParams.get('startup');
  const panel = (searchParams.get('panel') || 'overview') as MentorStartupPanel;
  if (startupId) return <MentorStartupWorkspaceHub startupId={startupId} panel={panel} />;
  return <MentorStartupsListHub />;
}

// ─── Root ─────────────────────────────────────────────────────────────────────

export function MentorDashboard() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'overview';

  const [mentorData, setMentorData] = useState<MentorStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  // Clear the review overlay whenever the active tab changes so sidebar navigation works
  useEffect(() => { setReviewingId(null); }, [activeTab]);

  const fetchStats = useCallback(async () => {
    try {
      setLoading(true);
      const data = await applicationService.getMentorDashboardStats();
      setMentorData(data);
      setError(null);
    } catch {
      setError('Could not load dashboard data. Please check your connection.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchStats(); }, [fetchStats]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px]">
        <Loader2 className="w-10 h-10 animate-spin text-primary mb-4" />
        <p className="text-muted-foreground animate-pulse">Loading dashboard data...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-xl p-8 text-center max-w-lg mx-auto mt-10">
        <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
        <h3 className="text-lg font-bold text-red-800 mb-2">Error Loading Dashboard</h3>
        <p className="text-red-600 mb-6">{error}</p>
        <button onClick={fetchStats} className="px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition">
          Try Again
        </button>
      </div>
    );
  }

  // When a review is open, render the full-page review instead of the normal tab content
  if (reviewingId) {
    return (
      <div className="space-y-6 animate-in fade-in duration-300">
        <AnimatePresence mode="wait">
          <ReviewPage
            key={reviewingId}
            appId={reviewingId}
            onClose={() => setReviewingId(null)}
            onSuccess={() => {
              setReviewingId(null);
              fetchStats();
            }}
          />
        </AnimatePresence>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {activeTab === 'overview' && mentorData && <OverviewView data={mentorData} user={user} onReview={setReviewingId} />}
      {activeTab === 'assessments' && <AssessmentsView onReview={setReviewingId} />}
      {activeTab === 'events' && <MentorEventsTab />}
      {activeTab === 'opportunities' && <MentorOpportunitiesTab />}
      {activeTab === 'resource-listings' && <MentorResourceListingsTab />}
      {activeTab === 'startups' && <MentorHub />}
      {activeTab === 'calendar' && <CalendarTab />}
      {['evaluations', 'documents', 'award-letters', 'grants', 'resources'].includes(activeTab) && (
        <Navigate to="/dashboard/mentor?tab=startups" replace />
      )}
      {!['overview', 'assessments', 'evaluations', 'events', 'opportunities', 'resources', 'resource-listings', 'startups', 'calendar', 'documents', 'award-letters', 'grants'].includes(activeTab) && mentorData && (
        <OverviewView data={mentorData} user={user} onReview={setReviewingId} />
      )}
    </div>
  );
}
