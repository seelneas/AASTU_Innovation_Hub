import { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Trophy, UserCheck, Users,
  Search, Plus, CheckCircle2, XCircle,
  ChevronRight, ChevronDown, AlertCircle, Loader2, RefreshCw,
  GraduationCap, Activity, BarChart3, DollarSign, UserCog,
  X, Check, BookOpen, Calendar, Star,
  CalendarClock, FileText,
  Lock, Settings2, Trash2, Save,
  Bell, MessageSquare, ChevronUp,
  Sparkles, ExternalLink, Send
} from 'lucide-react';
import { UserManagement } from '@/components/UserManagement';
import {
  PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis,
  Tooltip as RechartTooltip, ResponsiveContainer, CartesianGrid,
} from 'recharts';
import { RubricBuilder } from '@/components/RubricBuilder';
import { cn } from '@/lib/utils';
import { ApplicationAreasDisplay } from '@/components/ApplicationAreasDisplay';
import {
  coordinatorService,
  type PipelineItem,
  type Competition,
  type AdvisorWithStartups,
  type AdvisorAssignmentRequest,
  type CoordinatorStats,
} from '@/services/coordinatorService';
import {
  getApplicationWindow, createApplicationWindow, closeApplicationWindow, extendApplicationWindow,
  getMentorAssignments, updateFormConfig,
  type ApplicationWindow, type MentorAssignment,
  type FieldConfig, type ApplicantFormConfig,
  DEFAULT_STUDENT_FIELDS, DEFAULT_STAFF_FIELDS,
} from '@/services/windowService';
import {
  listRubrics, updateRubric, listPeriods, getPeriodCompliance,
  createCycle, listCycles, getCycleEligibility,
  getApplicationScoreOverview, assignJourneyMentor,
  type EvaluationRubric, type EvaluationPeriod, type ComplianceRow,
  type EvaluationCycle, type CycleEligibilityRow, type CreateCyclePayload,
  type AppScoreRow,
} from '@/services/evaluationService';
import { EvaluationPeriodForm } from '@/components/EvaluationPeriodForm';
import { ComplianceTable } from '@/components/ComplianceTable';
import {
  listEvents, createEvent,
  PIPELINE_STAGE_OPTIONS,
  type EventItem, type CreateEventPayload, type EventAudienceMode,
} from '@/services/eventService';
import { EventAttendancePanel } from '@/components/EventAttendancePanel';
import { getAllAwardLetters, fetchPdfBlobUrl } from '@/services/incubationDocService';
import { getAllGrants } from '@/services/grantService';
import {
  scrapeOpportunities, listOpportunities, publishOpportunity, deleteOpportunity,
  type ScrapedOpportunity, type PublishedOpportunity,
} from '@/services/opportunityService';
import { toggleSeekingInvestment } from '@/services/investorService';
import type { AwardLetter, GrantRequest } from '@/types';

// ── Constants ────────────────────────────────────────────────────────────────

const STAGE_LABELS: Record<number, string> = {
  0: 'Idea Submission',
  1: 'Innovation Assessment',
  2: 'Prototype / MVP',
  3: 'Competition',
  4: 'Incubation',
  5: 'Graduation',
};

const STAGE_COLORS: Record<number, string> = {
  0: 'bg-gray-100 text-gray-700',
  1: 'bg-blue-100 text-blue-700',
  2: 'bg-purple-100 text-purple-700',
  3: 'bg-amber-100 text-amber-700',
  4: 'bg-orange-100 text-orange-700',
  5: 'bg-emerald-100 text-emerald-700',
};

const STATUS_LABELS: Record<string, string> = {
  submitted: 'Submitted',
  under_review: 'Under Review',
  approved: 'Approved',
  prototyping: 'Prototyping',
  competition_ready: 'Competition Ready',
  competition_winner: 'Competition Winner',
  incubating: 'Incubating',
  graduated: 'Graduated',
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
  { key: 'stage_competition', label: 'Competition',     stage: 3, color: 'bg-amber-500' },
  { key: 'stage_incubating',  label: 'Incubation',      stage: 4, color: 'bg-teal-500' },
  { key: 'stage_graduated',   label: 'Graduation',       stage: 5, color: 'bg-emerald-600' },
] as const;

const QUICK_ACTIONS = [
  { label: 'Pipeline',     desc: 'All startups & apps',    icon: BarChart3,    to: '?tab=pipeline',     color: 'text-primary',     bg: 'bg-primary/10' },
  { label: 'Competitions', desc: 'Manage & select winners', icon: Trophy,       to: '?tab=competitions', color: 'text-blue-600',    bg: 'bg-blue-50' },
  { label: 'Grant Requests', desc: 'Forward pending grants', icon: DollarSign,  to: '?tab=grants',       color: 'text-amber-600',   bg: 'bg-amber-50' },
  { label: 'Assignments',  desc: 'Mentor assignments',      icon: UserCog,      to: '?tab=assignments',  color: 'text-purple-600',  bg: 'bg-purple-50' },
] as const;

const CHART_COLORS: Record<number, string> = {
  2: '#a855f7',
  3: '#f59e0b',
  4: '#14b8a6',
  5: '#059669',
};

