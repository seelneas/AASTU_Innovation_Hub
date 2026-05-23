import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Users, DollarSign, TrendingUp,
  GraduationCap, Quote, Loader2, Download, AlertCircle, Trophy, Calendar,
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, LineChart, Line, Legend
} from 'recharts';
import { cn } from '@/lib/utils';
import { getProjectImage } from '@/lib/projectImage';
import { getAllAwardLetters, fetchPdfBlobUrl } from '@/services/incubationDocService';
import {
  presidentService,
  type OverviewStats,
  type QuarterlySnapshot,
  type SuccessStory,
  type Testimonial,
  type GraduationCohorts,
} from '@/services/presidentService';
import type { AwardLetter } from '@/types';

// ── Shared loading / error states ────────────────────────────────────────────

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

// ── Overview ─────────────────────────────────────────────────────────────────

function OverviewSection() {
  const [data, setData] = useState<OverviewStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    presidentService.getOverviewStats()
      .then(setData)
      .catch(() => setError('Failed to load overview data.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <SectionLoader />;
  if (error || !data) return <SectionError message={error || 'No data available.'} />;

  const { impact_metrics: m, pipeline_distribution } = data;

  const metricCards = [
    {
      label: 'Startups Graduated',
      value: m.startups_graduated.toString(),
      icon: GraduationCap,
      color: 'bg-primary/10 text-primary',
    },
    {
      label: 'Profit to University',
      value: `${(m.profit_to_university_etb / 1000).toFixed(0)}K`,
      sub: 'ETB (10%)',
      icon: DollarSign,
      color: 'bg-amber-100 text-amber-700',
    },
    {
      label: 'Jobs Created',
      value: m.total_jobs_created.toString(),
      icon: Users,
      color: 'bg-blue-100 text-blue-700',
    },
    {
      label: 'Total Startups',
      value: m.total_startups.toString(),
      icon: TrendingUp,
      color: 'bg-purple-100 text-purple-700',
    },
  ];

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {metricCards.map((card, i) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08 }}
            className="bg-card rounded-xl border border-border p-5 hover:shadow-lg hover:border-primary/30 hover:-translate-y-0.5 transition-all duration-200 text-center"
          >
            <div className={cn('w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-3', card.color)}>
              <card.icon className="w-6 h-6" />
            </div>
            <p className="text-3xl font-bold text-foreground">{card.value}</p>
            <p className="text-xs text-muted-foreground mt-1">{card.label}</p>
            {card.sub && <p className="text-xs text-primary font-medium mt-0.5">{card.sub}</p>}
          </motion.div>
        ))}
      </div>

      <div className="bg-card rounded-xl border border-border p-5">
        <h3 className="font-semibold text-foreground mb-4">Startup Distribution by Pipeline Stage</h3>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={pipeline_distribution}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
              <XAxis dataKey="stage" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip
                contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.15)' }}
                formatter={(value: number) => [value, 'Startups']}
              />
              <Bar dataKey="count" fill="#2D5A27" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </motion.div>
  );
}

// ── Impact ────────────────────────────────────────────────────────────────────

