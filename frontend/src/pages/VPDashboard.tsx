import { useState, useEffect, useCallback, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  BarChart3, DollarSign, Users,
  ArrowUpRight, Briefcase, Building2, GraduationCap,
  CheckCircle2, Loader2, TrendingUp, AlertCircle,
  FileText, Search, Cpu, Trophy,
} from 'lucide-react';
import {
  BarChart, Bar, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell,
} from 'recharts';
import { getPendingGrants } from '@/services/grantService';
import { GrantReviewModal } from '@/components/GrantReviewModal';
import { getPendingAgreementLetters, signDocument, getAgreementPdfUrl, getAllAwardLetters, fetchPdfBlobUrl } from '@/services/incubationDocService';
import { vpService, type VPDashboardStats, type ProfitReportRow, type IncubationCohorts } from '@/services/vpService';
import type { GrantRequest, IncubationDocument, AwardLetter } from '@/types';
import { ScrollToSign } from '@/components/ScrollToSign';
import { AgreementLetterTemplate } from '@/components/DocumentTemplates';
import { cn } from '@/lib/utils';

// ── Shared ────────────────────────────────────────────────────────────────────

function SectionLoader() {
  return (
    <div className="flex items-center justify-center py-16">
      <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
    </div>
  );
}

function SectionError({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-2 text-muted-foreground">
      <AlertCircle className="w-6 h-6" />
      <p className="text-sm">{message}</p>
    </div>
  );
}

const grantStatusConfig: Record<string, { label: string; color: string }> = {
  pending: { label: 'Pending', color: 'bg-amber-100 text-amber-700' },
  pending_vp: { label: 'Pending VP', color: 'bg-purple-100 text-purple-700' },
  pending_uil: { label: 'Pending UIL', color: 'bg-blue-100 text-blue-700' },
  awaiting_evidence: { label: 'Approved', color: 'bg-green-100 text-green-700' },
  evidence_pending: { label: 'Evidence Review', color: 'bg-teal-100 text-teal-700' },
  evidence_approved: { label: 'Complete', color: 'bg-green-100 text-green-800' },
  approved: { label: 'Approved', color: 'bg-green-100 text-green-700' },
  rejected: { label: 'Rejected', color: 'bg-red-100 text-red-700' },
};

// ── Overview ──────────────────────────────────────────────────────────────────

const STAGE_META: Record<number, { icon: React.ElementType; color: string; bg: string; border: string; hex: string }> = {
  0: { icon: FileText,      color: 'text-gray-600',    bg: 'bg-gray-100',    border: 'border-gray-200',    hex: '#9CA3AF' },
  1: { icon: Search,        color: 'text-blue-600',    bg: 'bg-blue-50',     border: 'border-blue-200',    hex: '#3B82F6' },
  2: { icon: Cpu,           color: 'text-purple-600',  bg: 'bg-purple-50',   border: 'border-purple-200',  hex: '#9333EA' },
  3: { icon: Trophy,        color: 'text-amber-600',   bg: 'bg-amber-50',    border: 'border-amber-200',   hex: '#D97706' },
  4: { icon: Building2,     color: 'text-orange-600',  bg: 'bg-orange-50',   border: 'border-orange-200',  hex: '#EA580C' },
  5: { icon: GraduationCap, color: 'text-emerald-600', bg: 'bg-emerald-50',  border: 'border-emerald-200', hex: '#059669' },
};

const REFRESH_INTERVAL = 30_000;

