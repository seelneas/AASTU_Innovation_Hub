import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  BarChart3, DollarSign, Users,
  ArrowUpRight, Briefcase, Building2, GraduationCap,
  CheckCircle2, XCircle, Loader2, TrendingUp, AlertCircle
} from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Funnel, FunnelChart, Cell, LabelList
} from 'recharts';
import { getPendingGrants, approveGrant } from '@/services/grantService';
import { getPendingAgreementLetters, signDocument, getAgreementPdfUrl, getAllAwardLetters, fetchPdfBlobUrl } from '@/services/incubationDocService';
import { vpService, type VPDashboardStats, type ProfitReportRow } from '@/services/vpService';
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

function OverviewSection() {
  const [stats, setStats] = useState<VPDashboardStats | null>(null);
  const [pendingGrants, setPendingGrants] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      vpService.getDashboardStats(),
      getPendingGrants().then(g => g.length).catch(() => 0),
    ])
      .then(([s, count]) => { setStats(s); setPendingGrants(count); })
      .catch(() => setError('Failed to load overview data.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <SectionLoader />;
  if (error || !stats) return <SectionError message={error || 'No data available.'} />;

  const { metrics, pipeline_distribution, quarterly_profit_trend } = stats;

  const highlights = [
    { label: 'Pending Budget Approvals', value: pendingGrants, icon: Briefcase, color: 'text-amber-600 bg-amber-50' },
    { label: 'Active Incubation Cohorts', value: metrics.active_incubation_cohorts, icon: Building2, color: 'text-blue-600 bg-blue-50' },
    { label: 'Startups Generating Revenue', value: metrics.startups_generating_revenue, icon: TrendingUp, color: 'text-primary bg-primary/10' },
  ];

  const funnelData = pipeline_distribution.map(d => ({
    name: d.stage,
    value: d.count,
    fill: d.stage === 'Compete' ? '#C5A028' : '#2D5A27',
  }));

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {highlights.map((h, i) => (
          <motion.div
            key={h.label}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08 }}
            className="bg-card rounded-xl border border-border p-5 flex items-center gap-4"
          >
            <div className={cn('w-11 h-11 rounded-lg flex items-center justify-center flex-shrink-0', h.color)}>
              <h.icon className="w-5 h-5" />
            </div>
            <div>
              <p className="text-2xl font-bold text-foreground">{h.value}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{h.label}</p>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-card rounded-xl border border-border p-5">
          <h3 className="font-semibold text-foreground mb-4">Pipeline Funnel</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <FunnelChart>
                <Tooltip
                  contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.15)' }}
                  formatter={(value: number) => [value, 'Startups']}
                />
                <Funnel dataKey="value" data={funnelData} isAnimationActive>
                  {funnelData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                  <LabelList position="inside" fill="#fff" stroke="none" dataKey="name" />
                </Funnel>
              </FunnelChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-card rounded-xl border border-border p-5">
          <h3 className="font-semibold text-foreground mb-4">Quarterly Profit Share Trend</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={quarterly_profit_trend}>
                <defs>
                  <linearGradient id="colorProfit" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2D5A27" stopOpacity={0.1} />
                    <stop offset="95%" stopColor="#2D5A27" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="quarter" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `${v / 1000}k`} />
                <Tooltip
                  contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.15)' }}
                  formatter={(value: number) => [`${value.toLocaleString()} ETB`, 'Profit Share']}
                />
                <Area type="monotone" dataKey="amount" stroke="#2D5A27" strokeWidth={2} fill="url(#colorProfit)" />
              </AreaChart>
            </ResponsiveContainer>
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
  const [actioning, setActioning] = useState<string | null>(null);

  useEffect(() => {
    getPendingGrants()
      .then(setGrants)
      .catch(() => { })
      .finally(() => setLoading(false));
  }, []);

  const handleAction = async (id: string, action: 'approved' | 'rejected', notes?: string) => {
    setActioning(id);
    try {
      await approveGrant(id, action, notes);
      setGrants(prev => prev.map(g => g.id === id ? { ...g, status: action } : g));
    } catch {
      // silent
    } finally {
      setActioning(null);
    }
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
                  const isActioning = actioning === g.id;
                  return (
                    <tr key={g.id} className="hover:bg-secondary transition-colors">
                      <td className="px-4 py-3 text-sm font-medium text-foreground">{g.startup_name}</td>
                      <td className="px-4 py-3 text-sm text-muted-foreground max-w-[180px] truncate">{g.purpose}</td>
                      <td className="px-4 py-3 text-sm font-semibold text-foreground">{g.amount.toLocaleString()}</td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">{new Date(g.created_at).toLocaleDateString()}</td>
                      <td className="px-4 py-3">
                        <span className={cn('px-2 py-1 rounded-full text-xs font-medium', cfg.color)}>{cfg.label}</span>
                      </td>
                      <td className="px-4 py-3">
                        {g.status === 'pending_vp' && (
                          <div className="flex gap-2">
                            <button
                              disabled={isActioning}
                              onClick={() => handleAction(g.id, 'approved')}
                              className="flex items-center gap-1 px-3 py-1.5 text-xs text-white bg-primary rounded-lg hover:opacity-90 transition disabled:opacity-40"
                            >
                              {isActioning ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle2 className="w-3 h-3" />}
                              Approve
                            </button>
                            <button
                              disabled={isActioning}
                              onClick={() => handleAction(g.id, 'rejected')}
                              className="flex items-center gap-1 px-3 py-1.5 text-xs text-red-600 border border-red-200 rounded-lg hover:bg-red-50 transition disabled:opacity-40"
                            >
                              <XCircle className="w-3 h-3" /> Reject
                            </button>
                          </div>
                        )}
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
          documentContent={<AgreementLetterTemplate data={item.form_data} />}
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

export function VPDashboard() {
  const [searchParams] = useSearchParams();
  const tab = searchParams.get('tab');

  if (tab === 'metrics') return <MetricsSection />;
  if (tab === 'budgets') return <BudgetsSection />;
  if (tab === 'profit') return <ProfitShareSection />;
  if (tab === 'agreements') return <AgreementsSection />;
  if (tab === 'award-letters') return <AwardLettersSection />;
  return <OverviewSection />;
}