function ImpactSection() {
  const [stats, setStats] = useState<OverviewStats | null>(null);
  const [quarterly, setQuarterly] = useState<QuarterlySnapshot[]>([]);
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      presidentService.getOverviewStats(),
      presidentService.getQuarterlyPerformance(),
      presidentService.getTestimonials(),
    ])
      .then(([s, q, t]) => { setStats(s); setQuarterly(q); setTestimonials(t); })
      .catch(() => setError('Failed to load impact data.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <SectionLoader />;
  if (error || !stats) return <SectionError message={error || 'No data available.'} />;

  const m = stats.impact_metrics;

  const metricCards = [
    { label: 'Startups Graduated',  value: m.startups_graduated.toString(),                       icon: GraduationCap, color: 'bg-primary/10 text-primary' },
    { label: 'Profit to University', value: `${(m.profit_to_university_etb / 1000).toFixed(0)}K`, icon: DollarSign,    color: 'bg-amber-100 text-amber-700' },
    { label: 'Jobs Created',         value: m.total_jobs_created.toString(),                       icon: Users,         color: 'bg-blue-100 text-blue-700' },
    { label: 'Total Startups',       value: m.total_startups.toString(),                           icon: TrendingUp,    color: 'bg-purple-100 text-purple-700' },
  ];

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-foreground">Program Impact</h2>
        <p className="text-sm text-muted-foreground mt-1">Graduation trends and employment created through the UIL incubation program.</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {metricCards.map((card, i) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08 }}
            className="bg-card rounded-xl border border-border p-4 flex items-center gap-3"
          >
            <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0', card.color)}>
              <card.icon className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xl font-bold text-foreground">{card.value}</p>
              <p className="text-xs text-muted-foreground leading-tight">{card.label}</p>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <div className="bg-card rounded-xl border border-border p-5">
          <h3 className="font-semibold text-foreground mb-4">Graduation Trend</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={quarterly}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="quarter" tick={{ fontSize: 10 }} angle={-45} textAnchor="end" height={48} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.15)' }} />
                <Bar dataKey="graduated" name="Graduated" fill="#C5A028" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-card rounded-xl border border-border p-5">
          <h3 className="font-semibold text-foreground mb-4">Startups Entered by Quarter</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={quarterly}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="quarter" tick={{ fontSize: 10 }} angle={-45} textAnchor="end" height={48} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.15)' }} />
                <Bar dataKey="startupsEntered" name="Entered" fill="#2D5A27" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {testimonials.length > 0 && (
        <div className="grid md:grid-cols-3 gap-4">
          {testimonials.map((t) => (
            <div key={t.id} className="bg-card rounded-xl border border-border p-5 space-y-3">
              <Quote className="w-5 h-5 text-primary/40" />
              <p className="text-sm text-muted-foreground leading-relaxed italic">"{t.quote}"</p>
              <div className="flex items-center gap-3 pt-2 border-t border-border">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <Users className="w-4 h-4 text-primary" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">{t.author}</p>
                  <p className="text-xs text-muted-foreground">{t.role} · {t.company}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </motion.div>
  );
}

// ── Performance ───────────────────────────────────────────────────────────────

function PerformanceSection() {
  const [quarterly, setQuarterly] = useState<QuarterlySnapshot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    presidentService.getQuarterlyPerformance()
      .then(setQuarterly)
      .catch(() => setError('Failed to load performance data.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <SectionLoader />;
  if (error) return <SectionError message={error} />;

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-foreground">Quarterly Performance</h2>
        <p className="text-sm text-muted-foreground mt-1">Program throughput, profit-share collection, and cohort success rates over time.</p>
      </div>

      <div className="bg-card rounded-xl border border-border p-5">
        <h3 className="font-semibold text-foreground mb-4">Success Rate Trend</h3>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={quarterly}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
              <XAxis dataKey="quarter" tick={{ fontSize: 10 }} angle={-45} textAnchor="end" height={48} />
              <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `${v}%`} domain={[50, 100]} />
              <Tooltip
                contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.15)' }}
                formatter={(value: number) => [`${value}%`, 'Success Rate']}
              />
              <Legend />
              <Line type="monotone" dataKey="successRate" name="Success Rate" stroke="#2D5A27" strokeWidth={2} dot={{ r: 4, fill: '#2D5A27' }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="bg-card rounded-xl border border-border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-secondary border-b border-border">
              <tr>
                {['Quarter', 'Entered', 'Graduated', 'Profit Share (ETB)', 'Success Rate'].map(h => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {quarterly.map((q, i) => (
                <tr key={i} className="hover:bg-secondary transition-colors">
                  <td className="px-4 py-3 text-sm font-medium text-foreground">{q.quarter}</td>
                  <td className="px-4 py-3 text-sm text-muted-foreground">{q.startupsEntered}</td>
                  <td className="px-4 py-3 text-sm text-muted-foreground">{q.graduated}</td>
                  <td className="px-4 py-3 text-sm font-medium text-primary">{q.profitShare.toLocaleString()}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="w-20 h-2 bg-primary/10 rounded-full overflow-hidden">
                        <div className="h-full bg-primary rounded-full" style={{ width: `${q.successRate}%` }} />
                      </div>
                      <span className="text-xs font-medium text-foreground">{q.successRate}%</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </motion.div>
  );
}

// ── Stories ───────────────────────────────────────────────────────────────────

function StoriesSection() {
  const [stories, setStories] = useState<SuccessStory[]>([]);
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      presidentService.getSuccessStories(),
      presidentService.getTestimonials(),
    ])
      .then(([s, t]) => { setStories(s); setTestimonials(t); })
      .catch(() => setError('Failed to load success stories.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <SectionLoader />;
  if (error) return <SectionError message={error} />;

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-foreground">Graduated Startups</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Startups that have completed the AASTU incubation program and are generating real-world impact.
        </p>
      </div>

      {stories.length === 0 ? (
        <div className="bg-card border border-border rounded-xl p-12 text-center">
          <GraduationCap className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">No graduated startups yet.</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {stories.map((story, i) => (
            <motion.div
              key={story.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08 }}
              className="bg-card rounded-xl border border-border overflow-hidden hover:shadow-lg hover:border-primary/30 hover:-translate-y-0.5 transition-all duration-200"
            >
              {/* Image with gradient */}
              <div className="relative h-44 overflow-hidden">
                <img
                  src={getProjectImage(story.department, story.desc, story.name, i)}
                  alt={story.name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />
                {story.department && (
                  <span className="absolute bottom-3 left-3 bg-primary text-primary-foreground text-[11px] font-semibold px-2.5 py-1 rounded-full">
                    {story.department}
                  </span>
                )}
              </div>

              <div className="p-5">
                <h4 className="font-bold text-foreground text-base leading-snug">{story.name}</h4>
                <p className="text-xs text-primary font-medium mt-0.5">{story.founder}</p>
                <p className="text-sm text-muted-foreground mt-2 leading-relaxed line-clamp-3">
                  {story.desc || 'A graduated startup from the AASTU Innovation Hub.'}
                </p>

                <div className="mt-4 pt-4 border-t border-border grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-[11px] text-muted-foreground uppercase tracking-wide">Revenue</p>
                    <p className="text-sm font-bold text-primary mt-0.5">{story.revenue}</p>
                  </div>
                  {story.jobs_created > 0 && (
                    <div>
                      <p className="text-[11px] text-muted-foreground uppercase tracking-wide">Jobs Created</p>
                      <p className="text-sm font-bold text-foreground mt-0.5">{story.jobs_created}</p>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {testimonials.length > 0 && (
        <>
          <h3 className="font-semibold text-foreground pt-2">Stakeholder Voices</h3>
          <div className="grid md:grid-cols-3 gap-4">
            {testimonials.map((t) => (
              <div key={t.id} className="bg-card rounded-xl border border-border p-5 space-y-3">
                <Quote className="w-5 h-5 text-primary/40" />
                <p className="text-sm text-muted-foreground leading-relaxed italic">"{t.quote}"</p>
                <div className="flex items-center gap-3 pt-2 border-t border-border">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <Users className="w-4 h-4 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">{t.author}</p>
                    <p className="text-xs text-muted-foreground">{t.role} · {t.company}</p>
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

// ── Award Letters ─────────────────────────────────────────────────────────────

function AwardLettersSection() {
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
                  <Download className="w-3.5 h-3.5" /> Download PDF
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

// ── Graduation Cohorts ────────────────────────────────────────────────────────

function GraduationCohortsSection() {
  const [data, setData] = useState<GraduationCohorts | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  useEffect(() => {
    presidentService.getGraduationCohorts()
      .then(setData)
      .catch(() => setError('Failed to load graduation cohorts.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <SectionLoader />;
  if (error || !data) return <SectionError message={error || 'No data available.'} />;

  const { graduated_cohorts, upcoming_graduates } = data;

  const toggleCohort = (key: string) =>
    setExpanded(prev => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });

  const urgencyColor = (days: number | null) => {
    if (days === null) return 'text-muted-foreground';
    if (days <= 30) return 'text-red-600';
    if (days <= 90) return 'text-amber-600';
    return 'text-green-600';
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8">

      {/* Summary strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Total Graduated', value: graduated_cohorts.reduce((s, c) => s + c.total_graduated, 0), icon: GraduationCap, color: 'bg-primary/10 text-primary' },
          { label: 'Grant Winners', value: graduated_cohorts.reduce((s, c) => s + c.winners_graduated, 0), icon: Trophy, color: 'bg-amber-100 text-amber-700' },
          { label: 'Cohorts', value: graduated_cohorts.length, icon: Calendar, color: 'bg-blue-100 text-blue-700' },
          { label: 'Graduating Soon', value: upcoming_graduates.filter(u => u.days_remaining !== null && u.days_remaining <= 90).length, icon: TrendingUp, color: 'bg-green-100 text-green-700' },
        ].map(card => (
          <div key={card.label} className="bg-card border border-border rounded-xl p-4 flex items-center gap-3">
            <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center shrink-0', card.color)}>
              <card.icon className="w-5 h-5" />
            </div>
            <div>
              <p className="text-2xl font-bold text-foreground">{card.value}</p>
              <p className="text-xs text-muted-foreground">{card.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Graduated cohorts */}
      <div>
        <h2 className="text-lg font-semibold text-foreground mb-1">Graduated Cohorts</h2>
        <p className="text-sm text-muted-foreground mb-4">
          All startups that have completed the incubation program, grouped by the competition they came through.
          Their records remain in the system permanently.
        </p>

        {graduated_cohorts.length === 0 ? (
          <div className="bg-card border border-border rounded-xl p-12 text-center">
            <GraduationCap className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">No graduated cohorts yet.</p>
          </div>
        ) : graduated_cohorts.map(cohort => {
          const key = cohort.competition_id ?? '__none__';
          const open = expanded.has(key);
          return (
            <div key={key} className="bg-card border border-border rounded-xl overflow-hidden mb-4">
              <button
                onClick={() => toggleCohort(key)}
                className="w-full flex items-center justify-between px-5 py-4 hover:bg-secondary/30 transition text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    <GraduationCap className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <p className="font-semibold text-foreground">{cohort.competition_name}</p>
                    <p className="text-xs text-muted-foreground">
                      {cohort.incubation_duration_months ? `${cohort.incubation_duration_months}-month incubation` : ''}
                      {cohort.competition_date ? ` · Competition: ${new Date(cohort.competition_date).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right hidden sm:block">
                    <p className="text-sm font-bold text-foreground">{cohort.total_graduated} graduated</p>
                    <p className="text-xs text-muted-foreground">{cohort.winners_graduated} grant winner{cohort.winners_graduated !== 1 ? 's' : ''}</p>
                  </div>
                  <span className="text-muted-foreground text-xs">{open ? '▲' : '▼'}</span>
                </div>
              </button>

              {open && (
                <div className="border-t border-border divide-y divide-border">
                  {cohort.startups.map(s => (
                    <div key={s.id} className="flex items-center gap-4 px-5 py-3">
                      <div className="w-8 h-8 rounded-lg bg-secondary flex items-center justify-center shrink-0 font-bold text-foreground text-xs">
                        {s.startup_name.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-foreground truncate">{s.startup_name}</p>
                        <p className="text-xs text-muted-foreground">{s.founder_name}{s.department ? ` · ${s.department}` : ''}</p>
                      </div>
                      {s.is_winner && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 font-semibold shrink-0">Grant Winner</span>
                      )}
                      {s.jobs_created > 0 && (
                        <span className="text-xs text-muted-foreground shrink-0">{s.jobs_created} jobs</span>
                      )}
                      <span className="text-xs text-muted-foreground shrink-0 hidden md:inline">
                        {s.graduated_at ? new Date(s.graduated_at).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Upcoming graduates */}
      {upcoming_graduates.length > 0 && (
        <div>
          <h2 className="text-lg font-semibold text-foreground mb-1">Upcoming Graduates</h2>
          <p className="text-sm text-muted-foreground mb-4">Startups currently in incubation that will graduate automatically when their period ends.</p>
          <div className="bg-card border border-border rounded-xl overflow-hidden">
            <table className="w-full text-left">
              <thead className="bg-secondary/30 border-b border-border text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
                <tr>
                  <th className="px-5 py-3">Startup</th>
                  <th className="px-5 py-3 hidden md:table-cell">Competition</th>
                  <th className="px-5 py-3">Graduation Date</th>
                  <th className="px-5 py-3 text-right">Days Left</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {upcoming_graduates.map(u => (
                  <tr key={u.id} className="hover:bg-secondary/10 transition">
                    <td className="px-5 py-3">
                      <p className="text-sm font-semibold text-foreground">{u.startup_name}</p>
                      <p className="text-xs text-muted-foreground">{u.founder_name}</p>
                    </td>
                    <td className="px-5 py-3 hidden md:table-cell">
                      <p className="text-sm text-foreground">{u.competition_name}</p>
                    </td>
                    <td className="px-5 py-3">
                      <span className="text-sm text-foreground">
                        {u.incubation_end_date
                          ? new Date(u.incubation_end_date).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })
                          : '—'}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <span className={cn('text-sm font-bold', urgencyColor(u.days_remaining))}>
                        {u.days_remaining === 0 ? 'Today' : u.days_remaining !== null ? `${u.days_remaining}d` : '—'}
                      </span>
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

export function PresidentDashboard() {
  const [searchParams] = useSearchParams();
  const tab = searchParams.get('tab');

  if (tab === 'impact')        return <ImpactSection />;
  if (tab === 'performance')   return <PerformanceSection />;
  if (tab === 'stories')       return <StoriesSection />;
  if (tab === 'graduation')    return <GraduationCohortsSection />;
  if (tab === 'award-letters') return <AwardLettersSection />;
  return <OverviewSection />;
}
