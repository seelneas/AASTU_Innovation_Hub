import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles, Loader2, AlertCircle, RefreshCw, ChevronDown, ChevronUp,
  ExternalLink, CheckCircle2, Lightbulb, PanelRightClose, PanelRightOpen, Search,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { aiService, type InnovationAuditResult, type AuditTier } from '@/services/aiService';

const PANEL_WIDTH = 'min(100vw, 32rem)';

const TIER_STYLES: Record<AuditTier, { badge: string; dot: string; tab: string }> = {
  Strong: {
    badge: 'bg-green-100 text-green-800 border-green-200',
    dot: 'bg-green-500',
    tab: 'border-green-400',
  },
  Promising: {
    badge: 'bg-blue-100 text-blue-800 border-blue-200',
    dot: 'bg-blue-500',
    tab: 'border-blue-400',
  },
  'Needs Revision': {
    badge: 'bg-orange-100 text-orange-800 border-orange-200',
    dot: 'bg-orange-500',
    tab: 'border-orange-400',
  },
  Weak: {
    badge: 'bg-red-100 text-red-800 border-red-200',
    dot: 'bg-red-500',
    tab: 'border-red-400',
  },
};

const SECTION_LABELS: Record<keyof InnovationAuditResult['section_scores'], string> = {
  innovation_summary: 'Innovation Summary',
  objectives: 'Project Objectives',
  application_methodology: 'Application & Methodology',
  timeline_resources: 'Timeline & Resources',
};

const RELEVANCE_COLORS: Record<string, string> = {
  high: 'bg-red-100 text-red-700',
  medium: 'bg-amber-100 text-amber-700',
  low: 'bg-slate-100 text-slate-600',
};

interface Props {
  applicationId: string;
  onUseSuggestedNotes: (notes: string) => void;
}

function ScoreDots({ score, size = 'md' }: { score: number; size?: 'md' | 'lg' }) {
  const n = Math.round(Math.max(1, Math.min(5, score)));
  const dot = size === 'lg' ? 'w-2.5 h-2.5' : 'w-2 h-2';
  return (
    <div className="flex gap-1" title={`${n}/5`}>
      {[1, 2, 3, 4, 5].map(i => (
        <span
          key={i}
          className={cn('rounded-full', dot, i <= n ? 'bg-primary' : 'bg-border')}
        />
      ))}
    </div>
  );
}

function formatAssessedAt(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  } catch {
    return iso;
  }
}

