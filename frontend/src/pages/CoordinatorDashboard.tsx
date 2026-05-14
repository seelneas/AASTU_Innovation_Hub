import { useState, useEffect, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Trophy, UserCheck,
  Search, Plus, CheckCircle2, Eye,
  ChevronRight, AlertCircle, Loader2, RefreshCw,
  ArrowUpCircle, GraduationCap, DollarSign, Activity,
  X, Check, BookOpen, Calendar, Star, Medal,
  Link2, Copy, Clock, Mail
} from 'lucide-react';
import { UserManagement } from '@/components/UserManagement';
import { RubricBuilder } from '@/components/RubricBuilder';
import { cn } from '@/lib/utils';
import {
  coordinatorService,
  type PipelineItem,
  type Competition,
  type ProposalStartup,
  type AdvisorWithStartups,
  type ProfitReport,
  type CoordinatorStats,
} from '@/services/coordinatorService';
import type { ApplicationWindow, MentorAssignment, MentorOption } from '@/types';
import {
  getApplicationWindow, createApplicationWindow, closeApplicationWindow,
  getMentorAssignments, reassignMentor,
} from '@/services/windowService';
import {
  listRubrics, updateRubric, listPeriods, getPeriodCompliance,
  type EvaluationRubric, type EvaluationPeriod, type ComplianceRow,
} from '@/services/evaluationService';
import { EvaluationPeriodForm } from '@/components/EvaluationPeriodForm';
import { ComplianceTable } from '@/components/ComplianceTable';
import { listEvents, createEvent, type EventItem, type CreateEventPayload } from '@/services/eventService';
import { generateInvite, listInvites } from '@/services/advisorService';
import { getAllAwardLetters, fetchPdfBlobUrl } from '@/services/incubationDocService';
import { getAllGrants, forwardGrant } from '@/services/grantService';
import type { AdvisorInvite, AwardLetter, GrantRequest } from '@/types';

// ── Constants ────────────────────────────────────────────────────────────────

const STAGE_LABELS: Record<number, string> = {
  0: 'Idea Submission',
  1: 'Innovation Assessment',
  2: 'Prototype / MVP',
  3: 'Competition',
  4: 'Incubation',
  5: 'Proposal & Budget',
  6: 'Business Stage',
  7: 'Graduated',
};

const STAGE_COLORS: Record<number, string> = {
  0: 'bg-gray-100 text-gray-700',
  1: 'bg-blue-100 text-blue-700',
  2: 'bg-purple-100 text-purple-700',
  3: 'bg-amber-100 text-amber-700',
  4: 'bg-orange-100 text-orange-700',
  5: 'bg-teal-100 text-teal-700',
  6: 'bg-green-100 text-green-700',
  7: 'bg-emerald-100 text-emerald-700',
};

const STATUS_LABELS: Record<string, string> = {
  submitted: 'Submitted',
  under_review: 'Under Review',
  approved: 'Approved',
  prototyping: 'Prototyping',
  competition_ready: 'Competition Ready',
  competition_winner: 'Competition Winner',
  proposal_review: 'Proposal Review',
  incubating: 'Incubating',
  business: 'Business Stage',
  graduated: 'Graduated',
};

const BUDGET_STATUS_LABELS: Record<string, { label: string; cls: string }> = {
  pending: { label: 'Pending Review', cls: 'bg-amber-100 text-amber-700' },
  forwarded_uil: { label: 'Forwarded to UIL', cls: 'bg-blue-100 text-blue-700' },
  forwarded_vp: { label: 'Forwarded to VP', cls: 'bg-purple-100 text-purple-700' },
  approved: { label: 'Approved', cls: 'bg-green-100 text-green-700' },
  rejected: { label: 'Rejected', cls: 'bg-red-100 text-red-700' },
};

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmt(n: number | string | null | undefined): string {
  if (n == null) return '0';
  return parseFloat(String(n)).toLocaleString('en-ET', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const days = Math.floor(diff / 86400000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 30) return `${days}d ago`;
  if (days < 365) return `${Math.floor(days / 30)}mo ago`;
  return `${Math.floor(days / 365)}y ago`;
}

// ── Dashboard Overview ────────────────────────────────────────────────────────

const STAGE_BREAKDOWN = [
  { key: 'stage_prototyping', label: 'Prototype / MVP', stage: 2, color: 'bg-purple-500' },
  { key: 'stage_competition', label: 'Competition', stage: 3, color: 'bg-amber-500' },
  { key: 'stage_incubating', label: 'Incubation', stage: 4, color: 'bg-teal-500' },
  { key: 'stage_proposal', label: 'Proposal & Budget', stage: 5, color: 'bg-orange-500' },
  { key: 'stage_business', label: 'Business Stage', stage: 6, color: 'bg-green-500' },
  { key: 'stage_graduated', label: 'Graduated', stage: 7, color: 'bg-emerald-600' },
] as const;

function DashboardOverview({ stats, recentActivity }: { stats: CoordinatorStats | null; recentActivity: PipelineItem[] }) {
  const total = stats ? Math.max(parseInt(String(stats.total_startups)) || 1, 1) : 1;

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">

      {/* KPI row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {([
          { label: 'Total Startups', value: stats ? fmt(stats.total_startups) : '—', icon: Activity, sub: `${fmt(stats?.stage_incubating)} incubating`, color: 'text-primary', bg: 'bg-primary/10' },
          { label: 'Pending Budgets', value: stats ? String(stats.pending_budgets) : '—', icon: AlertCircle, sub: 'awaiting your review', color: 'text-amber-600', bg: 'bg-amber-50' },
          { label: 'Active Competitions', value: stats ? String(stats.active_competitions) : '—', icon: Trophy, sub: 'upcoming or in progress', color: 'text-blue-600', bg: 'bg-blue-50' },
          { label: 'Total Profit Share', value: stats ? `${fmt(stats.total_profit_share)} ETB` : '—', icon: DollarSign, sub: '10% of reported profit', color: 'text-emerald-600', bg: 'bg-emerald-50' },
        ] as const).map(c => (
          <div key={c.label} className="bg-card rounded-xl border border-border p-4 flex items-start gap-3">
            <div className={cn('p-2 rounded-lg shrink-0', c.bg)}>
              <c.icon className={cn('w-4 h-4', c.color)} />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground truncate">{c.label}</p>
              <p className="text-lg font-bold text-foreground leading-tight">{c.value}</p>
              <p className="text-[10px] text-muted-foreground">{c.sub}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Stage distribution + recent activity */}
      <div className="bg-card rounded-xl border border-border p-5">
        <div className="grid lg:grid-cols-2 gap-6">

          {/* Stage breakdown */}
          <div className="space-y-3">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Pipeline Distribution</p>
            {STAGE_BREAKDOWN.map(s => {
              const count = stats ? parseInt(String(stats[s.key as keyof CoordinatorStats] ?? '0')) : 0;
              const pct = Math.round((count / total) * 100);
              return (
                <div key={s.key} className="flex items-center gap-3">
                  <span className="text-xs text-muted-foreground w-28 shrink-0">Stage {s.stage} – {s.label}</span>
                  <div className="flex-1 h-2 bg-secondary rounded-full overflow-hidden">
                    <div className={cn('h-full rounded-full transition-all duration-500', s.color)} style={{ width: `${pct}%` }} />
                  </div>
                  <span className="text-xs font-semibold text-foreground w-4 text-right shrink-0">{count}</span>
                </div>
              );
            })}
          </div>

          {/* Recent activity */}
          <div className="space-y-3">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Recent Activity</p>
            {recentActivity.length === 0
              ? <p className="text-sm text-muted-foreground py-4">No recent activity.</p>
              : recentActivity.map(item => (
                <div key={item.id} className="flex items-center gap-3">
                  <div className={cn('w-2 h-2 rounded-full shrink-0', STAGE_COLORS[item.pipeline_stage]?.split(' ')[0] ?? 'bg-gray-400')} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{item.name}</p>
                    <p className="text-xs text-muted-foreground">{item.founder_name} · {STATUS_LABELS[item.pipeline_status] ?? item.pipeline_status}</p>
                  </div>
                  <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium shrink-0', STAGE_COLORS[item.pipeline_stage])}>S{item.pipeline_stage}</span>
                </div>
              ))
            }
          </div>
        </div>
      </div>

    </motion.div>
  );
}

// ── Sub-components ────────────────────────────────────────────────────────────

function LoadingSpinner() {
  return (
    <div className="flex items-center justify-center py-16">
      <Loader2 className="w-6 h-6 animate-spin text-primary" />
    </div>
  );
}

function ErrorBanner({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex items-center justify-between gap-4 p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
      <span className="flex items-center gap-2"><AlertCircle className="w-4 h-4 shrink-0" />{message}</span>
      <button onClick={onRetry} className="flex items-center gap-1 text-xs underline shrink-0">
        <RefreshCw className="w-3 h-3" /> Retry
      </button>
    </div>
  );
}

// ── Pipeline Tab ──────────────────────────────────────────────────────────────