function OverviewSection() {
  const navigate = useNavigate();
  const [stats, setStats] = useState<VPDashboardStats | null>(null);
  const [pendingGrants, setPendingGrants] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [secondsAgo, setSecondsAgo] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true); else setRefreshing(true);
    try {
      const [s, count] = await Promise.all([
        vpService.getDashboardStats(),
        getPendingGrants().then(g => g.length).catch(() => 0),
      ]);
      setStats(s);
      setPendingGrants(count);
      setLastUpdated(new Date());
      setSecondsAgo(0);
      setError('');
    } catch {
      if (!silent) setError('Failed to load overview data.');
    } finally {
      if (!silent) setLoading(false); else setRefreshing(false);
    }
  }, []);

  // initial load
  useEffect(() => { load(); }, [load]);

  // auto-refresh every 30 s
  useEffect(() => {
    const id = setInterval(() => load(true), REFRESH_INTERVAL);
    return () => clearInterval(id);
  }, [load]);

  // tick "X seconds ago"
  useEffect(() => {
    timerRef.current = setInterval(() => setSecondsAgo(s => s + 1), 1000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [lastUpdated]);

  if (loading) return <SectionLoader />;
  if (error || !stats) return <SectionError message={error || 'No data available.'} />;

  const { metrics, pipeline_distribution, monthly_grant_activity, grant_status_breakdown } = stats;

  const statCards = [
    {
      label: 'Pending My Approval',
      value: pendingGrants,
      icon: Briefcase,
      color: 'text-amber-600',
      bg: 'bg-amber-50',
      border: pendingGrants > 0 ? 'border-amber-300' : 'border-border',
      tab: 'budgets',
      badge: pendingGrants > 0 ? pendingGrants : null,
    },
    {
      label: 'Active Incubating',
      value: metrics.active_incubation_cohorts,
      icon: Building2,
      color: 'text-orange-600',
      bg: 'bg-orange-50',
      border: 'border-border',
      tab: null,
      badge: null,
    },
    {
      label: 'Grants Approved (ETB)',
      value: metrics.total_approved_grants_etb >= 1_000_000
        ? `${(metrics.total_approved_grants_etb / 1_000_000).toFixed(1)}M`
        : `${(metrics.total_approved_grants_etb / 1000).toFixed(0)}k`,
      icon: DollarSign,
      color: 'text-primary',
      bg: 'bg-primary/5',
      border: 'border-border',
      tab: 'budgets',
      badge: null,
    },
    {
      label: 'Graduated Startups',
      value: metrics.startups_graduated,
      icon: GraduationCap,
      color: 'text-emerald-600',
      bg: 'bg-emerald-50',
      border: 'border-border',
      tab: null,
      badge: null,
    },
  ];

  const grantStatusItems = [
    { label: 'Pending VP',  count: grant_status_breakdown.pending_vp,  color: 'bg-purple-100 text-purple-700' },
    { label: 'Pending UIL', count: grant_status_breakdown.pending_uil, color: 'bg-blue-100 text-blue-700' },
    { label: 'Approved',    count: grant_status_breakdown.approved,    color: 'bg-green-100 text-green-700' },
    { label: 'Rejected',    count: grant_status_breakdown.rejected,    color: 'bg-red-100 text-red-700' },
  ];

  const timeAgoLabel = secondsAgo < 10
    ? 'just now'
    : secondsAgo < 60
    ? `${secondsAgo}s ago`
    : `${Math.floor(secondsAgo / 60)}m ago`;

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">

      {/* Header bar */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Overview</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Updated {timeAgoLabel} · auto-refreshes every 30 s
          </p>
        </div>
        <button
          onClick={() => load(true)}
          disabled={refreshing}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-border rounded-lg bg-card hover:bg-secondary transition disabled:opacity-50"
        >
          <TrendingUp className={cn('w-3.5 h-3.5', refreshing && 'animate-spin')} />
          {refreshing ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((c, i) => (
          <motion.button
            key={c.label}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.07 }}
            onClick={() => c.tab && navigate(`?tab=${c.tab}`)}
            className={cn(
              'bg-card rounded-xl border p-5 text-left transition-all duration-150 relative',
              c.border,
              c.tab ? 'hover:shadow-md hover:-translate-y-0.5 cursor-pointer' : 'cursor-default'
            )}
          >
            {c.badge != null && (
              <span className="absolute top-3 right-3 w-5 h-5 rounded-full bg-amber-500 text-white text-[10px] font-black flex items-center justify-center">
                {c.badge}
              </span>
            )}
            <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center mb-3', c.bg)}>
              <c.icon className={cn('w-5 h-5', c.color)} />
            </div>
            <p className="text-2xl font-black text-foreground">{c.value}</p>
            <p className="text-xs text-muted-foreground mt-1 leading-tight">{c.label}</p>
            {c.tab && (
              <ArrowUpRight className="absolute bottom-4 right-4 w-3.5 h-3.5 text-muted-foreground/40" />
            )}
          </motion.button>
        ))}
      </div>

      {/* Charts row */}
      <div className="grid lg:grid-cols-2 gap-6">

        {/* Pipeline stages — vertical list */}
        <div className="bg-card rounded-xl border border-border p-5">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="font-semibold text-foreground">Innovation Pipeline</h3>
              <p className="text-xs text-muted-foreground mt-0.5">Live count at each stage</p>
            </div>
            <span className="text-xs font-semibold text-muted-foreground bg-secondary px-2.5 py-1 rounded-full">
              {pipeline_distribution.reduce((s, x) => s + x.count, 0)} total
            </span>
          </div>
          <div className="space-y-1">
            {(() => {
              const total = pipeline_distribution.reduce((s, x) => s + x.count, 0) || 1;
              const maxCount = Math.max(...pipeline_distribution.map(d => d.count), 1);
              return pipeline_distribution.map((d, i) => {
                const meta = STAGE_META[d.stage_num] ?? STAGE_META[0];
                const Icon = meta.icon;
                const isLast = i === pipeline_distribution.length - 1;
                return (
                  <div key={d.stage_num} className="relative flex items-center gap-3">
                    {/* vertical connector */}
                    {!isLast && (
                      <div
                        className="absolute left-[17px] top-9 w-px bg-border"
                        style={{ height: 'calc(100% - 4px)' }}
                      />
                    )}
                    {/* icon circle */}
                    <div className={cn(
                      'relative z-10 w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 border-2',
                      d.count > 0 ? meta.bg : 'bg-secondary',
                      d.count > 0 ? meta.border : 'border-border',
                    )}>
                      <Icon className={cn('w-4 h-4', d.count > 0 ? meta.color : 'text-muted-foreground/40')} />
                    </div>
                    {/* row content */}
                    <div className="flex-1 flex items-center gap-3 py-2 min-w-0">
                      <span className={cn(
                        'text-sm font-semibold w-24 shrink-0',
                        d.count > 0 ? 'text-foreground' : 'text-muted-foreground/50'
                      )}>
                        {d.stage}
                      </span>
                      <div className="flex-1 h-2 bg-secondary rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-700"
                          style={{
                            width: `${Math.round((d.count / maxCount) * 100)}%`,
                            backgroundColor: d.count > 0 ? meta.hex : 'transparent',
                          }}
                        />
                      </div>
                      <span className={cn(
                        'text-sm font-black w-6 text-right shrink-0',
                        d.count > 0 ? meta.color : 'text-muted-foreground/30'
                      )}>
                        {d.count}
                      </span>
                      <span className="text-[10px] text-muted-foreground/50 w-8 text-right shrink-0">
                        {d.count > 0 ? `${Math.round((d.count / total) * 100)}%` : '—'}
                      </span>
                    </div>
                  </div>
                );
              });
            })()}
          </div>
        </div>

        {/* Monthly grant activity bar chart */}
        <div className="bg-card rounded-xl border border-border p-5">
          <div className="flex items-start justify-between mb-1">
            <div>
              <h3 className="font-semibold text-foreground">Grant Activity</h3>
              <p className="text-xs text-muted-foreground">Approved ETB by month (last 7 months)</p>
            </div>
            <div className="flex flex-wrap gap-1.5 justify-end">
              {grantStatusItems.map(g => (
                <span key={g.label} className={cn('text-[10px] font-black px-2 py-0.5 rounded-full', g.color)}>
                  {g.label} · {g.count}
                </span>
              ))}
            </div>
          </div>
          <div className="h-56 mt-4">
            {monthly_grant_activity.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center gap-2 text-muted-foreground">
                <BarChart3 className="w-8 h-8 opacity-20" />
                <p className="text-xs">No grant data yet</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthly_grant_activity} barSize={28} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} tickFormatter={v => v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v} axisLine={false} tickLine={false} width={38} />
                  <Tooltip
                    cursor={{ fill: 'hsl(var(--secondary))', radius: 6 }}
                    contentStyle={{ borderRadius: '10px', border: '1px solid hsl(var(--border))', boxShadow: '0 4px 16px rgba(0,0,0,0.12)', fontSize: 12 }}
                    formatter={(value: number) => [`${value.toLocaleString()} ETB`, 'Approved']}
                  />
                  <Bar dataKey="approved_etb" radius={[6, 6, 0, 0]}>
                    {monthly_grant_activity.map((_, idx) => (
                      <Cell
                        key={idx}
                        fill={idx === monthly_grant_activity.length - 1 ? '#2D5A27' : '#86EFAC'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

// ── Executive Metrics ─────────────────────────────────────────────────────────

function MetricsSection() {
  const [stats, setStats] = useState<VPDashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    vpService.getDashboardStats()
      .then(setStats)
      .catch(() => setError('Failed to load metrics.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <SectionLoader />;
  if (error || !stats) return <SectionError message={error || 'No data available.'} />;

  const { metrics, pipeline_distribution, quarterly_profit_trend } = stats;

  const metricCards = [
    {
      label: 'Active Startups',
      value: metrics.active_startups.toString(),
      icon: Users,
    },
    {
      label: 'Graduated',
      value: metrics.graduated_count.toString(),
      icon: GraduationCap,
    },
    {
      label: 'Profit Share',
      value: `${(metrics.total_profit_share_etb / 1000000).toFixed(1)}M ETB`,
      icon: DollarSign,
    },
    {
      label: 'Grants Approved',
      value: `${(metrics.total_approved_grants_etb / 1000000).toFixed(1)}M ETB`,
      icon: BarChart3,
    },
  ];

  const maxCount = Math.max(...pipeline_distribution.map(d => d.count), 1);

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-foreground">Executive Metrics</h2>
        <p className="text-sm text-muted-foreground mt-1">Key performance indicators across the UIL incubation program.</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {metricCards.map((m, i) => (
          <motion.div
            key={m.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className="bg-card rounded-xl border border-border p-5 hover:shadow-lg hover:border-primary/30 hover:-translate-y-0.5 transition-all duration-200"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
                <m.icon className="w-5 h-5 text-primary" />
              </div>
              <ArrowUpRight className="w-3 h-3 text-primary" />
            </div>
            <p className="text-2xl font-bold text-foreground">{m.value}</p>
            <p className="text-xs text-muted-foreground mt-1">{m.label}</p>
          </motion.div>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-card rounded-xl border border-border p-5 space-y-4">
          <h3 className="font-semibold text-foreground">Pipeline Stage Breakdown</h3>
          {pipeline_distribution.map((d) => (
            <div key={d.stage} className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">{d.stage}</span>
              <div className="flex items-center gap-3">
                <div className="w-32 h-2 rounded-full bg-border overflow-hidden">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${Math.min(100, (d.count / maxCount) * 100)}%` }}
                  />
                </div>
                <span className="text-sm font-medium text-foreground w-6 text-right">{d.count}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="bg-card rounded-xl border border-border p-5">
          <h3 className="font-semibold text-foreground mb-4">Quarterly Profit Share</h3>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={quarterly_profit_trend}>
                <defs>
                  <linearGradient id="colorProfitM" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2D5A27" stopOpacity={0.1} />
                    <stop offset="95%" stopColor="#2D5A27" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="quarter" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${v / 1000}k`} />
                <Tooltip
                  contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.15)' }}
                  formatter={(value: number) => [`${value.toLocaleString()} ETB`, 'Profit Share']}
                />
                <Area type="monotone" dataKey="amount" stroke="#2D5A27" strokeWidth={2} fill="url(#colorProfitM)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

// ── Grant Approvals ───────────────────────────────────────────────────────────

function BudgetsSection() {
  const [grants, setGrants] = useState<GrantRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedGrant, setSelectedGrant] = useState<GrantRequest | null>(null);

  useEffect(() => {
    getPendingGrants()
      .then(setGrants)
      .catch(() => { })
      .finally(() => setLoading(false));
  }, []);

  const handleDecision = (id: string, status: 'approved' | 'rejected') => {
    setGrants(prev => prev.map(g => g.id === id ? { ...g, status } : g));
  };

  const pending = grants.filter(g => g.status === 'pending_vp');
  const approvedTotal = grants.filter(g => g.status === 'approved').reduce((s, g) => s + g.amount, 0);

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-foreground">Large Grant Approvals</h2>
      </div>

      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Pending', val: pending.length, color: 'text-amber-600' },
          { label: 'Approved This Cycle', val: grants.filter(g => g.status === 'approved').length, color: 'text-green-600' },
          { label: 'Total Approved (ETB)', val: approvedTotal.toLocaleString(), color: 'text-primary' },
        ].map(s => (
          <div key={s.label} className="bg-card border border-border rounded-xl p-4">
            <p className={cn('text-2xl font-bold', s.color)}>{s.val}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="bg-card rounded-xl border border-border overflow-hidden">
        {loading ? (
          <SectionLoader />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-secondary border-b border-border">
                <tr>
                  {['Startup', 'Purpose', 'Amount (ETB)', 'Requested', 'Status', 'Actions'].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {grants.map(g => {
                  const cfg = grantStatusConfig[g.status] ?? grantStatusConfig.pending;
                  return (
                    <tr key={g.id} className="hover:bg-secondary transition-colors">
                      <td className="px-4 py-3">
                        <button
                          onClick={() => setSelectedGrant(g)}
                          className="text-sm font-semibold text-primary hover:underline text-left"
                        >
                          {g.startup_name}
                        </button>
                        {g.startup_department && (
                          <p className="text-xs text-muted-foreground">{g.startup_department}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-sm text-muted-foreground max-w-[180px] truncate">{g.purpose}</td>
                      <td className="px-4 py-3 text-sm font-semibold text-foreground">{g.amount.toLocaleString()}</td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">{new Date(g.created_at).toLocaleDateString()}</td>
                      <td className="px-4 py-3">
                        <span className={cn('px-2 py-1 rounded-full text-xs font-medium', cfg.color)}>{cfg.label}</span>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => setSelectedGrant(g)}
                          className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-primary border border-primary/30 rounded-lg hover:bg-primary/5 transition"
                        >
                          Review
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {grants.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-sm text-muted-foreground">No grant requests at this time.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedGrant && (
        <GrantReviewModal
          grant={selectedGrant}
          onClose={() => setSelectedGrant(null)}
          onDecision={handleDecision}
          canDecide={selectedGrant.status === 'pending_vp'}
        />
      )}
    </motion.div>
  );
}

// ── Profit Share ──────────────────────────────────────────────────────────────

function ProfitShareSection() {
  const [rows, setRows] = useState<ProfitReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    vpService.getProfitReports()
      .then(setRows)
      .catch(() => setError('Failed to load profit reports.'))
      .finally(() => setLoading(false));
  }, []);

  const totalUniversityShare = rows.reduce((s, r) => s + r.university_share, 0);

  if (loading) return <SectionLoader />;
  if (error) return <SectionError message={error} />;

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-foreground">Profit Share by Startup</h2>
        <p className="text-sm text-muted-foreground mt-1">University retains 10% of declared profit per incubation agreement.</p>
      </div>

      {totalUniversityShare > 0 && (
        <div className="bg-primary/5 border border-primary/20 rounded-xl px-5 py-4 flex items-center justify-between">
          <span className="text-sm font-medium text-foreground">Total University Share Collected</span>
          <span className="text-lg font-bold text-primary">{totalUniversityShare.toLocaleString()} ETB</span>
        </div>
      )}

      <div className="bg-card rounded-xl border border-border overflow-hidden">
        {rows.length === 0 ? (
          <div className="px-4 py-8 text-center text-sm text-muted-foreground">No profit reports submitted yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-secondary border-b border-border">
                <tr>
                  {['Startup', 'Quarter', 'Revenue (ETB)', 'Profit (ETB)', 'Uni. Share (10%)'].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-secondary transition-colors">
                    <td className="px-4 py-3 text-sm font-medium text-foreground">{r.startup_name}</td>
                    <td className="px-4 py-3 text-sm text-muted-foreground">{r.quarter}</td>
                    <td className="px-4 py-3 text-sm text-muted-foreground">{r.revenue.toLocaleString()}</td>
                    <td className="px-4 py-3 text-sm text-muted-foreground">{r.profit.toLocaleString()}</td>
                    <td className="px-4 py-3 text-sm font-medium text-primary">{r.university_share.toLocaleString()} ETB</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </motion.div>
  );
}

// ── Agreement Letters ─────────────────────────────────────────────────────────

function AgreementCard({ item, onSigned }: { item: IncubationDocument & { startup_name: string; startup_id: string }; onSigned: () => void }) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [signingId, setSigningId] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!item.pdf_file_path) return;
    let url = '';
    fetchPdfBlobUrl(`/incubation/documents/${item.startup_id}/agreement/pdf`)
      .then(u => { url = u; setBlobUrl(u); })
      .catch(() => { });
    return () => { if (url) URL.revokeObjectURL(url); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.startup_id, item.pdf_file_path]);

  const handleSign = async (signatureDataUrl: string) => {
    setSigningId(true);
    try {
      await signDocument(item.startup_id, 'agreement_letter', signatureDataUrl);
      onSigned();
    } catch {
      setError('Failed to submit signature.');
    } finally {
      setSigningId(false);
    }
  };

  return (
    <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="font-semibold text-foreground">{item.startup_name}</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Innovator signed: {item.innovator_signed ? '✓' : '—'} &nbsp;|&nbsp;
            Advisor signed: {item.advisor_signed ? '✓' : '—'} &nbsp;|&nbsp;
            UIL signed: {item.uil_signed ? '✓' : '—'}
          </p>
        </div>
        {item.pdf_file_path && blobUrl && (
          <a href={getAgreementPdfUrl(item.startup_id)} target="_blank" rel="noreferrer"
            className="flex items-center gap-1.5 px-3 py-1.5 border border-border rounded-xl text-xs font-medium hover:bg-secondary transition">
            ↗ Open PDF
          </a>
        )}
      </div>

      {item.pdf_file_path && (
        blobUrl
          ? <iframe src={blobUrl} title="Agreement Letter" className="w-full rounded-xl border border-border" style={{ height: '480px' }} />
          : <div className="flex items-center justify-center h-24 text-xs text-muted-foreground gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Loading PDF…</div>
      )}

      {error && <p className="text-xs text-red-500">{error}</p>}
      {signingId ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin" /> Saving signature…
        </div>
      ) : (
        <ScrollToSign
          documentContent={
            <AgreementLetterTemplate
              data={item.form_data}
              innovatorSignature={item.innovator_signature_data}
              advisorSignature={item.advisor_signature_data}
              vpSignature={item.vp_signature_data}
              uilSignature={item.uil_signature_data}
            />
          }
          signerLabel="Sign as VP (VPRTT Office)"
          existingSignature={item.vp_signature_data}
          onSign={handleSign}
          disabled={item.vp_signed}
        />
      )}
    </div>
  );
}

function AgreementsSection() {
  const [items, setItems] = useState<(IncubationDocument & { startup_name: string; startup_id: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    getPendingAgreementLetters()
      .then(setItems)
      .catch(() => setError('Failed to load pending agreements.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-foreground">Agreement Letters — Pending VP Signature</h2>
        <p className="text-sm text-muted-foreground mt-1">Scroll through each agreement letter fully before signing.</p>
      </div>
      {error && <p className="text-xs text-red-500">{error}</p>}
      {loading ? (
        <SectionLoader />
      ) : items.length === 0 ? (
        <div className="bg-card border border-border rounded-2xl p-8 text-center">
          <CheckCircle2 className="w-8 h-8 text-green-500 mx-auto mb-3" />
          <p className="text-sm font-medium text-foreground">All caught up</p>
          <p className="text-xs text-muted-foreground mt-1">No agreement letters pending your signature.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {items.map(item => <AgreementCard key={item.id} item={item} onSigned={load} />)}
        </div>
      )}
    </motion.div>
  );
}

// ── Award Letters ─────────────────────────────────────────────────────────────

function AwardLettersSection() {
  const [items, setItems] = useState<(AwardLetter & { startup_name: string; startup_id: string; innovator_name: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [blobUrls, setBlobUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    getAllAwardLetters()
      .then(setItems)
      .catch(() => { })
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
        <p className="text-sm text-muted-foreground mt-1">All award letters issued after agreement execution.</p>
      </div>
      {loading ? (
        <SectionLoader />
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
                : <div className="flex items-center justify-center h-24 text-xs text-muted-foreground gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Loading PDF…</div>
              }
            </div>
          ))}
        </div>
      )}
    </motion.div>
  );
}

// ── Root ──────────────────────────────────────────────────────────────────────

// ── Incubation Cohorts ────────────────────────────────────────────────────────

function CohortsSection() {
  const [data, setData] = useState<IncubationCohorts | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    vpService.getIncubationCohorts()
      .then(setData)
      .catch(() => setError('Failed to load incubation cohorts.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <SectionLoader />;
  if (error || !data) return <SectionError message={error || 'No data available.'} />;

  const { active_cohorts, graduated_cohorts } = data;

  const urgencyColor = (days: number | null) => {
    if (days === null) return 'text-muted-foreground';
    if (days <= 30) return 'text-red-600';
    if (days <= 90) return 'text-amber-600';
    return 'text-green-600';
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8">

      {/* Active cohorts */}
      <div>
        <h2 className="text-lg font-semibold text-foreground mb-1">Active Incubation Cohorts</h2>
        <p className="text-sm text-muted-foreground mb-4">Startups currently in incubation, grouped by competition. Graduation happens automatically when the incubation period ends.</p>

        {active_cohorts.length === 0 ? (
          <div className="bg-card border border-border rounded-xl p-10 text-center">
            <Building2 className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">No startups currently in incubation.</p>
          </div>
        ) : active_cohorts.map(cohort => (
          <div key={cohort.competition_id ?? '__none__'} className="bg-card border border-border rounded-xl overflow-hidden mb-4">
            <div className="flex items-center justify-between px-5 py-3 border-b border-border bg-secondary/30">
              <div>
                <p className="font-semibold text-foreground text-sm">{cohort.competition_name}</p>
                {cohort.incubation_duration_months && (
                  <p className="text-xs text-muted-foreground">{cohort.incubation_duration_months}-month incubation period</p>
                )}
              </div>
              <span className="text-xs font-medium px-2.5 py-1 bg-primary/10 text-primary rounded-full">
                {cohort.startups.length} startup{cohort.startups.length !== 1 ? 's' : ''}
              </span>
            </div>
            <div className="divide-y divide-border">
              {cohort.startups.map(s => (
                <div key={s.id} className="flex items-center gap-4 px-5 py-3">
                  <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 font-bold text-primary text-xs">
                    {s.startup_name.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">{s.startup_name}</p>
                    <p className="text-xs text-muted-foreground">{s.founder_name}{s.department ? ` · ${s.department}` : ''}</p>
                  </div>
                  {s.is_winner && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 font-semibold shrink-0">Grant Winner</span>
                  )}
                  {s.incubation_end_date && (
                    <div className="text-right shrink-0">
                      <p className={cn('text-xs font-bold', urgencyColor(s.days_remaining))}>
                        {s.days_remaining === 0 ? 'Graduating today' : `${s.days_remaining}d left`}
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        {new Date(s.incubation_end_date).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Recently graduated */}
      <div>
        <h2 className="text-lg font-semibold text-foreground mb-1">Graduated Startups</h2>
        <p className="text-sm text-muted-foreground mb-4">Startups that have completed incubation and graduated from the program. Their records are preserved.</p>

        {graduated_cohorts.length === 0 ? (
          <div className="bg-card border border-border rounded-xl p-10 text-center">
            <GraduationCap className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">No graduated startups yet.</p>
          </div>
        ) : (
          <div className="bg-card border border-border rounded-xl overflow-hidden">
            <table className="w-full text-left">
              <thead className="bg-secondary/30 border-b border-border text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
                <tr>
                  <th className="px-5 py-3">Startup</th>
                  <th className="px-5 py-3 hidden md:table-cell">Competition</th>
                  <th className="px-5 py-3 hidden lg:table-cell">Duration</th>
                  <th className="px-5 py-3">Graduated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {graduated_cohorts.map(row => (
                  <tr key={row.id} className="hover:bg-secondary/10 transition">
                    <td className="px-5 py-3">
                      <p className="text-sm font-semibold text-foreground">{row.startup_name}</p>
                      <p className="text-xs text-muted-foreground">{row.founder_name}</p>
                    </td>
                    <td className="px-5 py-3 hidden md:table-cell">
                      <p className="text-sm text-foreground">{row.competition_name}</p>
                      {row.is_winner && <span className="text-[10px] text-amber-700 font-semibold">Grant Winner</span>}
                    </td>
                    <td className="px-5 py-3 hidden lg:table-cell">
                      <span className="text-sm text-muted-foreground">
                        {row.incubation_duration_months ? `${row.incubation_duration_months} months` : '—'}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <span className="text-sm text-foreground">
                        {row.graduated_at
                          ? new Date(row.graduated_at).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })
                          : '—'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </motion.div>
  );
}

export function VPDashboard() {
  const [searchParams] = useSearchParams();
  const tab = searchParams.get('tab');

  if (tab === 'metrics') return <MetricsSection />;
  if (tab === 'budgets') return <BudgetsSection />;
  if (tab === 'profit') return <ProfitShareSection />;
  if (tab === 'agreements') return <AgreementsSection />;
  if (tab === 'award-letters') return <AwardLettersSection />;
  if (tab === 'cohorts') return <CohortsSection />;
  return <OverviewSection />;
}