function DashboardOverview({ stats, recentActivity }: { stats: CoordinatorStats | null; recentActivity: PipelineItem[] }) {
  const kpiCards = [
    {
      label: 'Total Startups', value: stats ? fmt(stats.total_startups) : '—',
      sub: `${fmt(stats?.stage_incubating)} incubating`,
      icon: Activity, color: 'text-primary', bg: 'bg-primary/10',
      to: '?tab=pipeline',
    },
    {
      label: 'Active Competitions', value: stats ? String(stats.active_competitions) : '—',
      sub: 'upcoming or in progress',
      icon: Trophy, color: 'text-blue-600', bg: 'bg-blue-50',
      to: '?tab=competitions',
    },
    {
      label: 'In Incubation', value: stats ? fmt(stats.stage_incubating) : '—',
      sub: 'currently incubating',
      icon: CheckCircle2, color: 'text-teal-600', bg: 'bg-teal-50',
      to: `?tab=pipeline&stage=4`,
    },
    {
      label: 'Graduated', value: stats ? fmt(stats.stage_graduated) : '—',
      sub: 'completed program',
      icon: GraduationCap, color: 'text-emerald-600', bg: 'bg-emerald-50',
      to: `?tab=pipeline&stage=5`,
    },
  ];

  const pieData = STAGE_BREAKDOWN.map(s => ({
    name: s.label,
    value: stats ? parseInt(String(stats[s.key as keyof CoordinatorStats] ?? '0')) : 0,
    fill: CHART_COLORS[s.stage],
    stage: s.stage,
  }));

  const totalTracked = pieData.reduce((a, d) => a + d.value, 0);

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">

      {/* Quick actions */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {QUICK_ACTIONS.map(a => (
          <Link
            key={a.label}
            to={a.to}
            className="group bg-card rounded-xl border border-border p-4 flex items-center gap-3 hover:border-primary/40 hover:shadow-sm transition-all"
          >
            <div className={cn('p-2 rounded-lg shrink-0 group-hover:scale-110 transition-transform', a.bg)}>
              <a.icon className={cn('w-4 h-4', a.color)} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-foreground truncate">{a.label}</p>
              <p className="text-[10px] text-muted-foreground">{a.desc}</p>
            </div>
            <ChevronRight className="w-4 h-4 text-muted-foreground/40 shrink-0 -translate-x-1 group-hover:translate-x-0 group-hover:text-primary transition-all" />
          </Link>
        ))}
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {kpiCards.map(c => (
          <Link
            key={c.label}
            to={c.to}
            className="group bg-card rounded-xl border border-border p-4 flex items-start gap-3 hover:border-primary/40 hover:shadow-md transition-all"
          >
            <div className={cn('p-2 rounded-lg shrink-0 group-hover:scale-110 transition-transform', c.bg)}>
              <c.icon className={cn('w-4 h-4', c.color)} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs text-muted-foreground truncate">{c.label}</p>
              <p className="text-2xl font-bold text-foreground leading-tight">{c.value}</p>
              <p className="text-[10px] text-muted-foreground">{c.sub}</p>
            </div>
            <ChevronRight className="w-3.5 h-3.5 text-muted-foreground/30 shrink-0 mt-1 -translate-x-1 group-hover:translate-x-0 group-hover:text-primary transition-all" />
          </Link>
        ))}
      </div>

      {/* Charts + Activity row */}
      <div className="grid lg:grid-cols-3 gap-5">

        {/* Pipeline distribution panel — spans 2 cols */}
        <div className="lg:col-span-2 bg-card rounded-xl border border-border p-5 space-y-4">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Pipeline Distribution</p>

          <div className="grid sm:grid-cols-2 gap-6 items-center">
            {/* Donut with center label */}
            <div className="relative h-[200px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={62}
                    outerRadius={88}
                    paddingAngle={4}
                    dataKey="value"
                    animationBegin={0}
                    animationDuration={900}
                  >
                    {pieData.map((entry, i) => (
                      <Cell key={i} fill={entry.fill} stroke="transparent" />
                    ))}
                  </Pie>
                  <RechartTooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const d = payload[0].payload as { name: string; value: number; fill: string; stage: number };
                      return (
                        <div className="bg-card border border-border rounded-lg px-3 py-2 shadow-lg text-xs">
                          <p className="font-semibold text-foreground">{d.name}</p>
                          <p className="text-muted-foreground">{d.value} startup{d.value !== 1 ? 's' : ''}</p>
                        </div>
                      );
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-2xl font-bold text-foreground">{totalTracked}</span>
                <span className="text-[11px] text-muted-foreground">in pipeline</span>
              </div>
            </div>

            {/* Horizontal bar chart */}
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={pieData} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fontSize: 10, fill: '#9ca3af' }}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  tick={{ fontSize: 10, fill: '#9ca3af' }}
                  axisLine={false}
                  tickLine={false}
                  width={92}
                />
                <RechartTooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const d = payload[0].payload as { name: string; value: number; fill: string; stage: number };
                    return (
                      <div className="bg-card border border-border rounded-lg px-3 py-2 shadow-lg text-xs">
                        <p className="font-semibold text-foreground">{d.name}</p>
                        <p className="text-muted-foreground">{d.value} startup{d.value !== 1 ? 's' : ''}</p>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                  {pieData.map((entry, i) => (
                    <Cell key={i} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Stage legend — each links to filtered pipeline */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-border">
            {pieData.map(d => (
              <Link
                key={d.name}
                to={`?tab=pipeline&stage=${d.stage}`}
                className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-secondary/60 transition-colors group"
              >
                <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: d.fill }} />
                <div className="min-w-0">
                  <p className="text-[10px] text-muted-foreground truncate group-hover:text-foreground transition-colors">{d.name}</p>
                  <p className="text-sm font-bold text-foreground">{d.value}</p>
                </div>
                <ChevronRight className="w-3 h-3 text-muted-foreground/0 group-hover:text-muted-foreground ml-auto shrink-0 transition-colors" />
              </Link>
            ))}
          </div>
        </div>

        {/* Recent activity */}
        <div className="bg-card rounded-xl border border-border p-5">
          <div className="flex items-center justify-between mb-4">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Recent Activity</p>
            <Link to="?tab=pipeline" className="text-[10px] text-primary hover:underline font-medium">
              View all →
            </Link>
          </div>
          <div className="space-y-1">
            {recentActivity.length === 0
              ? <p className="text-sm text-muted-foreground py-4">No recent activity.</p>
              : recentActivity.map(item => (
                <Link
                  key={item.id}
                  to="?tab=pipeline"
                  className="group flex items-center gap-3 rounded-lg px-2 py-2 -mx-2 hover:bg-secondary/60 transition-colors"
                >
                  <div className={cn('w-2 h-2 rounded-full shrink-0', STAGE_COLORS[item.pipeline_stage]?.split(' ')[0] ?? 'bg-gray-400')} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate group-hover:text-primary transition-colors">{item.name}</p>
                    <p className="text-xs text-muted-foreground">{item.founder_name} · {STATUS_LABELS[item.pipeline_status] ?? item.pipeline_status}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium', STAGE_COLORS[item.pipeline_stage])}>
                      S{item.pipeline_stage}
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-muted-foreground/0 group-hover:text-muted-foreground transition-colors" />
                  </div>
                </Link>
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
  const [searchParams] = useSearchParams();
  const [items, setItems] = useState<PipelineItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState(searchParams.get('stage') ?? 'all');
  const [graduating, setGraduating] = useState(false);
  const [viewItem, setViewItem] = useState<PipelineItem | null>(null);
  const [togglingInvestment, setTogglingInvestment] = useState(false);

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

  const handleGraduate = async (item: PipelineItem) => {
    setGraduating(true);
    try {
      await coordinatorService.graduateStartup(item.id);
      setViewItem(null);
      await load();
    } catch {
      // silently fail
    } finally {
      setGraduating(false);
    }
  };

  const filtered = items.filter(i => {
    const q = search.toLowerCase();
    return (
      i.name.toLowerCase().includes(q) ||
      i.founder_name?.toLowerCase().includes(q)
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
          {[0, 1, 2, 3, 4, 7].map(s => (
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
                      <button
                        onClick={() => setViewItem(item)}
                        className="px-3 py-1 text-xs font-medium text-primary hover:bg-primary/10 rounded-lg transition-colors"
                      >
                        View
                      </button>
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
                <div><p className="text-xs text-muted-foreground">Status</p><p className="font-medium">{STATUS_LABELS[viewItem.pipeline_status] ?? viewItem.pipeline_status}</p></div>
                <div className="col-span-2"><p className="text-xs text-muted-foreground mb-1">Application Area</p><ApplicationAreasDisplay value={viewItem.application_area} empty={viewItem.department || '—'} /></div>
                <div><p className="text-xs text-muted-foreground">Email</p><p className="font-medium text-xs break-all">{viewItem.email || '—'}</p></div>
                {viewItem.budget_requested != null && (
                  <div><p className="text-xs text-muted-foreground">Budget Requested</p><p className="font-medium">{fmt(viewItem.budget_requested)} ETB</p></div>
                )}
                {viewItem.budget_approved != null && (
                  <div><p className="text-xs text-muted-foreground">Budget Approved</p><p className="font-medium">{fmt(viewItem.budget_approved)} ETB</p></div>
                )}
                {viewItem.advisor_name && (
                  <div><p className="text-xs text-muted-foreground">Advisor</p><p className="font-medium">{viewItem.advisor_name}</p></div>
                )}
              </div>
              {viewItem.notes && (
                <p className="text-xs text-muted-foreground bg-secondary rounded-lg p-3 italic">"{viewItem.notes}"</p>
              )}
              {viewItem.record_type === 'startup' && viewItem.pipeline_stage === 4 && (
                <button
                  onClick={() => handleGraduate(viewItem)}
                  disabled={graduating}
                  className="w-full py-2.5 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {graduating ? <Loader2 className="w-4 h-4 animate-spin" /> : <GraduationCap className="w-4 h-4" />}
                  Graduate Startup
                </button>
              )}
              {viewItem.record_type === 'startup' && viewItem.pipeline_stage >= 4 && (
                <button
                  onClick={async () => {
                    setTogglingInvestment(true);
                    try {
                      const result = await toggleSeekingInvestment(viewItem.id, !viewItem.seeking_investment);
                      setViewItem(prev => prev ? { ...prev, seeking_investment: result.seeking_investment } : null);
                      setItems(prev => prev.map(i => i.id === viewItem.id ? { ...i, seeking_investment: result.seeking_investment } : i));
                    } catch { /* ignore */ }
                    finally { setTogglingInvestment(false); }
                  }}
                  disabled={togglingInvestment}
                  className={cn(
                    'w-full py-2.5 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 flex items-center justify-center gap-2 border',
                    viewItem.seeking_investment
                      ? 'border-teal-600 text-teal-600 hover:bg-teal-50'
                      : 'border-border text-muted-foreground hover:bg-secondary'
                  )}
                >
                  {togglingInvestment ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  {viewItem.seeking_investment ? '✓ Seeking Investment (click to disable)' : 'Mark as Seeking Investment'}
                </button>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ── Competitions Tab ──────────────────────────────────────────────────────────

// Shape of the eligibility error returned by the backend when force=false
interface EligibilityError {
  avg_score: number | null;
  passing_mark: number | null;
  periods_evaluated: number;
  cycle_label: string | null;
}

function CompetitionsTab() {
  const [comps, setComps] = useState<Competition[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ name: '', description: '', date: '', max_winners: '3', grant_limit: '500000', incubation_duration_months: '6' });
  const [winnerModal, setWinnerModal] = useState<Competition | null>(null);
  const [selectedWinners, setSelectedWinners] = useState<string[]>([]);
  const [submittingWinners, setSubmittingWinners] = useState(false);
  const [editingLimitId, setEditingLimitId] = useState<string | null>(null);
  const [limitInput, setLimitInput] = useState('');
  const [savingLimitId, setSavingLimitId] = useState<string | null>(null);
  const [limitError, setLimitError] = useState('');

  // Edit competition modal
  const [editModal, setEditModal] = useState<Competition | null>(null);
  const [editForm, setEditForm] = useState({ name: '', description: '', date: '', max_winners: '3', incubation_duration_months: '6' });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  // Delete confirmation modal
  const [deleteModal, setDeleteModal] = useState<Competition | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Add-participants modal state
  const [participantModal, setParticipantModal]         = useState<Competition | null>(null);
  const [allStartups, setAllStartups]                   = useState<PipelineItem[]>([]);
  const [eligibilityMap, setEligibilityMap]             = useState<Record<string, CycleEligibilityRow>>({});
  const [loadingParticipants, setLoadingParticipants]   = useState(false);
  const [addingId, setAddingId]                         = useState<string | null>(null);
  // When backend returns 422: store the payload to retry with force=true
  const [overrideWarning, setOverrideWarning]           = useState<{ startup: PipelineItem; err: EligibilityError } | null>(null);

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
        grant_limit: parseFloat(form.grant_limit) || 500000,
        incubation_duration_months: parseInt(form.incubation_duration_months) || 6,
      });
      setForm({ name: '', description: '', date: '', max_winners: '3', grant_limit: '500000', incubation_duration_months: '6' });
      setShowCreate(false);
      await load();
    } catch {
      // user-visible via retry
    } finally {
      setCreating(false);
    }
  };

  const startEditLimit = (c: Competition) => {
    setEditingLimitId(c.id);
    setLimitInput(String(c.grant_limit));
    setLimitError('');
  };

  const handleSaveLimit = async (compId: string) => {
    const val = parseFloat(limitInput);
    if (isNaN(val) || val <= 0) { setLimitError('Enter a valid positive amount.'); return; }
    setSavingLimitId(compId);
    setLimitError('');
    try {
      const updated = await coordinatorService.setCompetitionGrantLimit(compId, val);
      setComps(prev => prev.map(c => c.id === compId ? { ...c, grant_limit: updated.grant_limit } : c));
      setEditingLimitId(null);
    } catch (e: unknown) {
      setLimitError((e as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message || 'Failed to save limit.');
    } finally {
      setSavingLimitId(null);
    }
  };

  const openEditModal = (c: Competition) => {
    setEditModal(c);
    setEditForm({
      name: c.name,
      description: c.description ?? '',
      date: c.date.slice(0, 10),
      max_winners: String(c.max_winners),
      incubation_duration_months: String(c.incubation_duration_months ?? 6),
    });
    setSaveError('');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editModal) return;
    setSaving(true);
    setSaveError('');
    try {
      const updated = await coordinatorService.updateCompetition(editModal.id, {
        name: editForm.name,
        description: editForm.description || undefined,
        date: editForm.date,
        max_winners: parseInt(editForm.max_winners) || 3,
        incubation_duration_months: parseInt(editForm.incubation_duration_months) || 6,
      });
      setComps(prev => prev.map(c => c.id === updated.id ? { ...c, ...updated } : c));
      setEditModal(null);
    } catch (e: unknown) {
      setSaveError((e as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message || 'Failed to save changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteModal) return;
    setDeleting(true);
    try {
      await coordinatorService.deleteCompetition(deleteModal.id);
      setComps(prev => prev.filter(c => c.id !== deleteModal.id));
      setDeleteModal(null);
    } catch {
      // silently fail — competition likely has participants
    } finally {
      setDeleting(false);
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

  // ── Participant modal ─────────────────────────────────────────────────────
  const openParticipantModal = async (comp: Competition) => {
    setParticipantModal(comp);
    setOverrideWarning(null);
    setLoadingParticipants(true);
    try {
      // All prototyping/competition stage startups
      const pipelineRes = await coordinatorService.getPipeline();
      const stage23 = pipelineRes.filter(s =>
        s.record_type === 'startup' && (s.pipeline_stage === 2 || s.pipeline_stage === 3)
      );
      setAllStartups(stage23);

      // Best cycle eligibility per startup (latest cycle)
      const cyclesRes = await listCycles('prototyping');
      const latestCycle = cyclesRes.data[0] ?? null;
      if (latestCycle) {
        const eligRes = await getCycleEligibility(latestCycle.id);
        const map: Record<string, CycleEligibilityRow> = {};
        for (const row of eligRes.data.eligibility) map[row.startup_id] = row;
        setEligibilityMap(map);
      } else {
        setEligibilityMap({});
      }
    } catch {
      setAllStartups([]);
    } finally {
      setLoadingParticipants(false);
    }
  };

  const handleAddParticipant = async (startup: PipelineItem, force = false) => {
    if (!participantModal) return;
    setAddingId(startup.id);
    try {
      await coordinatorService.addParticipant(participantModal.id, startup.id, force);
      setOverrideWarning(null);
      await load();
      // Refresh the competition in view so participant count updates
      setComps(prev => prev.map(c =>
        c.id === participantModal.id
          ? { ...c, participant_count: c.participant_count + 1, participants: [...c.participants, { competition_id: c.id, startup_id: startup.id, startup_name: startup.name, founder_name: startup.founder_name, is_winner: false }] }
          : c
      ));
    } catch (err: unknown) {
      const apiErr = (err as { response?: { data?: { error?: { code?: string; avg_score?: number | null; passing_mark?: number | null; periods_evaluated?: number; cycle_label?: string | null } } } })?.response?.data?.error;
      if (apiErr?.code === 'ELIGIBILITY_FAILED') {
        setOverrideWarning({
          startup,
          err: {
            avg_score:        apiErr.avg_score ?? null,
            passing_mark:     apiErr.passing_mark ?? null,
            periods_evaluated: apiErr.periods_evaluated ?? 0,
            cycle_label:      apiErr.cycle_label ?? null,
          },
        });
      }
    } finally {
      setAddingId(null);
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
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Budget Limit per Winner (ETB) *</label>
                <input
                  required
                  type="number"
                  min={1}
                  value={form.grant_limit}
                  onChange={e => setForm(f => ({ ...f, grant_limit: e.target.value }))}
                  className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:ring-2 focus:ring-primary"
                  placeholder="e.g. 500000"
                />
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Incubation Duration (months) *</label>
                <input
                  required
                  type="number"
                  min={1}
                  max={120}
                  value={form.incubation_duration_months}
                  onChange={e => setForm(f => ({ ...f, incubation_duration_months: e.target.value }))}
                  className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:ring-2 focus:ring-primary"
                  placeholder="e.g. 6"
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
                <div className="flex items-center gap-1 shrink-0">
                  <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium', compStatusStyle[c.status])}>
                    {c.status}
                  </span>
                  {!c.winners_selected && (
                    <>
                      <button
                        onClick={() => openEditModal(c)}
                        title="Edit competition"
                        className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
                      >
                        <Settings2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setDeleteModal(c)}
                        title="Delete competition"
                        className="p-1.5 rounded-lg text-muted-foreground hover:text-red-500 hover:bg-red-50 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
              {c.description && <p className="text-xs text-muted-foreground mb-3">{c.description}</p>}
              <div className="grid grid-cols-4 gap-2 text-center mb-4">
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
                <div className="bg-secondary rounded-lg py-2">
                  <p className="text-base font-bold text-foreground">{c.incubation_duration_months ?? 6}</p>
                  <p className="text-[10px] text-muted-foreground uppercase">Incub. Mo.</p>
                </div>
              </div>

              {/* Budget limit row */}
              <div className="mb-3 border border-border rounded-lg px-3 py-2">
                {editingLimitId === c.id ? (
                  <div className="space-y-1.5">
                    <p className="text-[10px] font-semibold text-muted-foreground uppercase">Budget Limit per Winner</p>
                    {limitError && <p className="text-xs text-red-500">{limitError}</p>}
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={1}
                        value={limitInput}
                        onChange={e => setLimitInput(e.target.value)}
                        autoFocus
                        className="flex-1 px-2 py-1 border border-border rounded text-sm bg-card focus:ring-2 focus:ring-primary"
                        placeholder="ETB"
                      />
                      <button
                        onClick={() => handleSaveLimit(c.id)}
                        disabled={savingLimitId === c.id}
                        className="flex items-center gap-1 px-2 py-1 bg-primary text-primary-foreground rounded text-xs font-semibold disabled:opacity-50"
                      >
                        {savingLimitId === c.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                        Save
                      </button>
                      <button onClick={() => { setEditingLimitId(null); setLimitError(''); }} className="px-2 py-1 border border-border rounded text-xs hover:bg-muted">
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[10px] font-semibold text-muted-foreground uppercase">Budget Limit per Winner</p>
                      <p className="text-sm font-bold text-foreground">{Number(c.grant_limit).toLocaleString()} ETB</p>
                    </div>
                    <button
                      onClick={() => startEditLimit(c)}
                      className="flex items-center gap-1 text-xs px-2 py-1 border border-border rounded hover:bg-muted transition"
                    >
                      <CalendarClock className="w-3 h-3" /> Edit
                    </button>
                  </div>
                )}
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
                {!c.winners_selected && (
                  <button
                    onClick={() => openParticipantModal(c)}
                    className="flex-1 py-2 text-xs border border-border rounded-lg hover:bg-secondary transition-colors flex items-center justify-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> Add Participants
                  </button>
                )}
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

      {/* ── Add Participants Modal ────────────────────────────────────────── */}
      <AnimatePresence>
        {participantModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
            onClick={() => { setParticipantModal(null); setOverrideWarning(null); }}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={e => e.stopPropagation()}
              className="bg-card rounded-2xl border border-border shadow-2xl w-full max-w-lg p-6 space-y-4 max-h-[85vh] flex flex-col"
            >
              <div className="flex items-center justify-between shrink-0">
                <div>
                  <h3 className="font-bold text-foreground">Add Participants</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">{participantModal.name}</p>
                </div>
                <button onClick={() => { setParticipantModal(null); setOverrideWarning(null); }}>
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Eligibility override warning */}
              {overrideWarning && (
                <div className="shrink-0 bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-2">
                  <p className="text-sm font-bold text-amber-800 flex items-center gap-2">
                    <AlertCircle size={15} /> Evaluation Threshold Not Met
                  </p>
                  <p className="text-xs text-amber-700">
                    <strong>{overrideWarning.startup.name}</strong> scored{' '}
                    <strong>{overrideWarning.err.avg_score !== null ? overrideWarning.err.avg_score.toFixed(2) : 'N/A'}/5</strong>{' '}
                    in <em>{overrideWarning.err.cycle_label ?? 'the evaluation cycle'}</em>.
                    The required passing mark is <strong>{overrideWarning.err.passing_mark?.toFixed(1)}/5</strong>{' '}
                    ({overrideWarning.err.periods_evaluated} period{overrideWarning.err.periods_evaluated !== 1 ? 's' : ''} evaluated).
                  </p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setOverrideWarning(null)}
                      className="flex-1 py-1.5 text-xs border border-border rounded-lg hover:bg-muted transition"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={() => handleAddParticipant(overrideWarning.startup, true)}
                      disabled={addingId === overrideWarning.startup.id}
                      className="flex-1 py-1.5 text-xs bg-amber-600 text-white rounded-lg hover:bg-amber-700 disabled:opacity-50 flex items-center justify-center gap-1 transition"
                    >
                      {addingId === overrideWarning.startup.id && <Loader2 size={12} className="animate-spin" />}
                      Add Anyway
                    </button>
                  </div>
                </div>
              )}

              <div className="flex-1 overflow-y-auto space-y-2 min-h-0">
                {loadingParticipants ? (
                  <div className="flex justify-center py-10">
                    <Loader2 size={20} className="animate-spin text-muted-foreground" />
                  </div>
                ) : allStartups.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-10">
                    No startups at the prototyping or competition stage.
                  </p>
                ) : (
                  allStartups.map(startup => {
                    const alreadyAdded = participantModal.participants.some(p => p.startup_id === startup.id);
                    const elig = eligibilityMap[startup.id];
                    const isElig = elig ? elig.is_eligible : Object.keys(eligibilityMap).length === 0;
                    const avgScore = elig?.avg_score ?? null;
                    const mark = elig?.passing_mark;

                    return (
                      <div
                        key={startup.id}
                        className={cn(
                          'flex items-center justify-between gap-3 p-3 rounded-xl border transition-colors',
                          alreadyAdded ? 'border-green-200 bg-green-50/50' : 'border-border hover:bg-secondary/30'
                        )}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-sm font-semibold text-foreground truncate">{startup.name}</p>
                            {elig ? (
                              isElig ? (
                                <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 bg-green-50 text-green-700 border border-green-200 rounded-full font-bold shrink-0">
                                  <CheckCircle2 size={9} /> {avgScore?.toFixed(1)}/{mark?.toFixed(1)}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 bg-red-50 text-red-600 border border-red-200 rounded-full font-bold shrink-0">
                                  <AlertCircle size={9} /> {avgScore !== null ? `${avgScore.toFixed(1)}/${mark?.toFixed(1)}` : 'No score'}
                                </span>
                              )
                            ) : (
                              <span className="text-[10px] px-1.5 py-0.5 bg-secondary text-muted-foreground border border-border rounded-full shrink-0">
                                No cycle
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground truncate">{startup.founder_name}</p>
                        </div>
                        {alreadyAdded ? (
                          <span className="text-xs text-green-600 font-bold shrink-0 flex items-center gap-1">
                            <CheckCircle2 size={12} /> Added
                          </span>
                        ) : (
                          <button
                            onClick={() => handleAddParticipant(startup)}
                            disabled={addingId === startup.id}
                            className="shrink-0 px-3 py-1.5 text-xs bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50 flex items-center gap-1 transition"
                          >
                            {addingId === startup.id
                              ? <Loader2 size={12} className="animate-spin" />
                              : <Plus size={12} />}
                            Add
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Edit Competition Modal ──────────────────────────────────────── */}
      <AnimatePresence>
        {editModal && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
            onClick={() => setEditModal(null)}
          >
            <motion.form
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              onClick={e => e.stopPropagation()}
              onSubmit={handleSaveEdit}
              className="bg-card rounded-2xl border border-border shadow-2xl w-full max-w-md p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-foreground">Edit Competition</h3>
                <button type="button" onClick={() => setEditModal(null)} className="p-1 hover:bg-secondary rounded-lg">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Name *</label>
                  <input
                    required
                    value={editForm.name}
                    onChange={e => setEditForm(f => ({ ...f, name: e.target.value }))}
                    className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:ring-2 focus:ring-primary bg-background"
                  />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Description</label>
                  <input
                    value={editForm.description}
                    onChange={e => setEditForm(f => ({ ...f, description: e.target.value }))}
                    className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:ring-2 focus:ring-primary bg-background"
                    placeholder="Optional"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-muted-foreground mb-1 block">Date *</label>
                    <input
                      required
                      type="date"
                      value={editForm.date}
                      onChange={e => setEditForm(f => ({ ...f, date: e.target.value }))}
                      className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:ring-2 focus:ring-primary bg-background"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground mb-1 block">Max Winners</label>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={editForm.max_winners}
                      onChange={e => setEditForm(f => ({ ...f, max_winners: e.target.value }))}
                      className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:ring-2 focus:ring-primary bg-background"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="text-xs text-muted-foreground mb-1 block">Incubation Duration (months)</label>
                    <input
                      type="number"
                      min={1}
                      max={120}
                      value={editForm.incubation_duration_months}
                      onChange={e => setEditForm(f => ({ ...f, incubation_duration_months: e.target.value }))}
                      className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:ring-2 focus:ring-primary bg-background"
                    />
                  </div>
                </div>
              </div>

              {saveError && <p className="text-xs text-red-500">{saveError}</p>}

              <div className="flex gap-2 justify-end pt-1">
                <button type="button" onClick={() => setEditModal(null)}
                  className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-secondary transition-colors">
                  Cancel
                </button>
                <button type="submit" disabled={saving}
                  className="px-4 py-2 text-sm bg-primary text-white rounded-lg hover:bg-primary/90 disabled:opacity-50 flex items-center gap-2 transition-colors">
                  {saving && <Loader2 className="w-3 h-3 animate-spin" />}
                  Save Changes
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Delete Confirmation Modal ───────────────────────────────────── */}
      <AnimatePresence>
        {deleteModal && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
            onClick={() => setDeleteModal(null)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              onClick={e => e.stopPropagation()}
              className="bg-card rounded-2xl border border-border shadow-2xl w-full max-w-sm p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-foreground">Delete Competition</h3>
                <button onClick={() => setDeleteModal(null)} className="p-1 hover:bg-secondary rounded-lg">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-sm text-muted-foreground">
                Are you sure you want to delete <strong className="text-foreground">"{deleteModal.name}"</strong>?
                This will also remove all participants. This action cannot be undone.
              </p>
              <div className="flex gap-2 justify-end">
                <button onClick={() => setDeleteModal(null)}
                  className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-secondary transition-colors">
                  Cancel
                </button>
                <button onClick={handleDelete} disabled={deleting}
                  className="px-4 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 flex items-center gap-2 transition-colors">
                  {deleting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
                  Delete
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ── Advisors Tab ──────────────────────────────────────────────────────────────

function AdvisorsTab() {
  const [advisors, setAdvisors] = useState<AdvisorWithStartups[]>([]);
  const [pipeline, setPipeline] = useState<PipelineItem[]>([]);
  const [helpRequests, setHelpRequests] = useState<AdvisorAssignmentRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [assigning, setAssigning] = useState<string | null>(null);
  const [dismissing, setDismissing] = useState<string | null>(null);
  const [expandedRequest, setExpandedRequest] = useState<string | null>(null);
  // track which request is being fulfilled via assign so we can pass request_id
  const [assigningForRequest, setAssigningForRequest] = useState<AdvisorAssignmentRequest | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [adv, pipe, reqs] = await Promise.all([
        coordinatorService.getAdvisors(),
        coordinatorService.getPipeline(),
        coordinatorService.getAdvisorAssignmentRequests('pending'),
      ]);
      setAdvisors(adv);
      setPipeline(pipe);
      setHelpRequests(reqs);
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

  const handleAssign = async (advisorId: string, startupId: string, requestId?: string) => {
    if (!startupId) return;
    setAssigning(advisorId);
    try {
      await coordinatorService.assignAdvisor(startupId, advisorId, requestId);
      setAssigningForRequest(null);
      await load();
    } catch {
      // silently fail
    } finally {
      setAssigning(null);
    }
  };

  const handleDismiss = async (reqId: string) => {
    setDismissing(reqId);
    try {
      await coordinatorService.dismissAdvisorAssignmentRequest(reqId);
      setHelpRequests(prev => prev.filter(r => r.id !== reqId));
    } finally {
      setDismissing(null);
    }
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">

      {error && <ErrorBanner message={error} onRetry={load} />}

      {/* ── Help Requests Section ── */}
      {!loading && helpRequests.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-amber-500" />
            <h3 className="text-sm font-bold text-foreground">Innovators Requesting Advisor Help</h3>
            <span className="text-xs px-2 py-0.5 bg-amber-100 text-amber-700 rounded-full font-bold">
              {helpRequests.length}
            </span>
          </div>

          {helpRequests.map(req => (
            <motion.div key={req.id} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }}
              className="bg-amber-50 border border-amber-200 rounded-2xl overflow-hidden">
              <div className="p-4">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 bg-amber-100 rounded-xl flex items-center justify-center text-amber-700 font-bold text-xs shrink-0">
                    {req.innovator_name.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-bold text-foreground">{req.startup_name}</p>
                      <span className={cn('text-[10px] px-2 py-0.5 rounded-full font-bold uppercase',
                        STAGE_COLORS[req.pipeline_stage] || 'bg-secondary text-muted-foreground')}>
                        Stage {req.pipeline_stage}
                      </span>
                      {req.rejection_count > 0 && (
                        <span className="text-[10px] px-2 py-0.5 bg-red-100 text-red-700 rounded-full font-bold">
                          {req.rejection_count} rejection{req.rejection_count !== 1 ? 's' : ''}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">{req.innovator_name} · {req.innovator_email}</p>
                    {req.message && (
                      <p className="mt-1.5 text-xs text-amber-800 italic bg-amber-100/60 px-3 py-2 rounded-lg">
                        "{req.message}"
                      </p>
                    )}
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    {req.connection_history && req.connection_history.length > 0 && (
                      <button
                        onClick={() => setExpandedRequest(expandedRequest === req.id ? null : req.id)}
                        className="p-1.5 hover:bg-amber-100 rounded-lg transition text-amber-600">
                        {expandedRequest === req.id ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>
                    )}
                  </div>
                </div>

                {/* Rejection history */}
                {expandedRequest === req.id && req.connection_history && (
                  <div className="mt-3 pl-12 space-y-1">
                    <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide mb-1">Advisor History</p>
                    {req.connection_history.map((h, i) => (
                      <div key={i} className="flex items-center gap-2 text-xs">
                        <span className={cn('w-1.5 h-1.5 rounded-full shrink-0',
                          h.status === 'accepted' ? 'bg-green-500' :
                          h.status === 'declined' ? 'bg-red-500' : 'bg-amber-400')} />
                        <span className="text-foreground">{h.advisor_name}</span>
                        <span className={cn('ml-auto text-[10px] font-medium',
                          h.status === 'declined' ? 'text-red-600' :
                          h.status === 'pending' ? 'text-amber-600' : 'text-green-600')}>
                          {h.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="mt-3 pt-3 border-t border-amber-200 flex items-center gap-2">
                  <MessageSquare className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <p className="text-xs text-amber-700 flex-1">Assign an advisor to this startup:</p>
                  <button
                    onClick={() => setAssigningForRequest(assigningForRequest?.id === req.id ? null : req)}
                    className="text-xs px-3 py-1.5 bg-primary text-primary-foreground rounded-lg font-semibold hover:opacity-90 transition">
                    Assign Advisor
                  </button>
                  <button
                    onClick={() => handleDismiss(req.id)}
                    disabled={dismissing === req.id}
                    className="text-xs px-3 py-1.5 border border-amber-300 text-amber-700 rounded-lg font-semibold hover:bg-amber-100 transition disabled:opacity-50">
                    {dismissing === req.id ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Dismiss'}
                  </button>
                </div>

                {/* Inline assign panel for this specific request */}
                {assigningForRequest?.id === req.id && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}
                    className="mt-3 pt-3 border-t border-amber-200">
                    <p className="text-xs font-semibold text-foreground mb-2">Select an advisor for "{req.startup_name}":</p>
                    <div className="flex gap-2">
                      <select id={`req-assign-${req.id}`}
                        className="flex-1 px-3 py-2 border border-border rounded-lg text-xs focus:ring-2 focus:ring-primary bg-background"
                        defaultValue="">
                        <option value="" disabled>Select advisor…</option>
                        {advisors.map(a => (
                          <option key={a.id} value={a.id}>
                            {a.full_name} ({a.assigned_startups} startup{a.assigned_startups !== 1 ? 's' : ''})
                          </option>
                        ))}
                      </select>
                      <button
                        disabled={!!assigning}
                        onClick={() => {
                          const sel = document.getElementById(`req-assign-${req.id}`) as HTMLSelectElement;
                          if (sel?.value) handleAssign(sel.value, req.startup_id, req.id);
                        }}
                        className="px-3 py-2 text-xs bg-primary text-white rounded-lg hover:opacity-90 disabled:opacity-50 flex items-center gap-1 shrink-0">
                        {assigning ? <Loader2 className="w-3 h-3 animate-spin" /> : <UserCheck className="w-3 h-3" />}
                        Assign
                      </button>
                    </div>
                  </motion.div>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* ── Advisors Grid ── */}
      {loading ? <LoadingSpinner /> : (
        <>
          {helpRequests.length > 0 && (
            <div className="flex items-center gap-2 pt-2">
              <div className="h-px flex-1 bg-border" />
              <span className="text-xs text-muted-foreground font-medium">All Advisors</span>
              <div className="h-px flex-1 bg-border" />
            </div>
          )}
          {advisors.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-8 bg-card rounded-xl border border-border">
              No advisors registered in the system yet.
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

// ── Application Window Tab ────────────────────────────────────────────────────

const SECTION_LABELS: Record<number, string> = {
  1: 'Applicant Details',
  2: 'Innovation Summary',
  3: 'Project Objectives',
  4: 'Application Area',
  5: 'Timeline & Resources',
};

function FormBuilder({
  config,
  onChange,
  saving,
  onSave,
  hasWindow,
  saveLabel = 'Save Changes',
  onBack,
}: {
  config: ApplicantFormConfig;
  onChange: (c: ApplicantFormConfig) => void;
  saving: boolean;
  onSave: () => void;
  hasWindow: boolean;
  saveLabel?: string;
  onBack?: () => void;
}) {
  const [activeTab, setActiveTab] = useState<'student' | 'staff'>('student');
  const [addingTo, setAddingTo] = useState<{ tab: 'student' | 'staff'; section: number } | null>(null);
  const [customLabel, setCustomLabel] = useState('');
  const [customType, setCustomType] = useState<'text' | 'textarea'>('text');

  const fields = config[activeTab];

  const toggle = (key: string, prop: 'enabled' | 'required') => {
    const updated = fields.map(f => {
      if (f.key !== key) return f;
      if (prop === 'enabled' && f.locked_enabled) return f;
      if (prop === 'required' && f.locked_required) return f;
      const next = { ...f, [prop]: !f[prop] };
      if (prop === 'enabled' && !next.enabled) next.required = false;
      return next;
    });
    onChange({ ...config, [activeTab]: updated });
  };

  const removeCustom = (key: string) => {
    onChange({ ...config, [activeTab]: fields.filter(f => f.key !== key) });
  };

  const addCustomField = () => {
    if (!customLabel.trim() || !addingTo) return;
    const key = `custom_${Date.now()}`;
    const newField: FieldConfig = {
      key,
      label: customLabel.trim(),
      type: customType,
      section: addingTo.section,
      enabled: true,
      required: false,
      is_custom: true,
    };
    onChange({ ...config, [activeTab]: [...fields, newField] });
    setCustomLabel('');
    setCustomType('text');
    setAddingTo(null);
  };

  const sections = [1, 2, 3, 4, 5];

  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-border">
        <div className="flex items-center gap-2">
          <Settings2 className="w-4 h-4 text-primary" />
          <p className="text-sm font-semibold text-foreground">Form Configuration</p>
          {!hasWindow && (
            <span className="text-[10px] bg-amber-100 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-full font-medium">
              Saved with next window
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {onBack && (
            <button
              onClick={onBack}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 border border-border rounded-lg hover:bg-secondary transition-colors"
            >
              <ChevronRight className="w-3 h-3 rotate-180" /> Back
            </button>
          )}
          <button
            onClick={onSave}
            disabled={saving || !hasWindow}
            title={!hasWindow ? 'Create a window first to save the config' : undefined}
            className="flex items-center gap-1.5 text-xs px-3 py-1.5 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
            {saveLabel}
          </button>
        </div>
      </div>

      {/* Applicant type tabs */}
      <div className="flex border-b border-border">
        {(['student', 'staff'] as const).map(t => (
          <button
            key={t}
            onClick={() => setActiveTab(t)}
            className={cn(
              'flex-1 py-2.5 text-xs font-semibold uppercase tracking-wide transition-colors',
              activeTab === t
                ? 'bg-primary/10 text-primary border-b-2 border-primary'
                : 'text-muted-foreground hover:text-foreground hover:bg-secondary/50'
            )}
          >
            {t === 'student' ? 'Student Form' : 'Staff Form'}
          </button>
        ))}
      </div>

      {/* Field list grouped by section */}
      <div className="divide-y divide-border">
        {sections.map(sec => {
          const sectionFields = fields.filter(f => f.section === sec);
          return (
            <div key={sec} className="p-4 space-y-2">
              <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-3">
                Section {sec} — {SECTION_LABELS[sec]}
              </p>

              {sectionFields.map(f => (
                <div
                  key={f.key}
                  className={cn(
                    'flex items-center gap-3 px-3 py-2 rounded-lg border transition-colors',
                    f.enabled ? 'border-border bg-background' : 'border-border/50 bg-secondary/20 opacity-60'
                  )}
                >
                  {/* Enabled toggle */}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={f.enabled}
                    onClick={() => toggle(f.key, 'enabled')}
                    disabled={f.locked_enabled}
                    title={f.locked_enabled ? 'This field cannot be removed' : f.enabled ? 'Disable field' : 'Enable field'}
                    className={cn(
                      'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none',
                      f.enabled ? 'bg-primary' : 'bg-muted',
                      f.locked_enabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
                    )}
                  >
                    <span
                      className={cn(
                        'pointer-events-none block h-4 w-4 rounded-full bg-white shadow-sm ring-0 transition-transform',
                        f.enabled ? 'translate-x-4' : 'translate-x-0'
                      )}
                    />
                  </button>

                  {/* Label */}
                  <span className="flex-1 text-sm text-foreground flex items-center gap-1.5">
                    {f.label}
                    {f.locked_enabled && <span title="Cannot be removed"><Lock className="w-3 h-3 text-muted-foreground" /></span>}
                    {f.is_custom && (
                      <span className="text-[9px] bg-blue-100 text-blue-600 px-1.5 py-0.5 rounded font-semibold uppercase">custom</span>
                    )}
                  </span>

                  {/* Required checkbox */}
                  <label className={cn(
                    'flex items-center gap-1.5 text-xs cursor-pointer shrink-0',
                    !f.enabled ? 'opacity-30 pointer-events-none' : 'text-muted-foreground'
                  )}>
                    <input
                      type="checkbox"
                      checked={f.required}
                      disabled={!f.enabled || f.locked_required}
                      onChange={() => toggle(f.key, 'required')}
                      className="accent-primary w-3.5 h-3.5"
                    />
                    Required
                  </label>

                  {/* Remove custom field */}
                  {f.is_custom && (
                    <button
                      onClick={() => removeCustom(f.key)}
                      className="p-1 text-muted-foreground hover:text-red-500 hover:bg-red-50 rounded transition-colors shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}

              {/* Add custom field inline */}
              {addingTo?.tab === activeTab && addingTo?.section === sec ? (
                <div className="flex items-center gap-2 mt-2 pl-1">
                  <input
                    autoFocus
                    className="flex-1 px-3 py-1.5 text-xs border border-border rounded-lg bg-card focus:ring-2 focus:ring-primary"
                    placeholder="Field label..."
                    value={customLabel}
                    onChange={e => setCustomLabel(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') addCustomField(); if (e.key === 'Escape') setAddingTo(null); }}
                  />
                  <select
                    value={customType}
                    onChange={e => setCustomType(e.target.value as 'text' | 'textarea')}
                    className="px-2 py-1.5 text-xs border border-border rounded-lg bg-card"
                  >
                    <option value="text">Short text</option>
                    <option value="textarea">Long text</option>
                  </select>
                  <button onClick={addCustomField} className="px-3 py-1.5 text-xs bg-primary text-primary-foreground rounded-lg hover:bg-primary/90">Add</button>
                  <button onClick={() => setAddingTo(null)} className="px-3 py-1.5 text-xs border border-border rounded-lg hover:bg-secondary">Cancel</button>
                </div>
              ) : (
                <button
                  onClick={() => { setAddingTo({ tab: activeTab, section: sec }); setCustomLabel(''); }}
                  className="flex items-center gap-1.5 text-xs text-primary hover:underline mt-1 pl-1"
                >
                  <Plus className="w-3 h-3" /> Add custom field
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

type WindowMode = 'view' | 'create' | 'form-step' | 'edit-form';

function ApplicationWindowTab() {
  const [win, setWin] = useState<ApplicationWindow | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [error, setError] = useState('');
  const [mode, setMode] = useState<WindowMode>('view');
  const [openDate, setOpenDate] = useState('');
  const [closeDate, setCloseDate] = useState('');
  const [maxProjects, setMaxProjects] = useState('');
  const [passingMark, setPassingMark] = useState('50');
  const [numEvaluators, setNumEvaluators] = useState('3');
  const [showExtend, setShowExtend] = useState(false);
  const [extendDate, setExtendDate] = useState('');
  const [extendError, setExtendError] = useState('');
  const [formConfig, setFormConfig] = useState<ApplicantFormConfig>({
    student: DEFAULT_STUDENT_FIELDS,
    staff: DEFAULT_STAFF_FIELDS,
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getApplicationWindow();
      setWin(res.data);
      if (res.data) {
        setFormConfig({
          student: res.data.student_form_config ?? DEFAULT_STUDENT_FIELDS,
          staff:   res.data.staff_form_config   ?? DEFAULT_STAFF_FIELDS,
        });
      }
    } catch {
      setError('Failed to load application window.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const resetCreateForm = () => {
    setOpenDate(''); setCloseDate(''); setMaxProjects('');
    setPassingMark('50'); setNumEvaluators('3'); setError('');
  };

  const handleGoCreate = () => { resetCreateForm(); setMode('create'); };
  const handleBack = () => { setError(''); setMode('view'); };

  const handleAdvanceToFormStep = () => {
    if (!openDate) { setError('Open date is required.'); return; }
    const m = parseFloat(passingMark);
    if (isNaN(m) || m < 0 || m > 100) { setError('Passing mark must be between 0 and 100.'); return; }
    const e = parseInt(numEvaluators, 10);
    if (isNaN(e) || e < 1 || e > 10) { setError('Number of evaluators must be between 1 and 10.'); return; }
    setError('');
    setMode('form-step');
  };

  const handleCreate = async () => {
    setSaving(true); setError('');
    try {
      await createApplicationWindow({
        open_date: openDate,
        close_date: closeDate || undefined,
        max_projects: maxProjects ? parseInt(maxProjects) : undefined,
        passing_mark: parseFloat(passingMark),
        num_evaluators: parseInt(numEvaluators, 10),
      });
      await updateFormConfig(formConfig);
      setMode('view');
      await load();
    } catch {
      setError('Failed to create application window.');
    } finally {
      setSaving(false);
    }
  };

  const handleClose = async () => {
    setSaving(true);
    try { await closeApplicationWindow(); await load(); }
    catch { setError('Failed to close window.'); }
    finally { setSaving(false); }
  };

  const handleExtend = async () => {
    if (!extendDate) { setExtendError('New deadline is required.'); return; }
    if (win?.close_date && new Date(extendDate) <= new Date(win.close_date)) {
      setExtendError('New deadline must be later than the current deadline.'); return;
    }
    setSaving(true); setExtendError('');
    try {
      await extendApplicationWindow(extendDate);
      setExtendDate(''); setShowExtend(false); await load();
    } catch { setExtendError('Failed to extend deadline.'); }
    finally { setSaving(false); }
  };

  const handleSaveFormConfig = async () => {
    setSavingConfig(true);
    try { await updateFormConfig(formConfig); setMode('view'); await load(); }
    catch { setError('Failed to save form configuration.'); }
    finally { setSavingConfig(false); }
  };

  const isOpen = win?.is_active && new Date() >= new Date(win.open_date) &&
    (!win.close_date || new Date() <= new Date(win.close_date));
  const isFull = win?.max_projects != null && win.submission_count >= win.max_projects;

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-foreground">Application Window</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Control when innovators can submit applications and configure the form fields
          </p>
        </div>
        {mode === 'view' && !loading && (
          <button
            onClick={handleGoCreate}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-semibold hover:bg-primary/90 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Create Application Window
          </button>
        )}
        {(mode === 'create' || mode === 'form-step' || mode === 'edit-form') && (
          <button
            onClick={handleBack}
            className="flex items-center gap-2 px-3 py-1.5 border border-border rounded-lg text-sm font-medium hover:bg-secondary transition-colors"
          >
            <ChevronDown className="w-4 h-4 rotate-90" />
            Back
          </button>
        )}
      </div>

      {error && <ErrorBanner message={error} onRetry={load} />}

      {loading ? <LoadingSpinner /> : (
        <AnimatePresence mode="wait">

          {/* ── VIEW: current window status ── */}
          {mode === 'view' && (
            <motion.div key="view" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
              className="bg-card border border-border rounded-xl p-6 space-y-4 max-w-xl"
            >
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Current Window</p>
              {win ? (
                <div className="space-y-4">
                  <span className={cn(
                    'inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full',
                    isFull ? 'bg-red-100 text-red-700' : isOpen ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'
                  )}>
                    <span className={cn('w-1.5 h-1.5 rounded-full', isFull ? 'bg-red-500' : isOpen ? 'bg-green-500' : 'bg-amber-500')} />
                    {isFull ? 'Full — Submissions Capped' : isOpen ? 'Open' : 'Closed / Scheduled'}
                  </span>
                  <div className="text-sm space-y-1.5 text-muted-foreground">
                    <p><span className="font-medium text-foreground">Opens:</span> {new Date(win.open_date).toLocaleDateString('en-ET', { dateStyle: 'medium' })}</p>
                    <p><span className="font-medium text-foreground">Closes:</span> {win.close_date ? new Date(win.close_date).toLocaleDateString('en-ET', { dateStyle: 'medium' }) : 'No deadline set'}</p>
                    <p><span className="font-medium text-foreground">Cap:</span> {win.max_projects ?? 'No limit'}</p>
                    <p><span className="font-medium text-foreground">Passing Mark:</span> {win.passing_mark ?? 50}/100</p>
                    <p><span className="font-medium text-foreground">Evaluators (single area):</span> {win.num_evaluators ?? 3}</p>
                    <p><span className="font-medium text-foreground">Submissions so far:</span> {win.submission_count}</p>
                  </div>
                  {win.is_active && (
                    <div className="space-y-2 pt-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <button onClick={() => { setShowExtend(v => !v); setExtendError(''); }} disabled={saving}
                          className="flex items-center gap-2 text-xs px-3 py-1.5 bg-blue-50 text-blue-700 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors disabled:opacity-50"
                        >
                          <CalendarClock className="w-3 h-3" /> Extend Deadline
                        </button>
                        <button onClick={handleClose} disabled={saving}
                          className="flex items-center gap-2 text-xs px-3 py-1.5 bg-red-50 text-red-700 border border-red-200 rounded-lg hover:bg-red-100 transition-colors disabled:opacity-50"
                        >
                          {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : <X className="w-3 h-3" />}
                          Close Window Now
                        </button>
                        <button onClick={() => setMode('edit-form')}
                          className="flex items-center gap-2 text-xs px-3 py-1.5 bg-secondary border border-border rounded-lg hover:bg-muted transition-colors"
                        >
                          <Settings2 className="w-3 h-3" /> Edit Form Config
                        </button>
                      </div>
                      {showExtend && (
                        <div className="border border-blue-200 bg-blue-50/50 rounded-lg p-3 space-y-2">
                          <p className="text-xs font-medium text-blue-800">Set new closing deadline</p>
                          {extendError && <p className="text-xs text-red-600">{extendError}</p>}
                          <input type="datetime-local" value={extendDate}
                            min={win.close_date ? new Date(win.close_date).toISOString().slice(0, 16) : new Date().toISOString().slice(0, 16)}
                            onChange={e => setExtendDate(e.target.value)}
                            className="w-full px-3 py-2 border border-border rounded-lg text-sm bg-card focus:ring-2 focus:ring-primary"
                          />
                          <div className="flex gap-2">
                            <button onClick={handleExtend} disabled={saving || !extendDate}
                              className="flex items-center gap-1.5 text-xs px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
                            >
                              {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : <CalendarClock className="w-3 h-3" />}
                              Confirm Extension
                            </button>
                            <button onClick={() => { setShowExtend(false); setExtendDate(''); setExtendError(''); }}
                              className="text-xs px-3 py-1.5 border border-border rounded-lg hover:bg-muted transition-colors"
                            >Cancel</button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="py-6 text-center text-muted-foreground">
                  <CalendarClock className="w-10 h-10 mx-auto mb-3 opacity-30" />
                  <p className="font-semibold text-sm">No application window yet</p>
                  <p className="text-xs mt-1">Click "Create Application Window" above to open one.</p>
                </div>
              )}
            </motion.div>
          )}

          {/* ── CREATE: step 1 — window dates & settings ── */}
          {mode === 'create' && (
            <motion.div key="create" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
              className="space-y-5"
            >
              {/* Step indicator */}
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 text-xs font-medium text-primary">
                  <span className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold bg-primary text-white">1</span>
                  Window Dates & Settings
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
                <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground opacity-40">
                  <span className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold border-2 border-border bg-background">2</span>
                  Configure Form
                </div>
              </div>

              <div className="bg-card border border-border rounded-xl p-6 space-y-4 max-w-xl">
                {win && (
                  <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    Creating a new window will deactivate the current one.
                  </div>
                )}
                <div>
                  <label className="text-xs font-medium text-foreground">Open Date <span className="text-red-500">*</span></label>
                  <input type="datetime-local" value={openDate} onChange={e => setOpenDate(e.target.value)}
                    className="mt-1 w-full px-3 py-2 border border-border rounded-lg text-sm bg-card focus:ring-2 focus:ring-primary" />
                </div>
                <div>
                  <label className="text-xs font-medium text-foreground">Close Date <span className="text-muted-foreground font-normal">(optional)</span></label>
                  <input type="datetime-local" value={closeDate} onChange={e => setCloseDate(e.target.value)}
                    className="mt-1 w-full px-3 py-2 border border-border rounded-lg text-sm bg-card focus:ring-2 focus:ring-primary" />
                </div>
                <div>
                  <label className="text-xs font-medium text-foreground">Max Projects <span className="text-muted-foreground font-normal">(optional)</span></label>
                  <input type="number" min="1" value={maxProjects} onChange={e => setMaxProjects(e.target.value)}
                    placeholder="Leave blank for no cap"
                    className="mt-1 w-full px-3 py-2 border border-border rounded-lg text-sm bg-card focus:ring-2 focus:ring-primary" />
                </div>
                <div>
                  <label className="text-xs font-medium text-foreground">
                    Passing Mark <span className="text-red-500">*</span>
                    <span className="ml-1 text-muted-foreground font-normal">(0 – 100)</span>
                  </label>
                  <p className="text-xs text-muted-foreground mt-0.5">Minimum average score across all evaluators required for auto-approval.</p>
                  <input type="number" min="0" max="100" step="0.5" value={passingMark} onChange={e => setPassingMark(e.target.value)}
                    className="mt-1 w-full px-3 py-2 border border-border rounded-lg text-sm bg-card focus:ring-2 focus:ring-primary" />
                </div>
                <div>
                  <label className="text-xs font-medium text-foreground">
                    Evaluators per Project <span className="text-red-500">*</span>
                    <span className="ml-1 text-muted-foreground font-normal">(1 – 10)</span>
                  </label>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    How many mentors are assigned when a project has a <span className="font-medium">single</span> application area. For multiple areas the system assigns one least-loaded mentor per area automatically.
                  </p>
                  <input type="number" min="1" max="10" step="1" value={numEvaluators} onChange={e => setNumEvaluators(e.target.value)}
                    className="mt-1 w-full px-3 py-2 border border-border rounded-lg text-sm bg-card focus:ring-2 focus:ring-primary" />
                </div>
                <button
                  onClick={handleAdvanceToFormStep}
                  disabled={!openDate}
                  className="w-full flex items-center justify-center gap-2 py-2.5 bg-primary text-primary-foreground rounded-lg text-sm font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50"
                >
                  Next: Configure Form <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          )}

          {/* ── FORM-STEP: step 2 — form fields ── */}
          {mode === 'form-step' && (
            <motion.div key="form-step" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
              className="space-y-5"
            >
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                  <span className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold bg-primary/20 text-primary">
                    <Check className="w-3 h-3" />
                  </span>
                  Window Dates & Settings
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
                <div className="flex items-center gap-2 text-xs font-medium text-primary">
                  <span className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold border-2 border-primary bg-primary text-white">2</span>
                  Configure Form
                </div>
              </div>
              <FormBuilder
                config={formConfig}
                onChange={setFormConfig}
                saving={saving}
                onSave={handleCreate}
                hasWindow={true}
                saveLabel="Open Window & Save Form"
                onBack={() => { setMode('create'); setError(''); }}
              />
            </motion.div>
          )}

          {/* ── EDIT-FORM: edit existing form config ── */}
          {mode === 'edit-form' && (
            <motion.div key="edit-form" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
              <FormBuilder
                config={formConfig}
                onChange={setFormConfig}
                saving={savingConfig}
                onSave={handleSaveFormConfig}
                hasWindow={true}
                saveLabel="Save Form Configuration"
                onBack={() => setMode('view')}
              />
            </motion.div>
          )}

        </AnimatePresence>
      )}
    </motion.div>
  );
}

const STATUS_COLORS: Record<string, string> = {
  submitted:    'bg-blue-100 text-blue-700',
  under_review: 'bg-purple-100 text-purple-700',
  approved:     'bg-green-100 text-green-700',
  rejected:     'bg-red-100 text-red-700',
};

// ── Mentor Assignments Tab ────────────────────────────────────────────────────

function MentorAssignmentsTab() {
  const [assignments, setAssignments] = useState<MentorAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getMentorAssignments();
      setAssignments(res.data);
    } catch {
      setError('Failed to load mentor assignments.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const parseApplicationAreas = (v: string | null | undefined): string[] => {
    if (!v) return [];
    const s = String(v).trim();
    if (s.startsWith('[')) { try { const p = JSON.parse(s); if (Array.isArray(p)) return p; } catch { /* not valid JSON */ } }
    return [s];
  };

  const filtered = assignments.filter(a => {
    const q = search.toLowerCase();
    const mentorStr = (a.mentor_names ?? []).join(' ').toLowerCase();
    return a.project_title.toLowerCase().includes(q) ||
      a.applicant_name.toLowerCase().includes(q) ||
      mentorStr.includes(q);
  });

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-foreground">Mentor Assignments</h2>
          <p className="text-xs text-muted-foreground mt-0.5">Evaluators are auto-routed by application area when a project is submitted.</p>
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
                  {['Project', 'Application Areas', 'Applicant', 'Status', 'Assigned Evaluators'].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.length === 0 ? (
                  <tr><td colSpan={5} className="text-center py-10 text-sm text-muted-foreground">No applications found.</td></tr>
                ) : filtered.map(a => {
                  const areas = parseApplicationAreas(a.application_area);
                  const mentorNames = a.mentor_names ?? [];
                  return (
                    <tr key={a.application_id} className="hover:bg-secondary/50 transition-colors">
                      <td className="px-4 py-3">
                        <p className="text-sm font-medium text-foreground truncate max-w-[180px]">{a.project_title}</p>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {areas.length > 0 ? areas.map(ar => (
                            <span key={ar} className="text-[11px] px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 whitespace-nowrap">{ar}</span>
                          )) : <span className="text-xs text-muted-foreground">—</span>}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-muted-foreground whitespace-nowrap">{a.applicant_name}</td>
                      <td className="px-4 py-3">
                        <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium capitalize', STATUS_COLORS[a.application_status] ?? 'bg-gray-100 text-gray-700')}>
                          {a.application_status.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-4 py-3 min-w-[200px]">
                        {mentorNames.length > 0 ? (
                          <div className="space-y-1">
                            {mentorNames.map((name, i) => (
                              <div key={i}>
                                <span className="text-sm text-foreground font-medium">{name}</span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-amber-600 font-medium flex items-center gap-1">
                            <AlertCircle className="w-3 h-3" /> Unassigned
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </motion.div>
  );
}

// ── Eval Results Tab ──────────────────────────────────────────────────────────

function EvalResultsTab() {
  const [items, setItems] = useState<AppScoreRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [pickerOpen, setPickerOpen] = useState<string | null>(null);
  const [assigning, setAssigning] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getApplicationScoreOverview();
      setItems(res.data);
    } catch {
      setError('Failed to load evaluation results.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleAssign = async (applicationId: string, mentorId: string) => {
    setAssigning(applicationId);
    try {
      await assignJourneyMentor(applicationId, mentorId);
      await load();
    } catch (e: unknown) {
      const msg = (e as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message;
      setError(msg || 'Failed to assign journey mentor.');
    } finally {
      setAssigning(null);
      setPickerOpen(null);
    }
  };

  const filtered = items.filter(item => {
    const q = search.toLowerCase();
    const matchQ = !q ||
      item.project_title.toLowerCase().includes(q) ||
      item.applicant_name.toLowerCase().includes(q);
    const matchS = !statusFilter || item.status === statusFilter;
    return matchQ && matchS;
  });

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-foreground">Evaluation Results</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            View mentor scores per application and assign journey mentors to approved projects.
          </p>
        </div>
        <button onClick={load} className="flex items-center gap-1.5 text-xs px-3 py-2 border border-border rounded-lg hover:bg-secondary transition">
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search by project or applicant…"
            className="w-full pl-10 pr-4 py-2 border border-border rounded-lg text-sm bg-card focus:ring-2 focus:ring-primary"
          />
        </div>
        <select
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
          className="px-3 py-2 border border-border rounded-lg text-sm bg-card focus:ring-2 focus:ring-primary"
        >
          <option value="">All Statuses</option>
          <option value="submitted">Submitted</option>
          <option value="under_review">Under Review</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {error && <ErrorBanner message={error} onRetry={load} />}

      {loading ? <LoadingSpinner /> : (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-secondary border-b border-border text-[11px] font-semibold text-muted-foreground uppercase">
                <tr>
                  <th className="px-4 py-3 whitespace-nowrap">Project</th>
                  <th className="px-4 py-3 whitespace-nowrap">Applicant</th>
                  <th className="px-4 py-3 whitespace-nowrap">Status</th>
                  <th className="px-4 py-3 whitespace-nowrap">Evaluators & Scores</th>
                  <th className="px-4 py-3 text-center whitespace-nowrap">Avg Score</th>
                  <th className="px-4 py-3 text-center whitespace-nowrap">Result</th>
                  <th className="px-4 py-3 whitespace-nowrap">Journey Mentor</th>
                  <th className="px-4 py-3 whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="text-center py-12 text-sm text-muted-foreground">
                      No applications found.
                    </td>
                  </tr>
                ) : filtered.map(item => {
                  const avg = item.average_score !== null ? parseFloat(item.average_score) : null;
                  const allIn = item.total_evaluated > 0 && item.total_evaluated >= item.total_assigned;
                  const passed = allIn && avg !== null && avg >= item.passing_mark;
                  const failed = allIn && avg !== null && avg < item.passing_mark;
                  const canAssign = item.status === 'approved' && !item.journey_mentor_id && item.evaluations.length > 0;

                  return (
                    <tr key={item.application_id} className="hover:bg-secondary/40 transition-colors align-top">
                      <td className="px-4 py-3">
                        <p className="text-sm font-medium text-foreground max-w-[180px] truncate">{item.project_title}</p>
                        <p className="text-[10px] text-muted-foreground">{item.department}</p>
                      </td>

                      <td className="px-4 py-3 text-sm text-muted-foreground whitespace-nowrap">{item.applicant_name}</td>

                      <td className="px-4 py-3">
                        <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium capitalize', STATUS_COLORS[item.status] ?? 'bg-gray-100 text-gray-700')}>
                          {item.status.replace('_', ' ')}
                        </span>
                      </td>

                      <td className="px-4 py-3 min-w-[220px]">
                        {item.evaluations.length === 0 ? (
                          <span className="text-xs text-muted-foreground italic">
                            {item.total_assigned === 0 ? 'No evaluators assigned' : `0 / ${item.total_assigned} submitted`}
                          </span>
                        ) : (
                          <div className="space-y-1.5">
                            {item.evaluations.map(ev => (
                              <div key={ev.mentor_id} className="flex items-center justify-between gap-3 px-2.5 py-1.5 rounded-lg bg-muted/40 border border-border/50">
                                <span className="text-xs text-foreground font-medium truncate">{ev.mentor_name}</span>
                                <span className={cn(
                                  'text-[11px] px-2 py-0.5 rounded-md font-bold shrink-0 tabular-nums',
                                  ev.total_score >= item.passing_mark ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                                )}>
                                  {ev.total_score}/100
                                </span>
                              </div>
                            ))}
                            {item.total_assigned > item.total_evaluated && (
                              <p className="text-[10px] text-amber-600 font-medium px-1">
                                {item.total_assigned - item.total_evaluated} pending
                              </p>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3 text-center">
                        {avg !== null ? (
                          <span className={cn(
                            'text-sm font-black',
                            passed ? 'text-green-600' : failed ? 'text-red-600' : 'text-foreground'
                          )}>
                            {avg.toFixed(1)}
                            <span className="text-[10px] font-normal text-muted-foreground">/100</span>
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </td>

                      <td className="px-4 py-3 text-center">
                        {!allIn ? (
                          <span className="text-xs text-muted-foreground italic">Pending</span>
                        ) : passed ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-green-700 bg-green-100 px-2 py-0.5 rounded-full">
                            <CheckCircle2 className="w-3 h-3" /> Passed
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 bg-red-100 px-2 py-0.5 rounded-full">
                            <XCircle className="w-3 h-3" /> Failed
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3">
                        {item.journey_mentor_name ? (
                          <div className="flex items-center gap-1.5">
                            <UserCheck className="w-3.5 h-3.5 text-green-600 shrink-0" />
                            <span className="text-sm text-foreground font-medium">{item.journey_mentor_name}</span>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground italic">Not assigned</span>
                        )}
                      </td>

                      <td className="px-4 py-3">
                        {canAssign ? (
                          <div className="relative">
                            <button
                              onClick={() => setPickerOpen(pickerOpen === item.application_id ? null : item.application_id)}
                              className="flex items-center gap-1.5 text-xs px-3 py-1.5 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition font-medium whitespace-nowrap"
                            >
                              <UserCheck className="w-3.5 h-3.5" /> Assign Mentor
                            </button>

                            {pickerOpen === item.application_id && (
                              <div className="absolute right-0 top-9 z-30 w-64 bg-card border border-border rounded-xl shadow-xl p-2 space-y-1">
                                <div className="flex items-center justify-between px-2 pb-1">
                                  <p className="text-[11px] text-muted-foreground font-medium">Choose from evaluating mentors</p>
                                  <button onClick={() => setPickerOpen(null)}>
                                    <X className="w-3.5 h-3.5 text-muted-foreground hover:text-foreground" />
                                  </button>
                                </div>
                                {item.evaluations.map(ev => (
                                  <button
                                    key={ev.mentor_id}
                                    onClick={() => handleAssign(item.application_id, ev.mentor_id)}
                                    disabled={assigning === item.application_id}
                                    className="w-full text-left px-3 py-2 rounded-lg text-sm hover:bg-secondary transition-colors flex items-center justify-between gap-2 disabled:opacity-50"
                                  >
                                    <div className="min-w-0">
                                      <p className="font-medium text-foreground truncate">{ev.mentor_name}</p>
                                      <p className="text-[10px] text-muted-foreground">Score: {ev.total_score}/100</p>
                                    </div>
                                    {assigning === item.application_id
                                      ? <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                                      : <Check className="w-3.5 h-3.5 text-primary shrink-0 opacity-0 group-hover:opacity-100" />
                                    }
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        ) : item.journey_mentor_id ? (
                          <span className="text-[10px] text-green-600 font-medium">Assigned</span>
                        ) : (
                          <span className="text-[10px] text-muted-foreground">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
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
  const [form, setForm] = useState<Partial<CreateEventPayload>>({
    phase: 'prototyping',
    event_type: 'training',
    audience_mode: 'optional',
    pipeline_stages: [2, 3],
    requires_bus: false,
    is_urgent: false,
  });
  const [saving, setSaving] = useState(false);
  const [attendanceEventId, setAttendanceEventId] = useState<string | null>(null);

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
      setForm({ phase: 'prototyping', event_type: 'training', audience_mode: 'optional', pipeline_stages: [2, 3], requires_bus: false, is_urgent: false });
      load();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message;
      setError(msg || 'Failed to create event.');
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
          <p className="text-sm text-muted-foreground mt-0.5">Mandatory events by pipeline stage, optional RSVP, and day-of attendance.</p>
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
                  onChange={e => setForm(f => ({ ...f, event_type: e.target.value as CreateEventPayload['event_type'] }))}
                >
                  <option value="training">Training</option>
                  <option value="workshop">Workshop</option>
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
              <div>
                <label className="block text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1.5">Attendance</label>
                <select
                  className="w-full px-3 py-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                  value={form.audience_mode || 'optional'}
                  onChange={e => setForm(f => ({ ...f, audience_mode: e.target.value as EventAudienceMode }))}
                >
                  <option value="optional">Optional (RSVP)</option>
                  <option value="mandatory">Mandatory (by stage)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1.5">Bus logistics</label>
                <label className="flex items-center gap-2 text-sm mt-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(form.requires_bus)}
                    onChange={e => setForm(f => ({ ...f, requires_bus: e.target.checked }))}
                  />
                  Ask RSVP for bus pickup
                </label>
              </div>
              <div>
                <label className="block text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1.5">Urgency</label>
                <label className="flex items-center gap-2 text-sm mt-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(form.is_urgent)}
                    onChange={e => setForm(f => ({ ...f, is_urgent: e.target.checked }))}
                  />
                  Mark as urgent
                </label>
                {form.is_urgent && (
                  <p className="text-xs text-amber-600 mt-1.5">
                    All targeted participants will receive an email alert immediately and a reminder 24 h before the event.
                  </p>
                )}
              </div>
              {form.audience_mode === 'mandatory' && (
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1.5">Required pipeline stages</label>
                  <div className="flex flex-wrap gap-2">
                    {PIPELINE_STAGE_OPTIONS.map((opt) => {
                      const selected = (form.pipeline_stages || []).includes(opt.value);
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setForm(f => {
                            const cur = f.pipeline_stages || [];
                            const next = selected ? cur.filter(s => s !== opt.value) : [...cur, opt.value];
                            return { ...f, pipeline_stages: next };
                          })}
                          className={cn(
                            'text-xs font-bold px-3 py-1.5 rounded-lg border transition',
                            selected ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground'
                          )}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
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
              <div className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0 bg-primary/10">
                <Calendar className="text-primary" size={20} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-black text-foreground truncate">{ev.title}</p>
                  <span className={cn(
                    'text-[10px] px-2 py-0.5 rounded-full font-black uppercase tracking-widest shrink-0',
                    ev.phase === 'prototyping' ? 'bg-purple-100 text-purple-700' : 'bg-teal-100 text-teal-700'
                  )}>{ev.event_type.replace('_', ' ')}</span>
                  <span className={cn(
                    'text-[10px] px-2 py-0.5 rounded-full font-black uppercase tracking-widest shrink-0',
                    ev.audience_mode === 'mandatory' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'
                  )}>{ev.audience_mode === 'mandatory' ? 'Required' : 'RSVP'}</span>
                  {ev.is_urgent && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-black uppercase tracking-widest shrink-0 bg-red-100 text-red-700">
                      ⚠ Urgent
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {new Date(ev.date).toLocaleString()} {ev.location ? `· ${ev.location}` : ''}
                </p>
                {(ev.present_count ?? 0) > 0 && (
                  <p className="text-xs text-green-600 mt-0.5">{ev.present_count} marked present</p>
                )}
              </div>
              <div className="text-right shrink-0">
                <p className="text-lg font-black text-foreground">{ev.registration_count}</p>
                <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest">
                  {ev.audience_mode === 'mandatory' && ev.mandatory_count
                    ? `${ev.mandatory_count} required`
                    : `${ev.max_attendees ? `/ ${ev.max_attendees}` : ''} registered`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAttendanceEventId(ev.id)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-secondary border border-border rounded-lg hover:bg-primary/10 shrink-0"
              >
                <CheckCircle2 size={13} /> Roster &amp; bus
              </button>
            </div>
          ))}
        </div>
      )}

      {attendanceEventId && (
        <EventAttendancePanel eventId={attendanceEventId} onClose={() => { setAttendanceEventId(null); load(); }} />
      )}
    </motion.div>
  );
}

// ── Evaluations Tab ───────────────────────────────────────────────────────────

function EvaluationsTab() {
  // ── Cycle state ───────────────────────────────────────────────────────────
  const [cycles, setCycles]                         = useState<EvaluationCycle[]>([]);
  const [cyclesDescOpen, setCyclesDescOpen]         = useState(false);
  const [periodsDescOpen, setPeriodsDescOpen]       = useState(false);
  const [creatingCycle, setCreatingCycle]           = useState(false);
  const [cycleForm, setCycleForm]                   = useState<{ label: string; phase: 'prototyping' | 'incubation'; passing_mark: string; start_date: string; rubric_id: string }>({
    label: '', phase: 'prototyping', passing_mark: '3.0', start_date: '', rubric_id: '',
  });
  const [submittingCycle, setSubmittingCycle]       = useState(false);
  const [cycleFormError, setCycleFormError]         = useState('');
  const [expandedCycle, setExpandedCycle]           = useState<string | null>(null);
  const [cycleEligibility, setCycleEligibility]     = useState<Record<string, CycleEligibilityRow[]>>({});
  const [eligLoading, setEligLoading]               = useState<Record<string, boolean>>({});

  // ── Period state ─────────────────────────────────────────────────────────
  const [periods, setPeriods]                       = useState<EvaluationPeriod[]>([]);
  const [rubrics, setRubrics]                       = useState<EvaluationRubric[]>([]);
  const [loading, setLoading]                       = useState(true);
  const [error, setError]                           = useState('');
  const [creatingPeriod, setCreatingPeriod]         = useState(false);
  const [expandedPeriod, setExpandedPeriod]         = useState<string | null>(null);
  const [complianceData, setComplianceData]         = useState<Record<string, ComplianceRow[]>>({});
  const [complianceLoading, setComplianceLoading]   = useState<Record<string, boolean>>({});

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [periodsRes, rubricsRes, cyclesRes] = await Promise.all([
        listPeriods('prototyping'),
        listRubrics(),
        listCycles('prototyping'),
      ]);
      setPeriods(periodsRes.data);
      setRubrics(rubricsRes.data);
      setCycles(cyclesRes.data);
    } catch {
      setError('Failed to load evaluation data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // ── Cycle handlers ────────────────────────────────────────────────────────
  const handleCreateCycle = async (e: React.FormEvent) => {
    e.preventDefault();
    const mark = parseFloat(cycleForm.passing_mark);
    if (isNaN(mark) || mark < 0 || mark > 5) { setCycleFormError('Passing mark must be between 0 and 5.'); return; }
    if (!cycleForm.start_date) { setCycleFormError('Start date is required.'); return; }
    setCycleFormError(''); setSubmittingCycle(true);
    try {
      const payload: CreateCyclePayload = {
        label:        cycleForm.label,
        phase:        cycleForm.phase,
        passing_mark: mark,
        start_date:   cycleForm.start_date,
        rubric_id:    cycleForm.rubric_id || undefined,
      };
      await createCycle(payload);
      setCycleForm({ label: '', phase: 'prototyping', passing_mark: '3.0', start_date: '', rubric_id: '' });
      setCreatingCycle(false);
      await load();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message;
      setCycleFormError(msg || 'Failed to create cycle.');
    } finally {
      setSubmittingCycle(false);
    }
  };

  const fetchCycleEligibility = async (cycleId: string) => {
    setEligLoading(prev => ({ ...prev, [cycleId]: true }));
    try {
      const res = await getCycleEligibility(cycleId);
      setCycleEligibility(prev => ({ ...prev, [cycleId]: res.data.eligibility }));
    } catch {
      setCycleEligibility(prev => ({ ...prev, [cycleId]: [] }));
    } finally {
      setEligLoading(prev => ({ ...prev, [cycleId]: false }));
    }
  };

  const handleExpandCycle = (cycleId: string) => {
    if (expandedCycle === cycleId) { setExpandedCycle(null); return; }
    setExpandedCycle(cycleId);
    fetchCycleEligibility(cycleId);
  };

  // ── Period handlers ───────────────────────────────────────────────────────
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
    fetchCompliance(periodId);
  };

  const isOpen = (p: EvaluationPeriod) => {
    const now = new Date();
    return new Date(p.start_date) <= now && now <= new Date(p.end_date);
  };

  const scoreColor = (score: number | null, mark: number) => {
    if (score === null) return 'text-muted-foreground';
    if (score >= mark) return 'text-green-600';
    if (score >= mark * 0.8) return 'text-amber-600';
    return 'text-red-600';
  };

  const inputCls = 'w-full px-3 py-2 border border-border rounded-lg text-sm bg-card focus:ring-2 focus:ring-primary focus:outline-none';

  const hasActiveRubric = rubrics.some(r => r.phase === 'prototyping' && r.is_active);
  const hasCycle = cycles.length > 0;
  const activeRubricCount = rubrics.filter(r => r.phase === 'prototyping' && r.is_active).length;

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">

      {error && <ErrorBanner message={error} onRetry={load} />}

      {/* ── How Evaluations Work — 3-step guide ─────────────────────────── */}
      <div className="bg-card border border-border rounded-2xl p-5 space-y-3">
        <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Setup Guide — Follow these steps in order</p>
        <div className="grid sm:grid-cols-3 gap-3">

          {/* Step 1 */}
          <div className={cn(
            'flex gap-3 p-3 rounded-xl border',
            hasActiveRubric ? 'border-green-200 bg-green-50/50' : 'border-amber-200 bg-amber-50/40'
          )}>
            <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center shrink-0', hasActiveRubric ? 'bg-green-100' : 'bg-amber-100')}>
              {hasActiveRubric
                ? <CheckCircle2 className="w-4 h-4 text-green-600" />
                : <BookOpen className="w-4 h-4 text-amber-600" />}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-foreground">Step 1 — Scoring Rubric</p>
              <p className="text-[11px] text-muted-foreground mt-0.5 leading-relaxed">
                Define what mentors score (e.g. Technical Progress, Team Collaboration) and the weight of each criterion.
              </p>
              {hasActiveRubric
                ? <p className="text-[11px] text-green-700 font-bold mt-1.5">✓ {activeRubricCount} active rubric{activeRubricCount !== 1 ? 's' : ''}</p>
                : <Link to="?tab=rubrics" className="inline-flex items-center gap-0.5 text-[11px] text-primary font-bold hover:underline mt-1.5">
                    Go to Rubrics <ChevronRight className="w-3 h-3" />
                  </Link>
              }
            </div>
          </div>

          {/* Step 2 */}
          <div className={cn(
            'flex gap-3 p-3 rounded-xl border',
            hasCycle ? 'border-green-200 bg-green-50/50' : 'border-border bg-secondary/20'
          )}>
            <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center shrink-0', hasCycle ? 'bg-green-100' : 'bg-secondary')}>
              {hasCycle
                ? <CheckCircle2 className="w-4 h-4 text-green-600" />
                : <Calendar className="w-4 h-4 text-muted-foreground" />}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-foreground">Step 2 — Evaluation Cycle</p>
              <p className="text-[11px] text-muted-foreground mt-0.5 leading-relaxed">
                Create a 1-year cycle. It auto-generates 4 quarterly check-ins and sets the minimum score startups need to reach for competition.
              </p>
              {hasCycle && (
                <p className="text-[11px] text-green-700 font-bold mt-1.5">✓ {cycles.length} cycle{cycles.length !== 1 ? 's' : ''} created</p>
              )}
            </div>
          </div>

          {/* Step 3 */}
          <div className="flex gap-3 p-3 rounded-xl border border-border bg-secondary/20">
            <div className="w-8 h-8 bg-secondary rounded-lg flex items-center justify-center shrink-0">
              <Activity className="w-4 h-4 text-muted-foreground" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-foreground">Step 3 — Monitor Each Quarter</p>
              <p className="text-[11px] text-muted-foreground mt-0.5 leading-relaxed">
                Each quarter, startups submit a progress report and mentors score them. Track who has submitted vs. who is still pending below.
              </p>
            </div>
          </div>

        </div>
      </div>

      {/* ── Section 1: Evaluation Cycles ────────────────────────────────── */}
      <section className="space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <button
              onClick={() => setCyclesDescOpen(v => !v)}
              className="flex items-center gap-2 group text-left"
            >
              <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                <Calendar className="w-4 h-4 text-primary shrink-0" /> Evaluation Cycles
              </h2>
              <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${cyclesDescOpen ? 'rotate-180' : ''}`} />
            </button>
            {cyclesDescOpen && (
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed max-w-2xl">
                An evaluation cycle is one full academic year divided into 4 quarterly check-ins (Q1–Q4).
                Creating a cycle automatically generates all 4 periods.
                At the end of the year, any startup that averages at or above the minimum qualifying score across all quarters is eligible to join a competition.
              </p>
            )}
          </div>
          <button
            onClick={() => { setCreatingCycle(v => !v); setCycleFormError(''); }}
            disabled={!hasActiveRubric}
            title={!hasActiveRubric ? 'Create a scoring rubric first (Step 1)' : undefined}
            className="flex items-center gap-2 px-4 py-2 text-sm font-bold bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 transition shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Plus size={15} /> New Cycle
          </button>
        </div>

        {/* Prereq warning when no active rubric */}
        {!hasActiveRubric && (
          <div className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-200 rounded-xl">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-amber-800">Complete Step 1 first</p>
              <p className="text-xs text-amber-700 mt-0.5 leading-relaxed">
                You need at least one active scoring rubric for the prototyping phase before you can create an evaluation cycle.
                Mentors use this rubric to score each startup every quarter.
              </p>
              <Link to="?tab=rubrics" className="inline-flex items-center gap-0.5 text-xs text-primary font-bold hover:underline mt-1.5">
                Create a Rubric <ChevronRight className="w-3 h-3" />
              </Link>
            </div>
          </div>
        )}

        {/* Create cycle form */}
        <AnimatePresence>
          {creatingCycle && (
            <motion.form
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              onSubmit={handleCreateCycle}
              className="overflow-hidden bg-card border border-primary/30 rounded-2xl p-5 space-y-5"
            >
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center shrink-0 mt-0.5">
                  <Calendar className="w-4 h-4 text-primary" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-foreground">Start a New Evaluation Cycle</h3>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Fill in the details below. 4 quarterly periods (Q1–Q4) will be created automatically once you submit.
                  </p>
                </div>
              </div>

              {cycleFormError && (
                <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2 flex items-center gap-2">
                  <AlertCircle size={12} className="shrink-0" /> {cycleFormError}
                </p>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-foreground mb-1">
                    Cycle Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    required
                    value={cycleForm.label}
                    onChange={e => setCycleForm(f => ({ ...f, label: e.target.value }))}
                    className={inputCls}
                    placeholder="e.g. 2025–2026 Prototyping Year"
                  />
                  <p className="text-[11px] text-muted-foreground mt-1">
                    A name to identify this evaluation year. Using the academic year range (e.g. 2025–2026) keeps it clear.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1">
                    Start Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    required
                    type="date"
                    value={cycleForm.start_date}
                    onChange={e => setCycleForm(f => ({ ...f, start_date: e.target.value }))}
                    className={inputCls}
                  />
                  <p className="text-[11px] text-muted-foreground mt-1">
                    Q1 begins on this date. Q2 starts 3 months later, Q3 after 6 months, Q4 after 9 months.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1">
                    Minimum Qualifying Score (0–5) <span className="text-red-500">*</span>
                  </label>
                  <input
                    required
                    type="number"
                    min={0}
                    max={5}
                    step={0.1}
                    value={cycleForm.passing_mark}
                    onChange={e => setCycleForm(f => ({ ...f, passing_mark: e.target.value }))}
                    className={inputCls}
                    placeholder="e.g. 3.0"
                  />
                  <p className="text-[11px] text-muted-foreground mt-1">
                    Startups must average at least this score across all 4 quarters to qualify for competition. Scores are out of 5.
                  </p>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-foreground mb-1">Scoring Rubric (optional)</label>
                  <select
                    value={cycleForm.rubric_id}
                    onChange={e => setCycleForm(f => ({ ...f, rubric_id: e.target.value }))}
                    className={inputCls}
                  >
                    <option value="">No rubric — I'll set scoring criteria for each quarter manually</option>
                    {rubrics.filter(r => r.phase === 'prototyping' && r.is_active).map(r => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                  </select>
                  <p className="text-[11px] text-muted-foreground mt-1">
                    Selecting a rubric copies its criteria into all 4 quarters. Mentors use these criteria to score each startup.
                    You can still adjust each quarter's criteria individually before it starts.
                  </p>
                </div>
              </div>

              <div className="flex gap-2 justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setCreatingCycle(false)}
                  className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingCycle || !cycleForm.label}
                  className="px-4 py-2 text-sm bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50 flex items-center gap-2"
                >
                  {submittingCycle && <Loader2 size={14} className="animate-spin" />}
                  Create Cycle & Generate 4 Quarters
                </button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>

        {/* Cycles list */}
        {loading ? (
          <div className="flex items-center justify-center py-12 gap-2 text-muted-foreground">
            <Loader2 size={18} className="animate-spin" /> Loading…
          </div>
        ) : cycles.length === 0 ? (
          <div className="text-center py-12 border-2 border-dashed border-border rounded-2xl bg-secondary/10">
            <Star size={32} className="mx-auto text-muted-foreground/30 mb-3" />
            <p className="font-bold text-foreground">No evaluation cycles yet</p>
            <p className="text-sm text-muted-foreground mt-1 max-w-xs mx-auto">
              {hasActiveRubric
                ? 'Click "New Cycle" above to set up your first evaluation year. All 4 quarterly periods will be created automatically.'
                : 'First create a scoring rubric (Step 1 above), then come back here to create your first evaluation cycle.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {cycles.map(cycle => {
              const isExpanded = expandedCycle === cycle.id;
              const mark = parseFloat(String(cycle.passing_mark));
              const rows = cycleEligibility[cycle.id] ?? [];
              const eligibleCount = rows.filter(r => r.is_eligible).length;
              const totalCount    = rows.length;

              return (
                <div key={cycle.id} className="border border-border rounded-2xl overflow-hidden bg-card">
                  {/* Top row — clicking this expands/collapses the eligibility panel */}
                  <button
                    onClick={() => handleExpandCycle(cycle.id)}
                    className="w-full flex items-center justify-between px-5 pt-4 pb-3 hover:bg-secondary/10 transition text-left"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-foreground text-sm">{cycle.label}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full border bg-primary/10 text-primary border-primary/20 font-bold">
                          Min score: {mark}/5
                        </span>
                      </div>
                      <div className="flex items-center gap-3 mt-1 flex-wrap">
                        <span className="text-[11px] text-muted-foreground">
                          {cycle.completed_periods}/4 quarters complete
                        </span>
                        <span className="text-[11px] text-muted-foreground hidden sm:block">·</span>
                        <span className="text-[11px] text-muted-foreground hidden sm:block">
                          {cycle.startups_evaluated} startup{cycle.startups_evaluated !== 1 ? 's' : ''} evaluated
                        </span>
                        <span className="text-[11px] text-muted-foreground hidden sm:block">·</span>
                        <span className="text-[11px] text-muted-foreground hidden sm:block">
                          Started {new Date(cycle.start_date).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      {isExpanded && totalCount > 0 && (
                        <span className="text-xs font-bold text-muted-foreground hidden sm:block">
                          <span className="text-green-600">{eligibleCount}</span>/{totalCount} qualify
                        </span>
                      )}
                      <ChevronRight size={16} className={cn('text-muted-foreground transition-transform', isExpanded && 'rotate-90')} />
                    </div>
                  </button>

                  {/* Quarter badges — separate row, outside the button to avoid nested-interactive issues */}
                  <div className="px-5 pb-3 flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] text-muted-foreground font-medium mr-0.5">Jump to quarter:</span>
                    {[1, 2, 3, 4].map(q => {
                      const matchedPeriod = periods.find(p => p.cycle_id === cycle.id && Number(p.quarter) === q);
                      const status = q <= cycle.completed_periods ? 'done'
                        : q === cycle.completed_periods + 1 ? 'active'
                        : 'upcoming';
                      return (
                        <button
                          key={q}
                          type="button"
                          onClick={() => {
                            if (!matchedPeriod) return;
                            handleExpandPeriod(matchedPeriod.id);
                            setTimeout(() => {
                              document.getElementById(`period-${matchedPeriod.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                            }, 80);
                          }}
                          disabled={!matchedPeriod}
                          title={matchedPeriod ? `Go to ${matchedPeriod.label}` : `Q${q} — period not found`}
                          className={cn(
                            'text-[10px] font-bold px-2 py-0.5 rounded-full border transition-all',
                            matchedPeriod ? 'cursor-pointer hover:ring-2 hover:ring-primary/40' : 'cursor-not-allowed opacity-40',
                            status === 'done' ? 'bg-green-100 text-green-700 border-green-200'
                              : status === 'active' ? 'bg-primary/15 text-primary border-primary/30'
                              : 'bg-secondary text-muted-foreground border-border'
                          )}
                        >
                          Q{q}
                        </button>
                      );
                    })}
                  </div>

                  {/* Eligibility panel */}
                  {isExpanded && (
                    <div className="border-t border-border px-5 py-5 space-y-4">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="text-sm font-bold text-foreground">Competition Eligibility</p>
                          <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                            Startups that average {mark}/5 or above across all quarters can participate in competitions.
                            Scores are calculated from the mentor assessments submitted each quarter.
                          </p>
                        </div>
                        <button
                          onClick={() => fetchCycleEligibility(cycle.id)}
                          disabled={eligLoading[cycle.id]}
                          className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground hover:text-foreground transition disabled:opacity-50 shrink-0"
                        >
                          <RefreshCw size={12} className={eligLoading[cycle.id] ? 'animate-spin' : ''} />
                          Refresh
                        </button>
                      </div>

                      {eligLoading[cycle.id] ? (
                        <div className="flex justify-center py-6">
                          <Loader2 size={18} className="animate-spin text-muted-foreground" />
                        </div>
                      ) : rows.length === 0 ? (
                        <div className="text-center py-8 border border-dashed border-border rounded-xl">
                          <p className="text-sm text-muted-foreground">No assessments submitted yet for this cycle.</p>
                          <p className="text-xs text-muted-foreground mt-1">
                            Scores will appear here once mentors start evaluating startups each quarter.
                          </p>
                        </div>
                      ) : (
                        <div className="overflow-x-auto rounded-xl border border-border">
                          <table className="w-full text-xs">
                            <thead className="bg-secondary/60">
                              <tr>
                                <th className="px-3 py-2.5 text-left font-bold text-muted-foreground">Startup</th>
                                <th className="px-3 py-2.5 text-center font-bold text-muted-foreground">Quarters Scored</th>
                                <th className="px-3 py-2.5 text-center font-bold text-muted-foreground">Average Score</th>
                                <th className="px-3 py-2.5 text-center font-bold text-muted-foreground">Needed to Qualify</th>
                                <th className="px-3 py-2.5 text-center font-bold text-muted-foreground">Competition Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                              {rows.map(row => (
                                <tr key={row.startup_id} className="hover:bg-secondary/30 transition-colors">
                                  <td className="px-3 py-2.5">
                                    <p className="font-semibold text-foreground">{row.startup_name}</p>
                                    <p className="text-muted-foreground">{row.founder_name}</p>
                                  </td>
                                  <td className="px-3 py-2.5 text-center">
                                    <span className={cn('font-semibold', row.periods_evaluated === cycle.period_count ? 'text-green-600' : 'text-muted-foreground')}>
                                      {row.periods_evaluated}
                                    </span>
                                    <span className="text-muted-foreground"> / {cycle.period_count}</span>
                                  </td>
                                  <td className={cn('px-3 py-2.5 text-center font-bold', scoreColor(row.avg_score, mark))}>
                                    {row.avg_score !== null ? `${row.avg_score.toFixed(2)}/5` : '—'}
                                  </td>
                                  <td className="px-3 py-2.5 text-center text-muted-foreground">{mark.toFixed(1)}/5</td>
                                  <td className="px-3 py-2.5 text-center">
                                    {row.is_eligible ? (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-green-50 text-green-700 border border-green-200 rounded-full font-bold text-[10px]">
                                        <CheckCircle2 size={10} /> Qualifies
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-red-50 text-red-600 border border-red-200 rounded-full font-bold text-[10px]">
                                        <AlertCircle size={10} /> Does Not Qualify
                                      </span>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className="border-t border-border" />

      {/* ── Section 2: Quarterly Periods ────────────────────────────────── */}
      <section className="space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <button
              onClick={() => setPeriodsDescOpen(v => !v)}
              className="flex items-center gap-2 group text-left"
            >
              <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                <Activity className="w-4 h-4 text-primary shrink-0" /> Quarterly Check-ins
              </h2>
              <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${periodsDescOpen ? 'rotate-180' : ''}`} />
            </button>
            {periodsDescOpen && (
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed max-w-2xl">
                Each period is one quarter of an evaluation cycle. During a period: the startup submits a progress report,
                then their assigned mentor scores them using the rubric.
                Periods are created automatically when you start a cycle — you can also add standalone ones here.
              </p>
            )}
          </div>
          <button
            onClick={() => setCreatingPeriod(v => !v)}
            className="flex items-center gap-2 px-4 py-2 text-sm font-bold bg-secondary text-foreground border border-border rounded-xl hover:bg-secondary/80 transition shrink-0"
          >
            <Plus size={15} /> Add Period
          </button>
        </div>

        {creatingPeriod && (
          <EvaluationPeriodForm
            rubrics={rubrics}
            onCreated={() => { setCreatingPeriod(false); load(); }}
            onCancel={() => setCreatingPeriod(false)}
          />
        )}

        {!loading && periods.length === 0 ? (
          <div className="text-center py-10 border-2 border-dashed border-border rounded-2xl bg-secondary/10">
            <Activity size={28} className="mx-auto text-muted-foreground/30 mb-2" />
            <p className="text-sm font-bold text-foreground">No periods yet</p>
            <p className="text-xs text-muted-foreground mt-1 max-w-xs mx-auto">
              Periods are created automatically when you create an evaluation cycle. You can also add a standalone period manually above.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {periods.map(period => {
              const open = isOpen(period);
              const upcoming = new Date() < new Date(period.start_date);
              const submitted = Number(period.submitted_assessments);
              const total = Number(period.total_mentors);
              const pct = total > 0 ? Math.round((submitted / total) * 100) : 0;
              const isExpandedP = expandedPeriod === period.id;

              return (
                <div key={period.id} id={`period-${period.id}`} className="border border-border rounded-2xl overflow-hidden bg-card">
                  <button
                    onClick={() => handleExpandPeriod(period.id)}
                    className="w-full flex items-center justify-between px-5 py-4 hover:bg-secondary/10 transition text-left"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-foreground text-sm">{period.label}</span>
                        <span className={cn(
                          'text-[10px] font-bold px-2 py-0.5 rounded-full border',
                          open ? 'bg-green-50 text-green-700 border-green-200'
                            : upcoming ? 'bg-blue-50 text-blue-700 border-blue-200'
                            : 'bg-secondary text-muted-foreground border-border'
                        )}>
                          {open ? 'Open — Accepting Submissions' : upcoming ? 'Upcoming' : 'Closed'}
                        </span>
                        {period.rubric_name && (
                          <span className="text-[10px] text-muted-foreground border border-border px-2 py-0.5 rounded-full">
                            {period.rubric_name}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        {new Date(period.start_date).toLocaleDateString()} – {new Date(period.end_date).toLocaleDateString()}
                      </p>
                      {/* Submission progress bar */}
                      {total > 0 && (
                        <div className="flex items-center gap-2 mt-2">
                          <div className="w-28 h-1.5 rounded-full bg-border overflow-hidden shrink-0">
                            <div
                              className={cn(
                                'h-full rounded-full transition-all',
                                pct === 100 ? 'bg-green-500' : pct > 50 ? 'bg-amber-500' : 'bg-red-400'
                              )}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className={cn(
                            'text-[11px] font-semibold',
                            pct === 100 ? 'text-green-600' : pct > 50 ? 'text-amber-600' : 'text-red-600'
                          )}>
                            {submitted}/{total} mentor assessments submitted
                          </span>
                        </div>
                      )}
                    </div>
                    <ChevronRight size={16} className={cn('text-muted-foreground transition-transform shrink-0 ml-3', isExpandedP && 'rotate-90')} />
                  </button>

                  {isExpandedP && (
                    <div className="border-t border-border px-5 py-5 space-y-3">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="text-sm font-bold text-foreground">Mentor & Startup Submission Status</p>
                          <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                            Each row is one mentor–startup pair. For a complete quarter:
                            (1) the startup must submit a progress report, and (2) the mentor must score the startup.
                            Both columns should show green before this period closes.
                          </p>
                        </div>
                        <button
                          onClick={() => fetchCompliance(period.id)}
                          disabled={!!complianceLoading[period.id]}
                          className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground hover:text-foreground transition disabled:opacity-50 shrink-0"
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
      </section>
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
  const [error, setError] = useState('');

  useEffect(() => {
    getAllGrants()
      .then(setGrants)
      .catch(() => setError('Failed to load grant requests.'))
      .finally(() => setLoading(false));
  }, []);

  const fmt = (n: number) => Number(n).toLocaleString();

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
      <div>
        <h2 className="text-base font-semibold text-foreground">Innovator Grant Requests</h2>
        <p className="text-xs text-muted-foreground mt-0.5">
          Requests are auto-routed: ≤ 100,000 ETB → UIL, &gt; 100,000 ETB → VP. Budget limits are set per competition.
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
              </tr>
            </thead>
            <tbody>
              {grants.map(g => {
                const cfg = grantStatusLabels[g.status] ?? grantStatusLabels.pending;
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

// ── Opportunities Tab ──────────────────────────────────────────────────────────

const TYPE_COLORS: Record<string, string> = {
  hackathon: 'bg-purple-100 text-purple-700',
  grant: 'bg-green-100 text-green-700',
  competition: 'bg-amber-100 text-amber-700',
  conference: 'bg-blue-100 text-blue-700',
  other: 'bg-gray-100 text-gray-600',
};

function OpportunitiesTab() {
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
    try {
      const res = await listOpportunities();
      setPublished(res.data);
    } catch { /* non-fatal */ }
  }, []);

  useEffect(() => { loadPublished(); }, [loadPublished]);

  const handleScan = async () => {
    setScanning(true); setError(''); setSuccessMsg('');
    try {
      const res = await scrapeOpportunities();
      setScraped(res.data.opportunities);
      if (res.data.opportunities.length === 0) setError('No open opportunities found right now. Try again later.');
    } catch {
      setError('Failed to reach the AI service. Make sure it is running.');
    } finally { setScanning(false); }
  };

  const handlePublish = async (opp: ScrapedOpportunity) => {
    setPublishing(opp.title); setError(''); setSuccessMsg('');
    try {
      await publishOpportunity({ title: opp.title, description: opp.description, type: opp.type, deadline: opp.deadline, url: opp.url, source: opp.source });
      setSuccessMsg(`"${opp.title}" is now visible to all innovators.`);
      setConfirmOpp(null);
      await loadPublished();
    } catch { setError('Failed to publish opportunity.'); }
    finally { setPublishing(null); }
  };

  const handleDelete = async (id: string) => {
    setDeleting(id);
    try {
      await deleteOpportunity(id);
      setPublished(p => p.filter(o => o.id !== id));
    } catch { setError('Failed to remove opportunity.'); }
    finally { setDeleting(null); }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-xl font-black text-foreground flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-primary" /> Opportunities
          </h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            Scan for open hackathons, grants & competitions, then post them for all innovators to see.
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setView('scan')} className={cn('px-3 py-1.5 rounded-lg text-sm font-semibold transition', view === 'scan' ? 'bg-primary text-primary-foreground' : 'border border-border hover:bg-secondary')}>
            Scan
          </button>
          <button onClick={() => { setView('published'); loadPublished(); }} className={cn('px-3 py-1.5 rounded-lg text-sm font-semibold transition', view === 'published' ? 'bg-primary text-primary-foreground' : 'border border-border hover:bg-secondary')}>
            Published ({published.length})
          </button>
        </div>
      </div>

      {error && <div className="flex items-center gap-2 p-3 rounded-lg bg-destructive/10 text-destructive text-sm"><AlertCircle className="w-4 h-4 shrink-0" />{error}</div>}
      {successMsg && <div className="flex items-center gap-2 p-3 rounded-lg bg-green-50 text-green-700 text-sm"><CheckCircle2 className="w-4 h-4 shrink-0" />{successMsg}</div>}

      {/* Scan view */}
      {view === 'scan' && (
        <div className="space-y-4">
          <button onClick={handleScan} disabled={scanning} className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 disabled:opacity-60 transition">
            {scanning ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            {scanning ? 'Scanning sites…' : 'Scan for Open Opportunities'}
          </button>
          {!scanning && scraped.length === 0 && !error && (
            <div className="text-center py-16 text-muted-foreground">
              <Sparkles className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p className="font-semibold">Click Scan to fetch live opportunities</p>
              <p className="text-sm mt-1">Pulls from Devpost, Opportunity Desk, MLH, and Opportunities For Africans — only open deadlines.</p>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            {scraped.map((opp, i) => (
              <div key={i} className="rounded-xl border border-border bg-card p-4 flex flex-col gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <span className={cn('text-xs font-bold px-2 py-0.5 rounded-full capitalize', TYPE_COLORS[opp.type] || TYPE_COLORS.other)}>{opp.type}</span>
                    {opp.deadline && <span className="text-xs text-muted-foreground">Deadline: {opp.deadline}</span>}
                    <span className="text-xs text-muted-foreground ml-auto">Score {opp.relevance_score.toFixed(1)}/10</span>
                  </div>
                  <h3 className="font-bold text-sm text-foreground leading-snug">{opp.title}</h3>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3">{opp.description}</p>
                <div className="flex items-center gap-2 mt-auto">
                  <a href={opp.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-xs text-primary hover:underline">
                    <ExternalLink className="w-3 h-3" /> {opp.source || 'Source'}
                  </a>
                  <button
                    onClick={() => setConfirmOpp(opp)}
                    disabled={publishing === opp.title}
                    className="ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/10 text-primary text-xs font-semibold hover:bg-primary/20 transition disabled:opacity-50"
                  >
                    <Send className="w-3 h-3" /> Post to Innovators
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Published view */}
      {view === 'published' && (
        <div className="space-y-3">
          {published.length === 0 && <div className="text-center py-12 text-muted-foreground"><p className="font-semibold">No opportunities published yet</p><p className="text-sm">Scan and post opportunities to make them visible to innovators.</p></div>}
          {published.map(opp => (
            <div key={opp.id} className="rounded-xl border border-border bg-card p-4 flex items-start gap-3">
              <span className={cn('text-xs font-bold px-2 py-0.5 rounded-full capitalize shrink-0 mt-0.5', TYPE_COLORS[opp.type] || TYPE_COLORS.other)}>{opp.type}</span>
              <div className="flex-1 min-w-0">
                <h3 className="font-bold text-sm text-foreground">{opp.title}</h3>
                {opp.deadline && <p className="text-xs text-muted-foreground mt-0.5">Deadline: {opp.deadline}</p>}
                {opp.url && <a href={opp.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-xs text-primary hover:underline mt-1"><ExternalLink className="w-3 h-3" />{opp.source || opp.url}</a>}
                <p className="text-xs text-muted-foreground mt-1">Posted by {opp.posted_by_name || 'staff'}</p>
              </div>
              <button onClick={() => handleDelete(opp.id)} disabled={deleting === opp.id} className="shrink-0 p-1.5 rounded-lg text-destructive hover:bg-destructive/10 transition disabled:opacity-50">
                {deleting === opp.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Confirm publish modal */}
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
              <p className="text-sm text-muted-foreground">This will publish <span className="font-semibold text-foreground">"{confirmOpp.title}"</span> to the Opportunities board visible to all innovators.</p>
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

// ── Section sub-tab navigation (shown inside the page, not the sidebar) ───────

const COORDINATOR_SECTIONS = [
  {
    tabs: ['pipeline', 'window', 'assignments'],
    items: [
      { tab: 'pipeline',     label: 'All Projects',        icon: BarChart3 },
      { tab: 'window',       label: 'Application Window',  icon: CalendarClock },
      { tab: 'assignments',  label: 'Mentor Assignments',  icon: UserCog },
    ],
  },
  {
    tabs: ['eval-results', 'evaluations', 'rubrics'],
    items: [
      { tab: 'eval-results', label: 'Application Scores',    icon: BarChart3 },
      { tab: 'evaluations',  label: 'Prototype Assessments', icon: Star },
      { tab: 'rubrics',      label: 'Scoring Rubrics',       icon: BookOpen },
    ],
  },
  {
    tabs: ['events', 'competitions', 'opportunities'],
    items: [
      { tab: 'events',         label: 'Events',         icon: Calendar },
      { tab: 'competitions',   label: 'Competitions',   icon: Trophy },
      { tab: 'opportunities',  label: 'AI Opportunities', icon: Sparkles },
    ],
  },
  {
    tabs: ['grants', 'award-letters'],
    items: [
      { tab: 'grants',        label: 'Grant Requests', icon: DollarSign },
      { tab: 'award-letters', label: 'Award Letters',  icon: FileText },
    ],
  },
  {
    tabs: ['advisors', 'users'],
    items: [
      { tab: 'advisors', label: 'Advisors',      icon: UserCheck },
      { tab: 'users',    label: 'User Accounts', icon: Users },
    ],
  },
] as const;

function SectionTabBar({ activeTab }: { activeTab: string }) {
  const section = COORDINATOR_SECTIONS.find(s => (s.tabs as readonly string[]).includes(activeTab));
  if (!section) return null;
  return (
    <nav className="flex flex-wrap gap-1.5 p-1 bg-secondary/30 rounded-xl border border-border">
      {section.items.map(({ tab, label, icon: Icon }) => (
        <Link
          key={tab}
          to={`?tab=${tab}`}
          className={cn(
            'flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold transition',
            activeTab === tab
              ? 'bg-primary text-primary-foreground shadow-sm'
              : 'text-muted-foreground hover:bg-card hover:text-foreground'
          )}
        >
          <Icon className="w-4 h-4" />
          {label}
        </Link>
      ))}
    </nav>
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
      <SectionTabBar activeTab={activeTab} />

      {activeTab === 'overview'      && <DashboardOverview stats={stats} recentActivity={recentActivity} />}
      {activeTab === 'pipeline'      && <PipelineTab />}
      {activeTab === 'window'        && <ApplicationWindowTab />}
      {activeTab === 'assignments'   && <MentorAssignmentsTab />}
      {activeTab === 'eval-results'  && <EvalResultsTab />}
      {activeTab === 'evaluations'   && <EvaluationsTab />}
      {activeTab === 'rubrics'       && <RubricsTab />}
      {activeTab === 'events'        && <EventsTab />}
      {activeTab === 'competitions'  && <CompetitionsTab />}
      {activeTab === 'opportunities' && <OpportunitiesTab />}
      {activeTab === 'grants'        && <GrantsTab />}
      {activeTab === 'award-letters' && <AwardLettersTab />}
      {activeTab === 'advisors'      && <AdvisorsTab />}
      {activeTab === 'users'         && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <UserManagement />
        </motion.div>
      )}
    </div>
  );
}