function PipelineTab() {
  const [items, setItems] = useState<PipelineItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('all');
  const [advancing, setAdvancing] = useState<string | null>(null);
  const [viewItem, setViewItem] = useState<PipelineItem | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await coordinatorService.getPipeline({
        stage: stageFilter !== 'all' ? stageFilter : undefined,
        search: search || undefined,
      });
      setItems(data);
    } catch {
      setError('Failed to load pipeline data.');
    } finally {
      setLoading(false);
    }
  }, [stageFilter, search]);

  useEffect(() => { load(); }, [load]);

  const handlePromote = async (item: PipelineItem) => {
    setAdvancing(item.id);
    try {
      await coordinatorService.createStartup(item.id);
      await load();
    } catch {
      // silently fail — user can retry
    } finally {
      setAdvancing(null);
    }
  };

  const handleAdvance = async (item: PipelineItem) => {
    if (item.record_type === 'application') return;
    setAdvancing(item.id);
    try {
      if (item.pipeline_stage === 6) {
        await coordinatorService.graduateStartup(item.id);
      } else {
        await coordinatorService.advanceStage(item.id);
      }
      await load();
    } catch {
      // silently fail — user can retry
    } finally {
      setAdvancing(null);
    }
  };

  const filtered = items.filter(i => {
    const q = search.toLowerCase();
    return (
      i.name.toLowerCase().includes(q) ||
      i.founder_name.toLowerCase().includes(q)
    );
  });

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
      {/* Controls */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search by startup name or founder…"
            className="w-full pl-10 pr-4 py-2.5 border border-border rounded-lg text-sm focus:ring-2 focus:ring-primary bg-card"
          />
        </div>
        <select
          value={stageFilter}
          onChange={e => setStageFilter(e.target.value)}
          className="px-4 py-2.5 border border-border rounded-lg text-sm focus:ring-2 focus:ring-primary bg-card"
        >
          <option value="all">All Stages</option>
          {[0, 1, 2, 3, 4, 5, 6, 7].map(s => (
            <option key={s} value={String(s)}>Stage {s} – {STAGE_LABELS[s]}</option>
          ))}
        </select>
      </div>

      {error && <ErrorBanner message={error} onRetry={load} />}
      {loading ? <LoadingSpinner /> : (
        <div className="bg-card rounded-xl border border-border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-secondary border-b border-border">
                <tr>
                  {['Startup / Project', 'Founder', 'Department', 'Stage', 'Status', 'Last Updated', 'Actions'].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-10 text-sm text-muted-foreground">No startups found.</td>
                  </tr>
                ) : filtered.map(item => (
                  <tr key={item.id} className="hover:bg-secondary/50 transition-colors">
                    <td className="px-4 py-3">
                      <p className="text-sm font-medium text-foreground">{item.name}</p>
                      {item.is_competition_winner && (
                        <span className="text-[10px] text-amber-600 font-medium flex items-center gap-0.5 mt-0.5">
                          <Trophy className="w-3 h-3" /> Winner
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-sm text-muted-foreground whitespace-nowrap">{item.founder_name}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{item.department || '—'}</td>
                    <td className="px-4 py-3">
                      <span className={cn('text-xs px-2 py-1 rounded-full font-medium whitespace-nowrap', STAGE_COLORS[item.pipeline_stage])}>
                        Stage {item.pipeline_stage}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs px-2 py-1 bg-muted rounded-full text-muted-foreground whitespace-nowrap">
                        {STATUS_LABELS[item.pipeline_status] ?? item.pipeline_status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">{timeAgo(item.updated_at)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => setViewItem(item)}
                          className="p-1.5 hover:bg-primary/10 rounded-lg text-primary transition-colors"
                          title="View details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {item.record_type === 'application' && item.pipeline_stage === 1 && (
                          <button
                            onClick={() => handlePromote(item)}
                            disabled={advancing === item.id}
                            className="p-1.5 hover:bg-blue-50 rounded-lg text-blue-600 transition-colors disabled:opacity-50"
                            title="Promote to prototyping stage"
                          >
                            {advancing === item.id
                              ? <Loader2 className="w-4 h-4 animate-spin" />
                              : <ArrowUpCircle className="w-4 h-4" />}
                          </button>
                        )}
                        {item.record_type === 'startup' && item.pipeline_stage < 7 && (
                          <button
                            onClick={() => handleAdvance(item)}
                            disabled={advancing === item.id}
                            className="p-1.5 hover:bg-emerald-50 rounded-lg text-emerald-600 transition-colors disabled:opacity-50"
                            title={item.pipeline_stage === 6 ? 'Graduate startup' : 'Advance to next stage'}
                          >
                            {advancing === item.id
                              ? <Loader2 className="w-4 h-4 animate-spin" />
                              : item.pipeline_stage === 6
                                ? <GraduationCap className="w-4 h-4" />
                                : <ArrowUpCircle className="w-4 h-4" />}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      <AnimatePresence>
        {viewItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
            onClick={() => setViewItem(null)}
          >
            <motion.div
              initial={{ scale: 0.95 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.95 }}
              onClick={e => e.stopPropagation()}
              className="bg-card rounded-2xl border border-border shadow-2xl w-full max-w-md p-6 space-y-4"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-semibold text-foreground text-lg">{viewItem.name}</h3>
                  <p className="text-sm text-muted-foreground">{viewItem.founder_name}</p>
                </div>
                <button onClick={() => setViewItem(null)} className="p-1 hover:bg-secondary rounded-lg">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div><p className="text-xs text-muted-foreground">Stage</p><p className="font-medium">Stage {viewItem.pipeline_stage} – {STAGE_LABELS[viewItem.pipeline_stage]}</p></div>
                <div><p className="text-xs text-muted-foreground">Status</p><p className="font-medium">{STATUS_LABELS[viewItem.pipeline_status]}</p></div>
                <div><p className="text-xs text-muted-foreground">Department</p><p className="font-medium">{viewItem.department || '—'}</p></div>
                <div><p className="text-xs text-muted-foreground">Email</p><p className="font-medium text-xs break-all">{viewItem.email || '—'}</p></div>
                {viewItem.budget_requested != null && (
                  <div><p className="text-xs text-muted-foreground">Budget Requested</p><p className="font-medium">{fmt(viewItem.budget_requested)} ETB</p></div>
                )}
                {viewItem.budget_approved != null && (
                  <div><p className="text-xs text-muted-foreground">Budget Approved</p><p className="font-medium">{fmt(viewItem.budget_approved)} ETB</p></div>
                )}
                {viewItem.profit_share_total > 0 && (
                  <div><p className="text-xs text-muted-foreground">Profit Share</p><p className="font-medium">{fmt(viewItem.profit_share_total)} ETB</p></div>
                )}
                {viewItem.advisor_name && (
                  <div><p className="text-xs text-muted-foreground">Advisor</p><p className="font-medium">{viewItem.advisor_name}</p></div>
                )}
              </div>
              {viewItem.notes && (
                <p className="text-xs text-muted-foreground bg-secondary rounded-lg p-3 italic">"{viewItem.notes}"</p>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ── Competitions Tab ──────────────────────────────────────────────────────────

function CompetitionsTab() {
  const [comps, setComps] = useState<Competition[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ name: '', description: '', date: '', max_winners: '3' });
  const [winnerModal, setWinnerModal] = useState<Competition | null>(null);
  const [selectedWinners, setSelectedWinners] = useState<string[]>([]);
  const [submittingWinners, setSubmittingWinners] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setComps(await coordinatorService.getCompetitions());
    } catch {
      setError('Failed to load competitions.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.date) return;
    setCreating(true);
    try {
      await coordinatorService.createCompetition({
        name: form.name,
        description: form.description || undefined,
        date: form.date,
        max_winners: parseInt(form.max_winners) || 3,
      });
      setForm({ name: '', description: '', date: '', max_winners: '3' });
      setShowCreate(false);
      await load();
    } catch {
      // user-visible via retry
    } finally {
      setCreating(false);
    }
  };

  const openWinnerModal = (comp: Competition) => {
    setWinnerModal(comp);
    setSelectedWinners([]);
  };

  const toggleWinner = (startupId: string) => {
    setSelectedWinners(prev =>
      prev.includes(startupId)
        ? prev.filter(id => id !== startupId)
        : prev.length < (winnerModal?.max_winners ?? 3)
          ? [...prev, startupId]
          : prev
    );
  };

  const handleSelectWinners = async () => {
    if (!winnerModal || selectedWinners.length === 0) return;
    setSubmittingWinners(true);
    try {
      await coordinatorService.selectWinners(winnerModal.id, selectedWinners);
      setWinnerModal(null);
      await load();
    } catch {
      // silently fail
    } finally {
      setSubmittingWinners(false);
    }
  };

  const compStatusStyle: Record<string, string> = {
    upcoming: 'bg-amber-100 text-amber-700',
    active: 'bg-blue-100 text-blue-700',
    completed: 'bg-green-100 text-green-700',
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
      <div className="flex items-center justify-end">
        <button
          onClick={() => setShowCreate(v => !v)}
          className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-amber-700 transition-colors flex items-center gap-2"
        >
          <Plus className="w-4 h-4" /> Create Competition
        </button>
      </div>

      {/* Create Form */}
      <AnimatePresence>
        {showCreate && (
          <motion.form
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            onSubmit={handleCreate}
            className="bg-card border border-primary/30 rounded-xl p-5 space-y-3 overflow-hidden"
          >
            <h4 className="font-medium text-sm text-foreground">New Competition</h4>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Name *</label>
                <input
                  required
                  value={form.name}
                  onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:ring-2 focus:ring-primary"
                  placeholder="Innovation Cup 2026"
                />
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Date *</label>
                <input
                  required
                  type="date"
                  value={form.date}
                  onChange={e => setForm(f => ({ ...f, date: e.target.value }))}
                  className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:ring-2 focus:ring-primary"
                />
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Max Winners</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={form.max_winners}
                  onChange={e => setForm(f => ({ ...f, max_winners: e.target.value }))}
                  className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:ring-2 focus:ring-primary"
                />
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Description</label>
                <input
                  value={form.description}
                  onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                  className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:ring-2 focus:ring-primary"
                  placeholder="Optional"
                />
              </div>
            </div>
            <div className="flex gap-2 justify-end">
              <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-secondary">Cancel</button>
              <button
                type="submit"
                disabled={creating}
                className="px-4 py-2 text-sm bg-primary text-white rounded-lg hover:bg-amber-700 disabled:opacity-50 flex items-center gap-2"
              >
                {creating && <Loader2 className="w-3 h-3 animate-spin" />}
                Create
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {error && <ErrorBanner message={error} onRetry={load} />}
      {loading ? <LoadingSpinner /> : (
        <div className="grid md:grid-cols-2 gap-4">
          {comps.length === 0 && (
            <p className="text-sm text-muted-foreground col-span-2 text-center py-8">No competitions yet. Create one to get started.</p>
          )}
          {comps.map(c => (
            <div key={c.id} className="bg-card rounded-xl border border-border p-5 hover:shadow-md hover:border-primary/30 transition-all duration-200">
              <div className="flex items-start justify-between mb-3 gap-2">
                <h4 className="font-semibold text-foreground text-sm leading-tight">{c.name}</h4>
                <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium shrink-0', compStatusStyle[c.status])}>
                  {c.status}
                </span>
              </div>
              {c.description && <p className="text-xs text-muted-foreground mb-3">{c.description}</p>}
              <div className="grid grid-cols-3 gap-2 text-center mb-4">
                <div className="bg-secondary rounded-lg py-2">
                  <p className="text-base font-bold text-foreground">{c.participant_count}</p>
                  <p className="text-[10px] text-muted-foreground uppercase">Participants</p>
                </div>
                <div className="bg-secondary rounded-lg py-2">
                  <p className="text-base font-bold text-foreground">{c.max_winners}</p>
                  <p className="text-[10px] text-muted-foreground uppercase">Max Winners</p>
                </div>
                <div className="bg-secondary rounded-lg py-2">
                  <p className="text-base font-bold text-foreground text-xs">{new Date(c.date).toLocaleDateString('en-ET', { day: '2-digit', month: 'short' })}</p>
                  <p className="text-[10px] text-muted-foreground uppercase">Date</p>
                </div>
              </div>

              {/* Winners list for completed */}
              {c.winners_selected && c.participants.filter(p => p.is_winner).length > 0 && (
                <div className="mb-3 p-2 bg-amber-50 rounded-lg">
                  <p className="text-[10px] text-amber-700 font-semibold uppercase mb-1">Winners</p>
                  {c.participants.filter(p => p.is_winner).map(w => (
                    <p key={w.startup_id} className="text-xs text-amber-800 flex items-center gap-1">
                      <Trophy className="w-3 h-3" /> {w.startup_name}
                    </p>
                  ))}
                </div>
              )}

              <div className="flex gap-2">
                {!c.winners_selected && c.participant_count > 0 && (
                  <button
                    onClick={() => openWinnerModal(c)}
                    className="flex-1 py-2 text-xs text-white bg-primary rounded-lg hover:bg-amber-700 transition-colors"
                  >
                    Select Winners
                  </button>
                )}
                {c.winners_selected && (
                  <div className="flex-1 py-2 text-xs text-green-700 bg-green-50 rounded-lg text-center flex items-center justify-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> Winners Selected
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Winner Selection Modal */}
      <AnimatePresence>
        {winnerModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
            onClick={() => setWinnerModal(null)}
          >
            <motion.div
              initial={{ scale: 0.95 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.95 }}
              onClick={e => e.stopPropagation()}
              className="bg-card rounded-2xl border border-border shadow-2xl w-full max-w-sm p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-foreground">Select Winners</h3>
                <button onClick={() => setWinnerModal(null)}><X className="w-4 h-4" /></button>
              </div>
              <p className="text-xs text-muted-foreground">Select up to <strong>{winnerModal.max_winners}</strong> winner(s) for "{winnerModal.name}".</p>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {winnerModal.participants.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-4">No participants registered.</p>
                )}
                {winnerModal.participants.map(p => (
                  <label
                    key={p.startup_id}
                    className={cn(
                      'flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors',
                      selectedWinners.includes(p.startup_id)
                        ? 'border-primary bg-primary/5'
                        : 'border-border hover:bg-secondary'
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={selectedWinners.includes(p.startup_id)}
                      onChange={() => toggleWinner(p.startup_id)}
                      className="sr-only"
                    />
                    <div className={cn('w-4 h-4 rounded border-2 flex items-center justify-center shrink-0',
                      selectedWinners.includes(p.startup_id) ? 'border-primary bg-primary' : 'border-gray-300'
                    )}>
                      {selectedWinners.includes(p.startup_id) && <Check className="w-3 h-3 text-white" />}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-foreground">{p.startup_name}</p>
                      <p className="text-xs text-muted-foreground">{p.founder_name}</p>
                    </div>
                  </label>
                ))}
              </div>
              <button
                onClick={handleSelectWinners}
                disabled={selectedWinners.length === 0 || submittingWinners}
                className="w-full py-2.5 bg-primary text-white text-sm rounded-lg hover:bg-amber-700 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {submittingWinners && <Loader2 className="w-4 h-4 animate-spin" />}
                Confirm {selectedWinners.length > 0 ? `(${selectedWinners.length})` : ''} Winner{selectedWinners.length !== 1 ? 's' : ''}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ── Proposals Tab ─────────────────────────────────────────────────────────────

function ProposalsTab() {
  const [proposals, setProposals] = useState<ProposalStartup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [forwarding, setForwarding] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setProposals(await coordinatorService.getProposals());
    } catch {
      setError('Failed to load proposals.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleForward = async (budgetId: string) => {
    setForwarding(budgetId);
    try {
      const { forwarded_to } = await coordinatorService.forwardBudgetRequest(budgetId);
      alert(`Budget forwarded to ${forwarded_to} for approval.`);
      await load();
    } catch {
      // silently fail
    } finally {
      setForwarding(null);
    }
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">


      {error && <ErrorBanner message={error} onRetry={load} />}
      {loading ? <LoadingSpinner /> : (
        <>
          {proposals.length === 0 && (
            <div className="text-center py-10 text-sm text-muted-foreground bg-card rounded-xl border border-border">
              No proposals pending review.
            </div>
          )}
          <div className="space-y-4">
            {proposals.map(p => (
              <div key={p.id} className="bg-card rounded-xl border border-border p-5 space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h4 className="font-semibold text-foreground">{p.name}</h4>
                    <p className="text-sm text-muted-foreground">{p.founder_name} · {p.department}</p>
                  </div>
                  <span className="text-xs px-2 py-1 bg-orange-100 text-orange-700 rounded-full font-medium shrink-0">Stage 5</span>
                </div>

                {p.budget_requested != null && (
                  <div className="flex items-center gap-2 text-sm">
                    <DollarSign className="w-4 h-4 text-muted-foreground" />
                    <span className="text-muted-foreground">Budget requested:</span>
                    <span className="font-semibold text-foreground">{fmt(p.budget_requested)} ETB</span>
                    <span className={cn('text-xs px-2 py-0.5 rounded-full', p.budget_requested <= 100000 ? 'bg-blue-100 text-blue-700' : 'bg-purple-100 text-purple-700')}>
                      → {p.budget_requested <= 100000 ? 'UIL' : 'VP'}
                    </span>
                  </div>
                )}

                {/* Budget Requests */}
                {p.budget_requests.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-muted-foreground uppercase">Budget Requests</p>
                    {p.budget_requests.map(br => {
                      const statusInfo = BUDGET_STATUS_LABELS[br.status];
                      return (
                        <div key={br.id} className="flex items-center justify-between gap-4 p-3 bg-secondary rounded-lg">
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-foreground">{fmt(br.amount)} ETB</p>
                            <p className="text-xs text-muted-foreground truncate">{br.category}</p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium', statusInfo.cls)}>
                              {statusInfo.label}
                            </span>
                            {br.status === 'pending' && (
                              <button
                                onClick={() => handleForward(br.id)}
                                disabled={forwarding === br.id}
                                className="px-3 py-1.5 text-xs bg-primary text-white rounded-lg hover:bg-amber-700 disabled:opacity-50 flex items-center gap-1"
                              >
                                {forwarding === br.id
                                  ? <Loader2 className="w-3 h-3 animate-spin" />
                                  : <ChevronRight className="w-3 h-3" />}
                                {br.amount <= 100000 ? 'Forward to UIL' : 'Forward to VP'}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {p.budget_requests.length === 0 && (
                  <p className="text-xs text-muted-foreground italic">No budget request submitted yet by the innovator.</p>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </motion.div>
  );
}

// ── Advisors Tab ──────────────────────────────────────────────────────────────

function AdvisorsTab() {
  const [advisors, setAdvisors] = useState<AdvisorWithStartups[]>([]);
  const [pipeline, setPipeline] = useState<PipelineItem[]>([]);
  const [invites, setInvites] = useState<AdvisorInvite[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [assigning, setAssigning] = useState<string | null>(null);

  // Invite form state
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteDays, setInviteDays] = useState(7);
  const [generating, setGenerating] = useState(false);
  const [generatedLink, setGeneratedLink] = useState('');
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [adv, pipe, inv] = await Promise.all([
        coordinatorService.getAdvisors(),
        coordinatorService.getPipeline(),
        listInvites(),
      ]);
      setAdvisors(adv);
      setPipeline(pipe);
      setInvites(inv);
    } catch {
      setError('Failed to load advisor data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const unassignedStartups = pipeline.filter(
    item => item.record_type === 'startup' && !item.advisor_id && item.pipeline_stage >= 4
  );

  const handleGenerateInvite = async () => {
    setGenerating(true);
    setGeneratedLink('');
    try {
      const invite = await generateInvite(inviteEmail || undefined, inviteDays);
      const link = `${window.location.origin}/register-advisor?token=${invite.token}`;
      setGeneratedLink(link);
      setInvites(prev => [invite, ...prev]);
      setInviteEmail('');
    } catch {
      setError('Failed to generate invite link.');
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(generatedLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleAssign = async (advisorId: string, startupId: string) => {
    if (!startupId) return;
    setAssigning(advisorId);
    try {
      await coordinatorService.assignAdvisor(startupId, advisorId);
      await load();
    } catch {
      // silently fail
    } finally {
      setAssigning(null);
    }
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">

      {/* ── Invite Generator ── */}
      <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-primary/10 rounded-xl flex items-center justify-center">
            <Link2 className="w-4 h-4 text-primary" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">Generate Advisor Invite Link</h3>
            <p className="text-xs text-muted-foreground">Share the link with the advisor — they self-register using it.</p>
          </div>
        </div>

        <div className="flex gap-3 flex-wrap">
          <div className="flex-1 min-w-[180px]">
            <label className="block text-xs font-medium text-muted-foreground mb-1">Email (optional)</label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
              <input
                type="email"
                value={inviteEmail}
                onChange={e => setInviteEmail(e.target.value)}
                placeholder="advisor@institution.edu"
                className="w-full pl-8 pr-3 py-2 border border-border rounded-lg text-sm bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
              />
            </div>
          </div>
          <div className="w-32">
            <label className="block text-xs font-medium text-muted-foreground mb-1">Expires in</label>
            <div className="relative">
              <Clock className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
              <select
                value={inviteDays}
                onChange={e => setInviteDays(Number(e.target.value))}
                className="w-full pl-8 pr-3 py-2 border border-border rounded-lg text-sm bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition appearance-none"
              >
                {[3, 7, 14, 30].map(d => <option key={d} value={d}>{d} days</option>)}
              </select>
            </div>
          </div>
          <div className="flex items-end">
            <button
              onClick={handleGenerateInvite}
              disabled={generating}
              className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-semibold hover:opacity-90 transition disabled:opacity-40"
            >
              {generating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              Generate Link
            </button>
          </div>
        </div>

        {generatedLink && (
          <div className="flex items-center gap-2 p-3 bg-primary/5 border border-primary/20 rounded-xl">
            <Link2 className="w-4 h-4 text-primary shrink-0" />
            <span className="flex-1 text-xs text-foreground font-mono truncate">{generatedLink}</span>
            <button
              onClick={handleCopy}
              className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-primary text-primary-foreground rounded-lg hover:opacity-90 transition shrink-0"
            >
              {copied ? <><CheckCircle2 className="w-3 h-3" /> Copied!</> : <><Copy className="w-3 h-3" /> Copy</>}
            </button>
          </div>
        )}

        {/* Recent invites */}
        {invites.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Recent Invites</p>
            <div className="divide-y divide-border border border-border rounded-xl overflow-hidden">
              {invites.slice(0, 5).map(inv => {
                const expired = new Date(inv.expires_at) < new Date();
                const status = inv.used_at ? 'used' : expired ? 'expired' : 'active';
                const statusStyle = {
                  used:    'bg-green-100 text-green-700',
                  expired: 'bg-red-100 text-red-700',
                  active:  'bg-amber-100 text-amber-700',
                }[status];
                return (
                  <div key={inv.id} className="flex items-center gap-3 px-4 py-2.5 bg-card hover:bg-secondary/30 transition">
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-foreground truncate">
                        {inv.email || <span className="text-muted-foreground italic">No email pre-filled</span>}
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        Expires {new Date(inv.expires_at).toLocaleDateString()}
                        {inv.used_at && ` · Used ${new Date(inv.used_at).toLocaleDateString()}`}
                      </p>
                    </div>
                    <span className={cn('text-[10px] font-semibold px-2 py-0.5 rounded-full capitalize', statusStyle)}>
                      {status}
                    </span>
                    {status === 'active' && (
                      <button
                        onClick={() => {
                          const link = `${window.location.origin}/register-advisor?token=${inv.token}`;
                          navigator.clipboard.writeText(link);
                        }}
                        className="p-1 hover:bg-border rounded transition"
                        title="Copy link"
                      >
                        <Copy className="w-3 h-3 text-muted-foreground" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* ── Registered Advisors ── */}
      {error && <ErrorBanner message={error} onRetry={load} />}
      {loading ? <LoadingSpinner /> : (
        <>
          {advisors.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-8 bg-card rounded-xl border border-border">
              No advisors registered in the system yet. Generate an invite link above to onboard one.
            </p>
          )}
          <div className="grid md:grid-cols-2 gap-4">
            {advisors.map(a => (
              <div key={a.id} className="bg-card rounded-xl border border-border p-5 hover:shadow-md hover:border-primary/30 transition-all duration-200">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center text-primary font-bold text-sm shrink-0">
                      {a.full_name.split(' ').map((n: string) => n[0]).join('').slice(0, 2)}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground truncate">{a.full_name}</p>
                      <p className="text-xs text-muted-foreground truncate">{a.department || 'No department'}</p>
                    </div>
                  </div>
                  <span className="text-xs px-2 py-1 bg-primary/10 text-primary rounded-full font-medium shrink-0">
                    {a.assigned_startups} startup{a.assigned_startups !== 1 ? 's' : ''}
                  </span>
                </div>

                <p className="text-xs text-muted-foreground mb-3 truncate">{a.email}</p>

                {a.startups.length > 0 && (
                  <div className="mb-3 space-y-1">
                    {a.startups.map(s => (
                      <div key={s.id} className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span className={cn('w-2 h-2 rounded-full shrink-0', STAGE_COLORS[s.pipeline_stage]?.split(' ')[0])} />
                        {s.name}
                        <span className="ml-auto text-[10px]">Stage {s.pipeline_stage}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="mt-3 pt-3 border-t border-border">
                  <p className="text-xs text-muted-foreground mb-2">Assign a startup (Stage 4+, unassigned):</p>
                  <div className="flex gap-2">
                    <select
                      id={`assign-${a.id}`}
                      className="flex-1 px-3 py-2 border border-border rounded-lg text-xs focus:ring-2 focus:ring-primary bg-background"
                      defaultValue=""
                    >
                      <option value="" disabled>Select startup…</option>
                      {unassignedStartups.map(s => (
                        <option key={s.id} value={s.id}>{s.name} (Stage {s.pipeline_stage})</option>
                      ))}
                    </select>
                    <button
                      disabled={assigning === a.id}
                      onClick={() => {
                        const sel = document.getElementById(`assign-${a.id}`) as HTMLSelectElement;
                        if (sel?.value) handleAssign(a.id, sel.value);
                      }}
                      className="px-3 py-2 text-xs bg-primary text-white rounded-lg hover:bg-amber-700 disabled:opacity-50 flex items-center gap-1 shrink-0"
                    >
                      {assigning === a.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <UserCheck className="w-3 h-3" />}
                      Assign
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </motion.div>
  );
}

// ── Profit Reports Tab ────────────────────────────────────────────────────────

function ProfitReportsTab() {
  const [reports, setReports] = useState<ProfitReport[]>([]);
  const [totals, setTotals] = useState<{ total_revenue: string; total_profit: string; total_university_share: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data, totals: t } = await coordinatorService.getProfitReports();
      setReports(data);
      setTotals(t);
    } catch {
      setError('Failed to load profit reports.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">

      {/* Totals row */}
      {totals && (
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: 'Total Revenue', value: totals.total_revenue },
            { label: 'Total Profit', value: totals.total_profit },
            { label: 'University Share (10%)', value: totals.total_university_share },
          ].map(t => (
            <div key={t.label} className="bg-card rounded-xl border border-border p-4 text-center">
              <p className="text-lg font-bold text-foreground">{fmt(t.value)} <span className="text-xs font-normal">ETB</span></p>
              <p className="text-xs text-muted-foreground">{t.label}</p>
            </div>
          ))}
        </div>
      )}

      {error && <ErrorBanner message={error} onRetry={load} />}
      {loading ? <LoadingSpinner /> : (
        <div className="bg-card rounded-xl border border-border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-secondary border-b border-border">
                <tr>
                  {['Startup', 'Period', 'Revenue', 'Profit', 'Uni. Share (10%)', 'Submitted', 'Verified'].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {reports.length === 0 && (
                  <tr>
                    <td colSpan={7} className="text-center py-10 text-sm text-muted-foreground">No profit reports yet.</td>
                  </tr>
                )}
                {reports.map(r => (
                  <tr key={r.id} className="hover:bg-secondary/50 transition-colors">
                    <td className="px-4 py-3">
                      <p className="text-sm font-medium text-foreground whitespace-nowrap">{r.startup_name}</p>
                      <p className="text-xs text-muted-foreground">{r.founder_name}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-sm font-medium text-foreground">{r.quarter} {r.year}</span>
                    </td>
                    <td className="px-4 py-3 text-sm text-foreground whitespace-nowrap">{fmt(r.revenue)} ETB</td>
                    <td className="px-4 py-3 text-sm text-foreground whitespace-nowrap">{fmt(r.profit)} ETB</td>
                    <td className="px-4 py-3">
                      <span className="text-sm font-semibold text-emerald-600 whitespace-nowrap">{fmt(r.university_share)} ETB</span>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">{timeAgo(r.submitted_at)}</td>
                    <td className="px-4 py-3">
                      {r.verified_at
                        ? <span className="flex items-center gap-1 text-xs text-green-600"><CheckCircle2 className="w-3 h-3" /> Verified</span>
                        : <span className="text-xs text-amber-600">Pending</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </motion.div>
  );
}

// ── Application Window Tab ────────────────────────────────────────────────────

function ApplicationWindowTab() {
  const [win, setWin] = useState<ApplicationWindow | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [openDate, setOpenDate] = useState('');
  const [closeDate, setCloseDate] = useState('');
  const [maxProjects, setMaxProjects] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getApplicationWindow();
      setWin(res.data);
    } catch {
      setError('Failed to load application window.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleCreate = async () => {
    if (!openDate) { setError('Open date is required.'); return; }
    setSaving(true);
    setError('');
    try {
      await createApplicationWindow({
        open_date: openDate,
        close_date: closeDate || undefined,
        max_projects: maxProjects ? parseInt(maxProjects) : undefined,
      });
      setOpenDate(''); setCloseDate(''); setMaxProjects('');
      await load();
    } catch {
      setError('Failed to create application window.');
    } finally {
      setSaving(false);
    }
  };

  const handleClose = async () => {
    setSaving(true);
    try {
      await closeApplicationWindow();
      await load();
    } catch {
      setError('Failed to close window.');
    } finally {
      setSaving(false);
    }
  };

  const isOpen = win?.is_active && new Date() >= new Date(win.open_date) &&
    (!win.close_date || new Date() <= new Date(win.close_date));
  const isFull = win?.max_projects != null && win.submission_count >= win.max_projects;

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-foreground">Application Window</h2>
          <p className="text-xs text-muted-foreground mt-0.5">Control when innovators can submit new applications</p>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={load} />}
      {loading ? <LoadingSpinner /> : (
        <div className="grid lg:grid-cols-2 gap-5">
          {/* Current window status */}
          <div className="bg-card border border-border rounded-xl p-5 space-y-4">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Current Window</p>
            {win ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className={cn(
                    'inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full',
                    isFull ? 'bg-red-100 text-red-700' :
                    isOpen ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'
                  )}>
                    <span className={cn('w-1.5 h-1.5 rounded-full', isFull ? 'bg-red-500' : isOpen ? 'bg-green-500' : 'bg-amber-500')} />
                    {isFull ? 'Full — Submissions Capped' : isOpen ? 'Open' : 'Closed / Scheduled'}
                  </span>
                </div>
                <div className="text-sm space-y-1.5 text-muted-foreground">
                  <p><span className="font-medium text-foreground">Opens:</span> {new Date(win.open_date).toLocaleDateString('en-ET', { dateStyle: 'medium' })}</p>
                  <p><span className="font-medium text-foreground">Closes:</span> {win.close_date ? new Date(win.close_date).toLocaleDateString('en-ET', { dateStyle: 'medium' }) : 'No deadline set'}</p>
                  <p><span className="font-medium text-foreground">Cap:</span> {win.max_projects ?? 'No limit'}</p>
                  <p><span className="font-medium text-foreground">Submissions so far:</span> {win.submission_count}</p>
                </div>
                {win.is_active && (
                  <button
                    onClick={handleClose}
                    disabled={saving}
                    className="flex items-center gap-2 text-xs px-3 py-1.5 bg-red-50 text-red-700 border border-red-200 rounded-lg hover:bg-red-100 transition-colors disabled:opacity-50"
                  >
                    {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : <X className="w-3 h-3" />}
                    Close Window Now
                  </button>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No application window has been created yet.</p>
            )}
          </div>

          {/* Create new window */}
          <div className="bg-card border border-border rounded-xl p-5 space-y-4">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Open New Window</p>
            <p className="text-xs text-muted-foreground">Creating a new window deactivates any existing one.</p>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-medium text-foreground">Open Date <span className="text-red-500">*</span></label>
                <input type="datetime-local" value={openDate} onChange={e => setOpenDate(e.target.value)}
                  className="mt-1 w-full px-3 py-2 border border-border rounded-lg text-sm bg-card focus:ring-2 focus:ring-primary" />
              </div>
              <div>
                <label className="text-xs font-medium text-foreground">Close Date <span className="text-muted-foreground">(optional)</span></label>
                <input type="datetime-local" value={closeDate} onChange={e => setCloseDate(e.target.value)}
                  className="mt-1 w-full px-3 py-2 border border-border rounded-lg text-sm bg-card focus:ring-2 focus:ring-primary" />
              </div>
              <div>
                <label className="text-xs font-medium text-foreground">Max Projects <span className="text-muted-foreground">(optional)</span></label>
                <input type="number" min="1" value={maxProjects} onChange={e => setMaxProjects(e.target.value)}
                  placeholder="Leave blank for no cap"
                  className="mt-1 w-full px-3 py-2 border border-border rounded-lg text-sm bg-card focus:ring-2 focus:ring-primary" />
              </div>
              <button
                onClick={handleCreate}
                disabled={saving || !openDate}
                className="w-full flex items-center justify-center gap-2 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                Open Application Window
              </button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}

// ── Mentor Assignments Tab ────────────────────────────────────────────────────

function MentorAssignmentsTab() {
  const [assignments, setAssignments] = useState<MentorAssignment[]>([]);
  const [mentors, setMentors] = useState<MentorOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [reassigning, setReassigning] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getMentorAssignments();
      setAssignments(res.data);
      setMentors(res.mentors);
    } catch {
      setError('Failed to load mentor assignments.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleReassign = async (applicationId: string, mentorId: string) => {
    setReassigning(applicationId);
    try {
      await reassignMentor(applicationId, mentorId);
      setPickerOpen(null);
      await load();
    } catch {
      setError('Failed to reassign mentor.');
    } finally {
      setReassigning(null);
    }
  };

  const filtered = assignments.filter(a => {
    const q = search.toLowerCase();
    return a.project_title.toLowerCase().includes(q) ||
      a.applicant_name.toLowerCase().includes(q) ||
      (a.mentor_name ?? '').toLowerCase().includes(q);
  });

  const STATUS_COLORS: Record<string, string> = {
    submitted: 'bg-blue-100 text-blue-700',
    under_review: 'bg-purple-100 text-purple-700',
    approved: 'bg-green-100 text-green-700',
    rejected: 'bg-red-100 text-red-700',
    revision_requested: 'bg-amber-100 text-amber-700',
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-foreground">Mentor Assignments</h2>
          <p className="text-xs text-muted-foreground mt-0.5">Applications are auto-routed by department. Override any assignment here.</p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search applications or mentors…"
            className="w-full pl-10 pr-4 py-2 border border-border rounded-lg text-sm bg-card focus:ring-2 focus:ring-primary" />
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={load} />}
      {loading ? <LoadingSpinner /> : (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-secondary border-b border-border">
                <tr>
                  {['Project', 'Applicant', 'Dept', 'Status', 'Resubmissions', 'Assigned Mentor', 'Mentor Load', 'Action'].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.length === 0 ? (
                  <tr><td colSpan={8} className="text-center py-10 text-sm text-muted-foreground">No applications found.</td></tr>
                ) : filtered.map(a => (
                  <tr key={a.application_id} className="hover:bg-secondary/50 transition-colors">
                    <td className="px-4 py-3">
                      <p className="text-sm font-medium text-foreground truncate max-w-[180px]">{a.project_title}</p>
                    </td>
                    <td className="px-4 py-3 text-sm text-muted-foreground whitespace-nowrap">{a.applicant_name}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">{a.department || '—'}</td>
                    <td className="px-4 py-3">
                      <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium capitalize', STATUS_COLORS[a.application_status] ?? 'bg-gray-100 text-gray-700')}>
                        {a.application_status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      {a.resubmission_count > 0 ? (
                        <span className={cn('text-xs font-semibold px-2 py-0.5 rounded-full',
                          a.resubmission_count >= 2 ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'
                        )}>
                          {a.resubmission_count}/2
                        </span>
                      ) : <span className="text-xs text-muted-foreground">—</span>}
                    </td>
                    <td className="px-4 py-3">
                      {a.mentor_name ? (
                        <div>
                          <p className="text-sm font-medium text-foreground">{a.mentor_name}</p>
                          <p className="text-[11px] text-muted-foreground">{a.mentor_department || a.mentor_email}</p>
                        </div>
                      ) : (
                        <span className="text-xs text-amber-600 font-medium flex items-center gap-1">
                          <AlertCircle className="w-3 h-3" /> Unassigned
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center text-sm text-muted-foreground">
                      {a.mentor_id ? a.mentor_load : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="relative">
                        <button
                          onClick={() => setPickerOpen(pickerOpen === a.application_id ? null : a.application_id)}
                          className="text-xs px-3 py-1.5 border border-border rounded-lg hover:bg-secondary transition-colors"
                        >
                          {a.mentor_name ? 'Reassign' : 'Assign'}
                        </button>
                        {pickerOpen === a.application_id && (
                          <div className="absolute right-0 top-8 z-20 w-64 bg-card border border-border rounded-xl shadow-lg p-2 space-y-1">
                            <p className="text-[11px] text-muted-foreground px-2 pb-1 font-medium">Select mentor (sorted by load)</p>
                            {mentors.map(m => (
                              <button
                                key={m.id}
                                onClick={() => handleReassign(a.application_id, m.id)}
                                disabled={reassigning === a.application_id}
                                className={cn(
                                  'w-full text-left px-3 py-2 rounded-lg text-sm hover:bg-secondary transition-colors flex justify-between items-center',
                                  m.id === a.mentor_id && 'bg-primary/10'
                                )}
                              >
                                <div>
                                  <p className="font-medium text-foreground">{m.full_name}</p>
                                  <p className="text-[11px] text-muted-foreground">{m.department || m.email}</p>
                                </div>
                                <span className="text-[11px] text-muted-foreground shrink-0 ml-2">{m.current_load} active</span>
                              </button>
                            ))}
                            {mentors.length === 0 && (
                              <p className="text-xs text-muted-foreground px-2 py-1">No mentors available.</p>
                            )}
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </motion.div>
  );
}

// ── Rubrics Tab ───────────────────────────────────────────────────────────────

function RubricsTab() {
  const [rubrics, setRubrics] = useState<EvaluationRubric[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<EvaluationRubric | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listRubrics();
      setRubrics(res.data);
    } catch {
      setError('Failed to load rubrics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleToggle = async (r: EvaluationRubric) => {
    try {
      await updateRubric(r.id, { is_active: !r.is_active });
      setRubrics(prev => prev.map(x => x.id === r.id ? { ...x, is_active: !r.is_active } : x));
    } catch {
      setError('Failed to update rubric.');
    }
  };

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="animate-spin text-primary" size={28} /></div>;

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-black text-foreground">Evaluation Rubrics</h2>
          <p className="text-sm text-muted-foreground mt-0.5">Define weighted scoring criteria for prototyping and incubation phases.</p>
        </div>
        <button
          onClick={() => { setCreating(true); setEditing(null); }}
          className="flex items-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground text-sm font-bold rounded-xl hover:bg-primary/90 transition"
        >
          <Plus size={15} /> New Rubric
        </button>
      </div>

      {error && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-3">{error}</p>}

      <AnimatePresence>
        {(creating || editing) && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="bg-card border border-border rounded-2xl p-6"
          >
            <h3 className="text-base font-black mb-5">{editing ? 'Edit Rubric' : 'New Rubric'}</h3>
            <RubricBuilder
              existing={editing ?? undefined}
              onSaved={saved => {
                setCreating(false);
                setEditing(null);
                setRubrics(prev => {
                  const idx = prev.findIndex(r => r.id === saved.id);
                  return idx >= 0 ? prev.map(r => r.id === saved.id ? saved : r) : [saved, ...prev];
                });
              }}
              onCancel={() => { setCreating(false); setEditing(null); }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {rubrics.length === 0 && !creating ? (
        <div className="bg-card border border-dashed border-border rounded-2xl p-16 text-center">
          <BookOpen className="w-12 h-12 text-muted-foreground/20 mx-auto mb-4" />
          <p className="font-bold text-foreground mb-1">No rubrics yet</p>
          <p className="text-sm text-muted-foreground">Create your first rubric to start evaluating startups.</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {rubrics.map(r => (
            <div key={r.id} className="bg-card border border-border rounded-2xl p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <p className="font-black text-foreground">{r.name}</p>
                    <span className={cn(
                      'text-[10px] px-2 py-0.5 rounded-full font-black uppercase tracking-widest',
                      r.phase === 'prototyping' ? 'bg-purple-100 text-purple-700' : 'bg-teal-100 text-teal-700'
                    )}>{r.phase}</span>
                    <span className={cn(
                      'text-[10px] px-2 py-0.5 rounded-full font-black uppercase tracking-widest',
                      r.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
                    )}>{r.is_active ? 'Active' : 'Inactive'}</span>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {(r.criteria as { name: string; weight: number }[]).map(c => (
                      <span key={c.name} className="text-[11px] bg-secondary text-secondary-foreground px-2 py-0.5 rounded-lg font-medium">
                        {c.name} <span className="text-muted-foreground">{c.weight}%</span>
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => handleToggle(r)}
                    className={cn(
                      'px-3 py-1.5 text-xs font-bold rounded-lg transition border',
                      r.is_active
                        ? 'border-red-200 text-red-600 hover:bg-red-50'
                        : 'border-green-200 text-green-600 hover:bg-green-50'
                    )}
                  >
                    {r.is_active ? 'Deactivate' : 'Activate'}
                  </button>
                  <button
                    onClick={() => { setEditing(r); setCreating(false); }}
                    className="px-3 py-1.5 text-xs font-bold rounded-lg border border-border hover:bg-secondary transition"
                  >
                    Edit
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </motion.div>
  );
}

// ── Events Tab ────────────────────────────────────────────────────────────────

function EventsTab() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<Partial<CreateEventPayload>>({ phase: 'prototyping', event_type: 'training' });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listEvents();
      setEvents(res.data);
    } catch {
      setError('Failed to load events.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleCreate = async () => {
    if (!form.title || !form.date) { setError('Title and date are required.'); return; }
    setSaving(true);
    setError('');
    try {
      await createEvent(form as CreateEventPayload);
      setCreating(false);
      setForm({ phase: 'prototyping', event_type: 'training' });
      load();
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Failed to create event.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="animate-spin text-primary" size={28} /></div>;

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-black text-foreground">Events & Trainings</h2>
          <p className="text-sm text-muted-foreground mt-0.5">Manage workshops, trainings, and demo days for the prototyping phase.</p>
        </div>
        <button
          onClick={() => setCreating(v => !v)}
          className="flex items-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground text-sm font-bold rounded-xl hover:bg-primary/90 transition"
        >
          <Plus size={15} /> New Event
        </button>
      </div>

      {error && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-3">{error}</p>}

      <AnimatePresence>
        {creating && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="bg-card border border-border rounded-2xl p-6 space-y-4"
          >
            <h3 className="text-base font-black">Create Event</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1.5">Title</label>
                <input
                  className="w-full px-3 py-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                  placeholder="Event title"
                  value={form.title || ''}
                  onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1.5">Type</label>
                <select
                  className="w-full px-3 py-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                  value={form.event_type || 'training'}
                  onChange={e => setForm(f => ({ ...f, event_type: e.target.value as CreateEventPayload['event_type'], is_demo_day: e.target.value === 'demo_day' }))}
                >
                  <option value="training">Training</option>
                  <option value="workshop">Workshop</option>
                  <option value="demo_day">Demo Day</option>
                  <option value="competition">Competition</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1.5">Phase</label>
                <select
                  className="w-full px-3 py-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                  value={form.phase || 'prototyping'}
                  onChange={e => setForm(f => ({ ...f, phase: e.target.value as CreateEventPayload['phase'] }))}
                >
                  <option value="prototyping">Prototyping</option>
                  <option value="incubation">Incubation</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1.5">Date & Time</label>
                <input
                  type="datetime-local"
                  className="w-full px-3 py-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                  value={form.date || ''}
                  onChange={e => setForm(f => ({ ...f, date: e.target.value }))}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1.5">Location</label>
                <input
                  className="w-full px-3 py-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                  placeholder="Room / venue"
                  value={form.location || ''}
                  onChange={e => setForm(f => ({ ...f, location: e.target.value }))}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1.5">Max Attendees</label>
                <input
                  type="number"
                  className="w-full px-3 py-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                  placeholder="Leave blank for unlimited"
                  value={form.max_attendees || ''}
                  onChange={e => setForm(f => ({ ...f, max_attendees: parseInt(e.target.value) || undefined }))}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1.5">Description</label>
                <textarea
                  rows={2}
                  className="w-full px-3 py-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
                  placeholder="Event details…"
                  value={form.description || ''}
                  onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                />
              </div>
            </div>
            <div className="flex gap-3 justify-end">
              <button onClick={() => setCreating(false)} className="px-5 py-2 text-sm font-bold border border-border rounded-xl hover:bg-secondary transition">Cancel</button>
              <button
                onClick={handleCreate}
                disabled={saving}
                className="flex items-center gap-2 px-5 py-2 text-sm font-bold bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 transition disabled:opacity-60"
              >
                {saving ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                Create Event
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {events.length === 0 && !creating ? (
        <div className="bg-card border border-dashed border-border rounded-2xl p-16 text-center">
          <Calendar className="w-12 h-12 text-muted-foreground/20 mx-auto mb-4" />
          <p className="font-bold text-foreground mb-1">No events scheduled</p>
          <p className="text-sm text-muted-foreground">Create the first training or workshop for innovators.</p>
        </div>
      ) : (
        <div className="grid gap-3">
          {events.map(ev => (
            <div key={ev.id} className="bg-card border border-border rounded-2xl p-5 flex items-center gap-5">
              <div className={cn(
                'w-12 h-12 rounded-xl flex items-center justify-center shrink-0',
                ev.is_demo_day ? 'bg-amber-100' : 'bg-primary/10'
              )}>
                {ev.is_demo_day ? <Star className="text-amber-600" size={20} /> : <Calendar className="text-primary" size={20} />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-black text-foreground truncate">{ev.title}</p>
                  <span className={cn(
                    'text-[10px] px-2 py-0.5 rounded-full font-black uppercase tracking-widest shrink-0',
                    ev.phase === 'prototyping' ? 'bg-purple-100 text-purple-700' : 'bg-teal-100 text-teal-700'
                  )}>{ev.event_type.replace('_', ' ')}</span>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {new Date(ev.date).toLocaleString()} {ev.location ? `· ${ev.location}` : ''}
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-lg font-black text-foreground">{ev.registration_count}</p>
                <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest">
                  {ev.max_attendees ? `/ ${ev.max_attendees}` : ''} registered
                </p>
              </div>
              {ev.is_demo_day && (
                <Link
                  to={`/dashboard/coordinator?tab=demoday&event=${ev.id}`}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200 rounded-lg hover:bg-amber-100 transition shrink-0"
                >
                  <Medal size={13} /> Results
                </Link>
              )}
            </div>
          ))}
        </div>
      )}
    </motion.div>
  );
}

// ── Demo Day Tab ───────────────────────────────────────────────────────────────

function DemoDayTab() {
  const [searchParams] = useSearchParams();
  const eventId = searchParams.get('event');
  const [events, setEvents] = useState<EventItem[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [startups, setStartups] = useState<{ id: string; name: string; founder_name: string }[]>([]);
  const [results, setResults] = useState<Record<string, { total_score: string; judge_notes: string; is_winner: boolean }>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    listEvents().then(r => {
      const demoDays = r.data.filter(e => e.is_demo_day);
      setEvents(demoDays);
      const preSelected = demoDays.find(e => e.id === eventId) ?? null;
      setSelectedEvent(preSelected);
    }).catch(() => setError('Failed to load events.')).finally(() => setLoading(false));
  }, [eventId]);

  useEffect(() => {
    if (!selectedEvent) return;
    coordinatorService.getPipeline({ stage: '2' } as any)
      .then((r: any) => setStartups(Array.isArray(r) ? r : r.data || []))
      .catch(() => null);
  }, [selectedEvent]);

  const toggleWinner = (id: string) =>
    setResults(prev => ({ ...prev, [id]: { ...prev[id], is_winner: !prev[id]?.is_winner } }));

  const winnerCount = Object.values(results).filter(r => r.is_winner).length;

  const handleSubmit = async () => {
    if (!selectedEvent) return;
    setError(''); setSuccess('');
    const payload = startups.map(s => ({
      startup_id: s.id,
      total_score: parseFloat(results[s.id]?.total_score || '0') || undefined,
      judge_notes: results[s.id]?.judge_notes || undefined,
      is_winner: results[s.id]?.is_winner ?? false,
    }));
    setSubmitting(true);
    try {
      const { submitDemoResults } = await import('@/services/eventService');
      await submitDemoResults(selectedEvent.id, payload);
      setSuccess(`Results saved. ${winnerCount} winner(s) advanced to incubation.`);
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Failed to submit results.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="animate-spin text-primary" size={28} /></div>;

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
      <div>
        <h2 className="text-xl font-black text-foreground">Demo Day Results</h2>
        <p className="text-sm text-muted-foreground mt-0.5">Score startups and select up to 10 winners to advance to incubation.</p>
      </div>

      {/* Event picker */}
      <div className="bg-card border border-border rounded-2xl p-5">
        <label className="block text-xs font-bold text-muted-foreground uppercase tracking-widest mb-2">Select Demo Day Event</label>
        <select
          className="w-full sm:w-80 px-3 py-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
          value={selectedEvent?.id || ''}
          onChange={e => setSelectedEvent(events.find(ev => ev.id === e.target.value) ?? null)}
        >
          <option value="">— Choose an event —</option>
          {events.map(ev => (
            <option key={ev.id} value={ev.id}>{ev.title} · {new Date(ev.date).toLocaleDateString()}</option>
          ))}
        </select>
      </div>

      {error && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-3">{error}</p>}
      {success && <p className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-xl px-4 py-3">{success}</p>}

      {selectedEvent && (
        <>
          <div className="flex items-center justify-between">
            <p className="text-sm font-bold text-foreground">
              {winnerCount} / 10 winners selected
            </p>
            <button
              onClick={handleSubmit}
              disabled={submitting}
              className="flex items-center gap-2 px-5 py-2.5 text-sm font-bold bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 transition disabled:opacity-60"
            >
              {submitting ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
              Save Results
            </button>
          </div>

          {startups.length === 0 ? (
            <div className="bg-card border border-dashed border-border rounded-2xl p-12 text-center">
              <p className="text-muted-foreground text-sm">No prototyping startups found. Ensure startups are at pipeline stage 2.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {startups.map(s => {
                const r = results[s.id] || {};
                const isWinner = r.is_winner ?? false;
                return (
                  <div key={s.id} className={cn(
                    'bg-card border rounded-2xl p-5 transition',
                    isWinner ? 'border-amber-300 bg-amber-50/40' : 'border-border'
                  )}>
                    <div className="flex items-start gap-4">
                      <button
                        onClick={() => toggleWinner(s.id)}
                        disabled={!isWinner && winnerCount >= 10}
                        className={cn(
                          'mt-0.5 w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition',
                          isWinner ? 'bg-amber-400 border-amber-400' : 'border-border hover:border-amber-400',
                          (!isWinner && winnerCount >= 10) && 'opacity-30 cursor-not-allowed'
                        )}
                      >
                        {isWinner && <Medal size={12} className="text-white" />}
                      </button>
                      <div className="flex-1 min-w-0">
                        <p className="font-black text-foreground">{s.name}</p>
                        <p className="text-xs text-muted-foreground">{s.founder_name}</p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <div>
                          <label className="block text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-1">Score (0–100)</label>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            className="w-24 px-2 py-1.5 text-sm border border-border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                            placeholder="—"
                            value={r.total_score || ''}
                            onChange={e => setResults(prev => ({ ...prev, [s.id]: { ...prev[s.id], total_score: e.target.value } }))}
                          />
                        </div>
                      </div>
                    </div>
                    <div className="mt-3 pl-10">
                      <input
                        className="w-full px-3 py-2 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                        placeholder="Judge notes (optional)"
                        value={r.judge_notes || ''}
                        onChange={e => setResults(prev => ({ ...prev, [s.id]: { ...prev[s.id], judge_notes: e.target.value } }))}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </motion.div>
  );
}

// ── Evaluations Tab ───────────────────────────────────────────────────────────

function EvaluationsTab() {
  const [periods, setPeriods] = useState<EvaluationPeriod[]>([]);
  const [rubrics, setRubrics] = useState<EvaluationRubric[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const [expandedPeriod, setExpandedPeriod] = useState<string | null>(null);
  const [complianceData, setComplianceData] = useState<Record<string, ComplianceRow[]>>({});
  const [complianceLoading, setComplianceLoading] = useState<Record<string, boolean>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [periodsRes, rubricsRes] = await Promise.all([listPeriods('prototyping'), listRubrics()]);
      setPeriods(periodsRes.data);
      setRubrics(rubricsRes.data);
    } catch {
      setError('Failed to load evaluation data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const fetchCompliance = async (periodId: string) => {
    setComplianceLoading(prev => ({ ...prev, [periodId]: true }));
    try {
      const res = await getPeriodCompliance(periodId);
      setComplianceData(prev => ({ ...prev, [periodId]: res.data }));
    } catch {
      setComplianceData(prev => ({ ...prev, [periodId]: [] }));
    } finally {
      setComplianceLoading(prev => ({ ...prev, [periodId]: false }));
    }
  };

  const handleExpandPeriod = (periodId: string) => {
    if (expandedPeriod === periodId) { setExpandedPeriod(null); return; }
    setExpandedPeriod(periodId);
    fetchCompliance(periodId); // always fetch fresh — never use stale cache
  };

  const isOpen = (p: EvaluationPeriod) => {
    const now = new Date();
    return new Date(p.start_date) <= now && now <= new Date(p.end_date);
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-black text-foreground">Evaluation Periods</h2>
          <p className="text-sm text-muted-foreground mt-0.5">Manage evaluation cycles and track mentor submission compliance.</p>
        </div>
        <button
          onClick={() => setCreating(v => !v)}
          className="flex items-center gap-2 px-4 py-2 text-sm font-bold bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 transition"
        >
          <Plus size={15} /> New Period
        </button>
      </div>

      {creating && (
        <EvaluationPeriodForm
          rubrics={rubrics}
          onCreated={() => { setCreating(false); load(); }}
          onCancel={() => setCreating(false)}
        />
      )}

      {error && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-3">{error}</p>}

      {loading ? (
        <div className="flex items-center justify-center py-16 gap-2 text-muted-foreground">
          <Loader2 size={18} className="animate-spin" /> Loading periods…
        </div>
      ) : periods.length === 0 ? (
        <div className="text-center py-16 border border-dashed border-border rounded-2xl">
          <Calendar size={36} className="mx-auto text-muted-foreground mb-3" />
          <p className="font-bold text-foreground">No evaluation periods yet</p>
          <p className="text-sm text-muted-foreground mt-1">Create your first period to begin tracking mentor evaluations.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {periods.map(period => {
            const open = isOpen(period);
            const submitted = Number(period.submitted_assessments);
            const total = Number(period.total_mentors);
            const pct = total > 0 ? Math.round((submitted / total) * 100) : 0;
            const isExpanded = expandedPeriod === period.id;

            return (
              <div key={period.id} className="border border-border rounded-2xl overflow-hidden">
                <button
                  onClick={() => handleExpandPeriod(period.id)}
                  className="w-full flex items-center justify-between px-5 py-4 hover:bg-secondary/10 transition text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-black text-foreground text-sm">{period.label}</span>
                        <span className={cn(
                          'text-[10px] font-bold px-2 py-0.5 rounded-full border',
                          open ? 'bg-green-50 text-green-700 border-green-200' : 'bg-secondary text-muted-foreground border-border'
                        )}>
                          {open ? 'Open' : new Date() < new Date(period.start_date) ? 'Upcoming' : 'Closed'}
                        </span>
                        {period.rubric_name && (
                          <span className="text-[10px] text-muted-foreground border border-border px-2 py-0.5 rounded-full">
                            {period.rubric_name}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {new Date(period.start_date).toLocaleDateString()} – {new Date(period.end_date).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 shrink-0">
                    <div className="text-right hidden sm:block">
                      <p className="text-xs font-bold text-muted-foreground">Evaluated</p>
                      <p className={cn('text-sm font-black', pct === 100 ? 'text-green-600' : pct > 50 ? 'text-amber-600' : 'text-red-600')}>
                        {submitted}/{total}
                      </p>
                    </div>
                    {isExpanded ? <ChevronRight size={16} className="text-muted-foreground rotate-90" /> : <ChevronRight size={16} className="text-muted-foreground" />}
                  </div>
                </button>

                {isExpanded && (
                  <div className="border-t border-border px-5 py-5 space-y-3">
                    <div className="flex justify-end">
                      <button
                        onClick={() => fetchCompliance(period.id)}
                        disabled={!!complianceLoading[period.id]}
                        className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground hover:text-foreground transition disabled:opacity-50"
                      >
                        <RefreshCw size={12} className={complianceLoading[period.id] ? 'animate-spin' : ''} />
                        Refresh
                      </button>
                    </div>
                    <ComplianceTable
                      rows={complianceData[period.id] ?? []}
                      loading={!!complianceLoading[period.id]}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}

// ── Grants Tab ────────────────────────────────────────────────────────────────

const grantStatusLabels: Record<string, { label: string; cls: string }> = {
  pending:           { label: 'Pending',              cls: 'bg-amber-100 text-amber-700' },
  pending_uil:       { label: 'Pending UIL',          cls: 'bg-blue-100 text-blue-700' },
  pending_vp:        { label: 'Pending VP',           cls: 'bg-purple-100 text-purple-700' },
  awaiting_evidence: { label: 'Approved',             cls: 'bg-green-100 text-green-700' },
  evidence_pending:  { label: 'Evidence Review',      cls: 'bg-teal-100 text-teal-700' },
  evidence_approved: { label: 'Complete',             cls: 'bg-green-100 text-green-800' },
  approved:          { label: 'Approved',             cls: 'bg-green-100 text-green-700' },
  rejected:          { label: 'Rejected',             cls: 'bg-red-100 text-red-700' },
};

function GrantsTab() {
  const [grants, setGrants] = useState<GrantRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [forwarding, setForwarding] = useState<string | null>(null);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    getAllGrants()
      .then(setGrants)
      .catch(() => setError('Failed to load grant requests.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const handleForward = async (id: string) => {
    setForwarding(id);
    try {
      await forwardGrant(id);
      load();
    } catch {
      setError('Failed to forward grant request.');
    } finally {
      setForwarding(null);
    }
  };

  const fmt = (n: number) => Number(n).toLocaleString();

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-foreground">Innovator Grant Requests</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Forward pending requests to UIL (≤ 100,000 ETB) or VP (&gt; 100,000 ETB) for approval.
        </p>
      </div>
      {error && <p className="text-xs text-red-500">{error}</p>}
      {loading ? (
        <div className="flex items-center justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>
      ) : grants.length === 0 ? (
        <div className="bg-card border border-border rounded-2xl p-8 text-center">
          <p className="text-sm text-muted-foreground">No grant requests have been submitted yet.</p>
        </div>
      ) : (
        <div className="bg-card border border-border rounded-2xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                <th className="px-4 py-3 text-left font-semibold text-foreground">Startup</th>
                <th className="px-4 py-3 text-left font-semibold text-foreground">Amount (ETB)</th>
                <th className="px-4 py-3 text-left font-semibold text-foreground">Purpose</th>
                <th className="px-4 py-3 text-left font-semibold text-foreground">Status</th>
                <th className="px-4 py-3 text-left font-semibold text-foreground">Submitted</th>
                <th className="px-4 py-3 text-left font-semibold text-foreground">Action</th>
              </tr>
            </thead>
            <tbody>
              {grants.map(g => {
                const cfg = grantStatusLabels[g.status] ?? grantStatusLabels.pending;
                const isPending = g.status === 'pending';
                const target = Number(g.amount) <= 100000 ? 'UIL' : 'VP';
                return (
                  <tr key={g.id} className="border-b border-border last:border-0 hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-3 font-medium text-foreground">{g.startup_name || '—'}</td>
                    <td className="px-4 py-3 text-foreground">{fmt(g.amount)}</td>
                    <td className="px-4 py-3 text-muted-foreground max-w-xs truncate">{g.purpose}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${cfg.cls}`}>{cfg.label}</span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {new Date(g.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </td>
                    <td className="px-4 py-3">
                      {isPending ? (
                        <button
                          onClick={() => handleForward(g.id)}
                          disabled={forwarding === g.id}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-primary text-primary-foreground rounded-lg text-xs font-semibold hover:opacity-90 disabled:opacity-50 transition">
                          {forwarding === g.id ? <Loader2 className="w-3 h-3 animate-spin" /> : null}
                          Forward to {target}
                        </button>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </motion.div>
  );
}

// ── Award Letters Tab ─────────────────────────────────────────────────────────

function AwardLettersTab() {
  const [items, setItems] = useState<(AwardLetter & { startup_name: string; startup_id: string; innovator_name: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [blobUrls, setBlobUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    getAllAwardLetters()
      .then(setItems)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const urls: Record<string, string> = {};
    const fetchAll = async () => {
      for (const item of items) {
        try {
          urls[item.startup_id] = await fetchPdfBlobUrl(`/incubation/documents/${item.startup_id}/award-letter/pdf`);
        } catch { /* skip */ }
      }
      setBlobUrls(urls);
    };
    if (items.length > 0) fetchAll();
    return () => { Object.values(urls).forEach(u => URL.revokeObjectURL(u)); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-foreground">Issued Award Letters</h2>
        <p className="text-sm text-muted-foreground mt-1">All award letters issued to innovation grant recipients.</p>
      </div>
      {loading ? (
        <div className="flex items-center justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>
      ) : items.length === 0 ? (
        <div className="bg-card border border-border rounded-2xl p-8 text-center">
          <p className="text-sm text-muted-foreground">No award letters have been issued yet.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {items.map(item => (
            <div key={item.id} className="bg-card border border-border rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-semibold text-foreground">{item.startup_name}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Innovator: {item.innovator_name} &nbsp;·&nbsp;
                    Issued by: {item.issued_by_name} &nbsp;·&nbsp;
                    {new Date(item.issued_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </p>
                </div>
                <button
                  onClick={async () => {
                    try {
                      const url = await fetchPdfBlobUrl(`/incubation/documents/${item.startup_id}/award-letter/pdf`);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `award_letter_${item.startup_name.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
                      a.click();
                      URL.revokeObjectURL(url);
                    } catch { /* ignore */ }
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 border border-border rounded-xl text-xs font-medium hover:bg-secondary transition">
                  Download PDF
                </button>
              </div>
              {blobUrls[item.startup_id]
                ? <iframe src={blobUrls[item.startup_id]} title="Award Letter" className="w-full rounded-xl border border-border" style={{ height: '480px' }} />
                : <div className="flex items-center justify-center h-20 text-xs text-muted-foreground gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Loading PDF…</div>
              }
            </div>
          ))}
        </div>
      )}
    </motion.div>
  );
}

// ── Main Dashboard ────────────────────────────────────────────────────────────

export function CoordinatorDashboard() {
  const [searchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'overview';
  const [stats, setStats] = useState<CoordinatorStats | null>(null);
  const [recentActivity, setRecentActivity] = useState<PipelineItem[]>([]);

  useEffect(() => {
    coordinatorService.getDashboardStats()
      .then(d => { setStats(d.stats); setRecentActivity(d.recent_activity); })
      .catch(() => null);
  }, []);

  return (
    <div className="space-y-5">
      {activeTab === 'overview' && <DashboardOverview stats={stats} recentActivity={recentActivity} />}
      {activeTab === 'pipeline' && <PipelineTab />}
      {activeTab === 'competitions' && <CompetitionsTab />}
      {activeTab === 'proposals' && <ProposalsTab />}
      {activeTab === 'profit' && <ProfitReportsTab />}
      {activeTab === 'advisors' && <AdvisorsTab />}
      {activeTab === 'window' && <ApplicationWindowTab />}
      {activeTab === 'assignments' && <MentorAssignmentsTab />}
      {activeTab === 'evaluations' && <EvaluationsTab />}
      {activeTab === 'rubrics' && <RubricsTab />}
      {activeTab === 'events' && <EventsTab />}
      {activeTab === 'demoday' && <DemoDayTab />}
      {activeTab === 'grants' && <GrantsTab />}
      {activeTab === 'award-letters' && <AwardLettersTab />}
      {activeTab === 'users' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <UserManagement />
        </motion.div>
      )}
    </div>
  );
}