export function MentorAIReviewSidebar({ applicationId, onUseSuggestedNotes }: Props) {
  const [open, setOpen] = useState(false);
  const [audit, setAudit] = useState<InnovationAuditResult | null>(null);
  const [assessedAt, setAssessedAt] = useState<string | null>(null);
  const [loadingSaved, setLoadingSaved] = useState(true);
  const [loading, setLoading] = useState(false);
  const [phase, setPhase] = useState<'idle' | 'search' | 'analyze'>('idle');
  const [error, setError] = useState('');
  const [similarOpen, setSimilarOpen] = useState(true);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const loadSavedAudit = useCallback(async () => {
    setLoadingSaved(true);
    setError('');
    try {
      const saved = await aiService.getSavedAudit(applicationId);
      if (saved.audit) {
        setAudit(saved.audit);
        setAssessedAt(saved.assessed_at);
      } else {
        setAudit(null);
        setAssessedAt(null);
      }
    } catch {
      setAudit(null);
      setAssessedAt(null);
    } finally {
      setLoadingSaved(false);
    }
  }, [applicationId]);

  useEffect(() => {
    loadSavedAudit();
  }, [loadSavedAudit]);

  const runAudit = useCallback(async () => {
    setLoading(true);
    setError('');
    setPhase('search');
    const searchTimer = setTimeout(() => setPhase('analyze'), 4000);
    try {
      const result = await aiService.runAudit(applicationId);
      setAudit(result);
      setAssessedAt(result.assessed_at || new Date().toISOString());
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message || 'AI review failed. Check that the AI service is running and try again.';
      setError(msg);
    } finally {
      clearTimeout(searchTimer);
      setLoading(false);
      setPhase('idle');
    }
  }, [applicationId]);

  const handleRefresh = () => {
    if (loading) return;
    if (audit) {
      const ok = window.confirm(
        'Run a new AI assessment? This will search the web again and replace your saved review. It may take about a minute.'
      );
      if (!ok) return;
    }
    runAudit();
  };

  const showPrompt = !loading && !loadingSaved && !audit && !error;
  const tierStyle = audit ? TIER_STYLES[audit.tier] : null;

  const handleUseNotes = () => {
    if (audit?.suggested_reviewer_notes) {
      onUseSuggestedNotes(audit.suggested_reviewer_notes);
      setOpen(false);
    }
  };

  const overlay = (
    <>
      {/* Backdrop when panel is open */}
      <AnimatePresence>
        {open && (
          <motion.button
            type="button"
            aria-label="Close AI review panel"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[200] bg-black/40 backdrop-blur-[2px] cursor-default"
            onClick={() => setOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Collapsed tab — fixed on right edge */}
      <AnimatePresence>
        {!open && (
          <motion.button
            type="button"
            initial={{ x: 80, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 80, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 400, damping: 30 }}
            onClick={() => setOpen(true)}
            className={cn(
              'fixed right-0 top-1/2 -translate-y-1/2 z-[201]',
              'flex flex-col items-center gap-2 py-5 px-2.5 rounded-l-2xl',
              'bg-card border border-r-0 border-border shadow-xl',
              'hover:bg-primary/10 hover:border-primary/40 dark:hover:bg-primary/15 transition-colors group',
              tierStyle?.tab
            )}
          >
            <div className="p-2 rounded-xl bg-primary text-primary-foreground shadow-lg shadow-primary/25 group-hover:scale-105 transition-transform">
              {loading || loadingSaved ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Sparkles className="w-5 h-5" />
              )}
            </div>
            <span
              className="text-[10px] font-black uppercase tracking-widest text-foreground [writing-mode:vertical-rl] rotate-180"
              style={{ writingMode: 'vertical-rl' }}
            >
              AI Review
            </span>
            {audit && tierStyle && (
              <span
                className={cn(
                  'text-[9px] font-black px-1.5 py-2 rounded-lg border [writing-mode:vertical-rl]',
                  tierStyle.badge
                )}
                style={{ writingMode: 'vertical-rl' }}
              >
                {audit.tier}
              </span>
            )}
            <PanelRightOpen className="w-4 h-4 text-muted-foreground" />
          </motion.button>
        )}
      </AnimatePresence>

      {/* Slide-over panel */}
      <motion.aside
        role="dialog"
        aria-label="AI review assistant"
        aria-modal={open}
        initial={false}
        animate={{ x: open ? 0 : '100%' }}
        transition={{ type: 'spring', stiffness: 380, damping: 36 }}
        style={{
          width: PANEL_WIDTH,
          top: 0,
          right: 0,
          bottom: 0,
          height: '100%',
          maxHeight: '100vh',
        }}
        className={cn(
          'fixed z-[201] flex flex-col m-0 p-0',
          'bg-card border-l border-border shadow-2xl',
          'overscroll-contain',
          open ? 'pointer-events-auto' : 'pointer-events-none'
        )}
      >
        {/* Header */}
        <div className="flex-shrink-0 px-6 py-5 border-b border-border bg-gradient-to-br from-primary/15 via-primary/5 to-transparent">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-primary text-primary-foreground">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-black text-foreground tracking-tight">
                    AI Review Assistant
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {assessedAt
                      ? `Last assessed ${formatAssessedAt(assessedAt)}`
                      : 'Web search + proposal analysis'}
                  </p>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1 flex-shrink-0">
              {audit && (
                <button
                  type="button"
                  onClick={handleRefresh}
                  disabled={loading}
                  className="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-secondary transition disabled:opacity-40"
                  title="Re-run AI assessment"
                >
                  <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin')} />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-secondary transition"
                title="Collapse panel"
              >
                <PanelRightClose className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-6 py-5 space-y-6">
          {loadingSaved && !audit && !loading && (
            <div className="flex flex-col items-center py-12 gap-3 text-center">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
              <p className="text-xs text-muted-foreground">Loading saved assessment…</p>
            </div>
          )}

          {loading && (
            <div className="flex flex-col items-center py-16 gap-4 text-center">
              <Loader2 className="w-12 h-12 animate-spin text-primary" />
              <div>
                <p className="text-sm font-semibold text-foreground">
                  {phase === 'search' ? 'Searching for similar projects online…' : 'Analyzing proposal…'}
                </p>
                <p className="text-xs text-muted-foreground mt-1">This may take up to a minute</p>
              </div>
            </div>
          )}

          {error && !loading && (
            <div className="space-y-4">
              <div className="flex items-start gap-3 text-red-600 bg-red-50 border border-red-200 rounded-2xl px-4 py-3">
                <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                <p className="text-sm leading-relaxed">{error}</p>
              </div>
              <button
                type="button"
                onClick={() => runAudit()}
                className="w-full py-3 text-sm font-bold text-primary border-2 border-primary/30 rounded-xl hover:bg-primary/10 transition"
              >
                Try Again
              </button>
            </div>
          )}

          {showPrompt && (
            <div className="flex flex-col items-center text-center py-10 px-2 gap-5">
              <div className="w-16 h-16 rounded-2xl bg-primary/15 flex items-center justify-center">
                <Search className="w-8 h-8 text-primary" />
              </div>
              <div className="space-y-2">
                <h3 className="text-base font-black text-foreground">Run innovation research?</h3>
                <p className="text-sm text-muted-foreground leading-relaxed max-w-xs">
                  This searches the web for similar projects, then analyzes the proposal for originality,
                  section scores, and suggested feedback. Takes about one minute.
                </p>
              </div>
              <button
                type="button"
                onClick={() => runAudit()}
                className="w-full py-4 bg-primary text-primary-foreground rounded-2xl text-sm font-bold hover:bg-primary/90 transition shadow-lg shadow-primary/25 flex items-center justify-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                Start AI Research & Assessment
              </button>
            </div>
          )}

          {audit && !loading && tierStyle && (
            <>
              {/* Tier + decision row */}
              <div className="flex flex-wrap items-center gap-3">
                <span
                  className={cn(
                    'inline-flex items-center gap-2.5 px-4 py-2 rounded-2xl text-sm font-black border-2',
                    tierStyle.badge
                  )}
                >
                  <span className={cn('w-3 h-3 rounded-full', tierStyle.dot)} />
                  {audit.tier}
                </span>
                <span className="text-sm text-muted-foreground">
                  Suggested: <span className="font-bold text-foreground">{audit.suggested_decision}</span>
                  <span className="text-muted-foreground/80"> · {audit.overall_score.toFixed(1)}/10 overall</span>
                </span>
              </div>

              {audit.novelty_summary && (
                <div className="rounded-2xl border border-primary/25 bg-primary/10 px-4 py-3.5">
                  <p className="text-[10px] font-black uppercase tracking-widest text-primary mb-1.5">
                    Novelty check
                  </p>
                  <p className="text-sm text-foreground leading-relaxed">{audit.novelty_summary}</p>
                </div>
              )}

              {/* Global scores */}
              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: 'Originality', value: audit.scores.originality },
                  { label: 'Market demand', value: audit.scores.business_demand },
                  { label: 'Feasibility', value: audit.scores.technical_feasibility },
                ].map(({ label, value }) => (
                  <div
                    key={label}
                    className="rounded-2xl border border-border bg-secondary/30 py-3 px-2 text-center"
                  >
                    <p className="text-[10px] uppercase tracking-wide text-muted-foreground font-bold">{label}</p>
                    <p className="text-xl font-black text-foreground mt-1">{value.toFixed(1)}</p>
                    <p className="text-[10px] text-muted-foreground">/10</p>
                  </div>
                ))}
              </div>

              {/* Section scores — 2-col on wider panel */}
              <div>
                <h3 className="text-xs font-black uppercase tracking-widest text-muted-foreground mb-3">
                  Section scores (1–5)
                </h3>
                <div className="grid gap-3 sm:grid-cols-1">
                  {(Object.keys(SECTION_LABELS) as (keyof typeof SECTION_LABELS)[]).map(key => {
                    const sec = audit.section_scores[key];
                    return (
                      <div
                        key={key}
                        className="rounded-2xl border border-border bg-background px-4 py-3.5 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-sm font-bold text-foreground">{SECTION_LABELS[key]}</span>
                          <div className="flex items-center gap-2">
                            <span className="text-lg font-black text-primary">{sec.score}</span>
                            <ScoreDots score={sec.score} size="lg" />
                          </div>
                        </div>
                        <p className="text-sm text-muted-foreground leading-relaxed">{sec.rationale}</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Strengths & concerns side by side when space allows */}
              <div className="grid gap-4 sm:grid-cols-2">
                {audit.strengths.length > 0 && (
                  <div className="rounded-2xl border border-green-200 bg-green-50/40 p-4">
                    <h3 className="text-xs font-black uppercase tracking-widest text-green-800 mb-3 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" /> Top strengths
                    </h3>
                    <ul className="space-y-2.5">
                      {audit.strengths.map((s, i) => (
                        <li key={i} className="text-sm text-foreground flex gap-2 leading-relaxed">
                          <span className="text-green-600 font-black shrink-0">{i + 1}.</span>
                          <span>{s}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {audit.concerns.length > 0 && (
                  <div className="rounded-2xl border border-orange-200 bg-orange-50/40 p-4">
                    <h3 className="text-xs font-black uppercase tracking-widest text-orange-800 mb-3 flex items-center gap-1.5">
                      <AlertCircle className="w-4 h-4" /> Top concerns
                    </h3>
                    <ul className="space-y-2.5">
                      {audit.concerns.map((c, i) => (
                        <li key={i} className="text-sm text-foreground flex gap-2 leading-relaxed">
                          <span className="text-orange-600 font-black shrink-0">{i + 1}.</span>
                          <span>{c}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {audit.missing_elements.length > 0 && (
                <div>
                  <h3 className="text-xs font-black uppercase tracking-widest text-muted-foreground mb-2">
                    Missing elements
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {audit.missing_elements.map((flag, i) => (
                      <span
                        key={i}
                        className="text-xs px-3 py-1.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200 font-medium"
                      >
                        {flag}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {audit.suggested_reviewer_notes && (
                <div className="rounded-2xl border-2 border-primary/25 bg-primary/10 p-4 space-y-3">
                  <h3 className="text-xs font-black uppercase tracking-widest text-primary flex items-center gap-1.5">
                    <Lightbulb className="w-4 h-4" /> Suggested feedback
                  </h3>
                  <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap max-h-56 overflow-y-auto">
                    {audit.suggested_reviewer_notes}
                  </p>
                  <button
                    type="button"
                    onClick={handleUseNotes}
                    className="w-full py-3.5 bg-primary text-primary-foreground rounded-xl text-sm font-bold hover:bg-primary/90 transition shadow-lg shadow-primary/20"
                  >
                    Use as Feedback / Notes
                  </button>
                </div>
              )}

              {audit.similar_projects.length > 0 && (
                <div className="rounded-2xl border border-border overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setSimilarOpen(v => !v)}
                    className="w-full flex items-center justify-between px-4 py-3.5 text-sm font-bold text-foreground hover:bg-secondary/30 transition"
                  >
                    Similar work online ({audit.similar_projects.length})
                    {similarOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>
                  {similarOpen && (
                    <ul className="px-4 pb-4 space-y-3 border-t border-border">
                      {audit.similar_projects.map((sp, i) => (
                        <li key={i} className="text-sm">
                          <div className="flex items-start gap-2">
                            <span
                              className={cn(
                                'text-[10px] px-2 py-0.5 rounded-md font-black uppercase shrink-0',
                                RELEVANCE_COLORS[sp.relevance] || RELEVANCE_COLORS.low
                              )}
                            >
                              {sp.relevance}
                            </span>
                            <div className="min-w-0 flex-1">
                              <a
                                href={sp.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-semibold text-primary hover:underline inline-flex items-center gap-1"
                              >
                                {sp.title}
                                <ExternalLink className="w-3.5 h-3.5 flex-shrink-0" />
                              </a>
                              {sp.snippet && (
                                <p className="text-muted-foreground mt-1 text-xs leading-relaxed">{sp.snippet}</p>
                              )}
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => setDetailsOpen(v => !v)}
                className="w-full py-2 text-xs font-bold text-muted-foreground hover:text-foreground transition flex items-center justify-center gap-1"
              >
                {detailsOpen ? 'Hide' : 'Show'} detailed analysis
                {detailsOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
              {detailsOpen && (
                <div className="space-y-3 text-sm text-muted-foreground rounded-2xl border border-border p-4 bg-secondary/20">
                  {audit.originality_analysis && (
                    <p><span className="font-bold text-foreground">Originality: </span>{audit.originality_analysis}</p>
                  )}
                  {audit.market_analysis && (
                    <p><span className="font-bold text-foreground">Market: </span>{audit.market_analysis}</p>
                  )}
                  {audit.feasibility_analysis && (
                    <p><span className="font-bold text-foreground">Feasibility: </span>{audit.feasibility_analysis}</p>
                  )}
                  {audit.decision_rationale && (
                    <p className="italic border-t border-border pt-3 text-foreground/80">{audit.decision_rationale}</p>
                  )}
                </div>
              )}
            </>
          )}

        </div>

        <div className="flex-shrink-0 px-6 py-4 border-t border-border bg-secondary/30">
          <p className="text-[11px] text-muted-foreground text-center leading-relaxed">
            AI can make mistakes. Verify all findings before you approve, reject, or request revision.
          </p>
        </div>
      </motion.aside>
    </>
  );

  return createPortal(overlay, document.body);
}
