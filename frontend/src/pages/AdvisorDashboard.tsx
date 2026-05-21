import { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Building2, Users, CheckCircle2, Clock, XCircle,
  FileText, Loader2, ChevronRight,
  Briefcase, Search, Send, X, BookOpen, Download, AlertCircle
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { InlineNotifications } from '@/components/InlineNotifications';
import { IncubationDocumentForm } from '@/components/IncubationDocumentForm';
import { getAdvisorStartups, getIncomingConnections, respondConnection, browseIncubationProjects, requestToAdvise } from '@/services/advisorService';
import { getDocuments, getAwardLetter, getAwardLetterPdfUrl, fetchPdfBlobUrl } from '@/services/incubationDocService';
import { applicationService } from '@/services/applicationService';
import type { ApplicationDetail } from '@/services/applicationService';
import type { AdvisorConnection, IncubationDocument, AwardLetter, IncubationProject } from '@/types';
import { cn } from '@/lib/utils';
import { ApplicationAreasDisplay } from '@/components/ApplicationAreasDisplay';
import { hasApplicationAreas } from '@/lib/applicationAreas';

const connStatusConfig = {
  pending: { label: 'Pending', color: 'bg-amber-100 text-amber-700', icon: Clock },
  accepted: { label: 'Accepted', color: 'bg-green-100 text-green-700', icon: CheckCircle2 },
  declined: { label: 'Declined', color: 'bg-red-100 text-red-700', icon: XCircle },
};

const stageLabel: Record<string, string> = {
  submitted: 'Submitted',
  under_review: 'Under Review',
  approved: 'Approved',
  prototyping: 'Prototyping',
  competition_ready: 'Competition Ready',
  competition_winner: 'Competition Winner',
  incubating: 'Incubating',
  graduated: 'Graduated',
};

// ── Overview ──────────────────────────────────────────────────────────────────

function OverviewView({ userName, startupCount, pendingConnections }: {
  userName: string; startupCount: number; pendingConnections: number;
}) {
  const metrics = [
    { label: 'Connected Startups', val: startupCount, icon: Building2, bg: 'bg-blue-500/10', color: 'text-blue-500' },
    { label: 'Pending Requests', val: pendingConnections, icon: Clock, bg: 'bg-amber-500/10', color: 'text-amber-500', alert: pendingConnections > 0 },
    { label: 'Documents to Review', val: 0, icon: FileText, bg: 'bg-purple-500/10', color: 'text-purple-500' },
    { label: 'Active Connections', val: startupCount, icon: Users, bg: 'bg-green-500/10', color: 'text-green-500' },
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="bg-primary rounded-2xl p-8 text-primary-foreground shadow-lg shadow-primary/20 relative overflow-hidden group">
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -mr-32 -mt-32 transition-transform duration-700 group-hover:scale-110" />
        <div className="relative z-10">
          <h1 className="text-3xl font-bold mb-2">Hello, {userName}!</h1>
          <p className="text-primary-foreground/80 max-w-md">
            {pendingConnections > 0
              ? `You have ${pendingConnections} pending connection request${pendingConnections === 1 ? '' : 's'}.`
              : startupCount > 0
                ? `You are advising ${startupCount} startup${startupCount === 1 ? '' : 's'}.`
                : 'No active connections yet. Check your connection requests.'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {metrics.map((m, i) => (
          <motion.div key={m.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }}
            className="bg-card border border-border rounded-2xl p-6 hover:shadow-md transition">
            <div className="flex items-center justify-between mb-4">
              <div className={cn('p-3 rounded-xl', m.bg)}>
                <m.icon className={cn('w-6 h-6', m.color)} />
              </div>
              <div className="flex items-center gap-2">
                {'alert' in m && m.alert && <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />}
                <span className="text-3xl font-bold text-foreground">{m.val}</span>
              </div>
            </div>
            <p className="text-sm font-medium text-muted-foreground">{m.label}</p>
          </motion.div>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-card border border-border rounded-2xl p-6">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-bold flex items-center gap-2">
              <Users className="text-primary" size={20} /> Quick Links
            </h3>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: 'Browse Projects', href: '?tab=projects', icon: BookOpen },
              { label: 'View Connections', href: '?tab=connections', icon: Users },
              { label: 'My Startups', href: '?tab=startups', icon: Building2 },
              { label: 'Documents', href: '?tab=documents', icon: FileText },
            ].map(link => (
              <Link key={link.label} to={link.href}
                className="flex items-center gap-3 p-4 bg-secondary/20 border border-border rounded-xl hover:border-primary/30 hover:bg-primary/5 transition-all group">
                <link.icon className="w-5 h-5 text-primary" />
                <span className="text-sm font-medium text-foreground">{link.label}</span>
                <ChevronRight className="w-4 h-4 text-muted-foreground ml-auto group-hover:text-primary transition" />
              </Link>
            ))}
          </div>
        </div>
        <InlineNotifications />
      </div>
    </div>
  );
}

// ── Browse Incubation Projects ────────────────────────────────────────────────

const APP_SECTIONS = [
  { title: 'Innovation Summary',        key: 'short_summary' },
  { title: 'Background & Justification', key: 'background_justification' },
  { title: 'General Objective',          key: 'general_objective' },
  { title: 'Specific Objectives',        key: 'specific_objectives' },
  { title: 'Application Area',           key: 'application_area' },
  { title: 'Methodology',               key: 'methodology' },
  { title: 'Expected Output',            key: 'expected_output' },
  { title: 'Timeline / Work Plan',       key: 'timeline_workplan' },
  { title: 'Budget & Materials',         key: 'budget_materials' },
] as const;

function BrowseProjectsView() {
  const [projects, setProjects] = useState<IncubationProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [detailProject, setDetailProject] = useState<IncubationProject | null>(null);
  const [appDetail, setAppDetail] = useState<ApplicationDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');

  useEffect(() => {
    browseIncubationProjects().then(setProjects).finally(() => setLoading(false));
  }, []);

  const openDetail = (project: IncubationProject) => {
    setDetailProject(project);
    setAppDetail(null);
    setDetailError('');
    setMessage('');
    setSendError('');
    if (project.application_id) {
      setLoadingDetail(true);
      applicationService.getApplication(project.application_id)
        .then(setAppDetail)
        .catch(() => setDetailError('Could not load application details.'))
        .finally(() => setLoadingDetail(false));
    }
  };

  const closeDetail = () => {
    setDetailProject(null);
    setAppDetail(null);
  };

  const handleRequest = async () => {
    if (!detailProject) return;
    setSending(true);
    setSendError('');
    try {
      await requestToAdvise(detailProject.id, message);
      setProjects(prev => prev.map(p =>
        p.id === detailProject.id ? { ...p, request_status: 'pending' } : p
      ));
      setDetailProject(prev => prev ? { ...prev, request_status: 'pending' } : null);
      setMessage('');
    } catch (e: unknown) {
      setSendError((e as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message || 'Failed to send request.');
    } finally {
      setSending(false);
    }
  };

  const filtered = projects.filter(p =>
    !search ||
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.founder_name.toLowerCase().includes(search.toLowerCase()) ||
    p.department?.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) return <div className="flex items-center justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
      <div className="relative max-w-sm">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <input
          type="text" placeholder="Search by name, founder, department..."
          value={search} onChange={e => setSearch(e.target.value)}
          className="w-full pl-9 pr-4 py-2.5 bg-card border border-border rounded-xl text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-20 bg-card border border-border rounded-2xl">
          <BookOpen className="w-10 h-10 text-muted-foreground/20 mx-auto mb-3" />
          <p className="text-muted-foreground font-medium text-sm">No incubation projects available.</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {filtered.map((project, i) => {
            const hasPending = project.request_status === 'pending';
            const hasDeclined = project.request_status === 'declined';
            return (
              <motion.div key={project.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
                className="bg-card border border-border rounded-2xl p-5 hover:shadow-lg hover:border-primary/30 hover:-translate-y-0.5 transition-all duration-200 flex flex-col">
                <div className="flex items-start justify-between mb-3">
                  <div className="w-11 h-11 bg-green-500/10 rounded-xl flex items-center justify-center text-green-700 font-bold text-sm flex-shrink-0">
                    {project.name.slice(0, 2).toUpperCase()}
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded-full font-black uppercase bg-green-100 text-green-700">Incubating</span>
                </div>
                <h4 className="font-bold text-foreground mb-0.5">{project.name}</h4>
                <div className="flex items-center gap-1 text-xs text-muted-foreground mb-1">
                  <Briefcase className="w-3 h-3" /> {project.founder_name}
                </div>
                {project.department && (
                  <div className="flex items-center gap-1 text-xs text-muted-foreground mb-2">
                    <Building2 className="w-3 h-3" /> {project.department}
                  </div>
                )}
                {project.description && (
                  <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2 mb-3">{project.description}</p>
                )}
                <div className="mt-auto flex gap-2 pt-3">
                  <button onClick={() => openDetail(project)}
                    className="flex-1 py-2 border border-border rounded-xl text-xs font-semibold text-foreground hover:bg-secondary transition flex items-center justify-center gap-1">
                    <ChevronRight className="w-3.5 h-3.5" /> View Details
                  </button>
                  {hasPending ? (
                    <div className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-amber-100 text-amber-700 rounded-xl text-xs font-bold">
                      <Clock className="w-3.5 h-3.5" /> Sent
                    </div>
                  ) : hasDeclined ? (
                    <div className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-secondary text-muted-foreground rounded-xl text-xs font-bold">
                      <XCircle className="w-3.5 h-3.5" /> Declined
                    </div>
                  ) : (
                    <button onClick={() => openDetail(project)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-primary text-primary-foreground rounded-xl text-xs font-bold hover:opacity-90 transition">
                      <Send className="w-3.5 h-3.5" /> Request
                    </button>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Full-screen detail panel */}
      {detailProject && (
        <>
          {/* Backdrop — fixed independently so it never scrolls */}
          <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm" onClick={closeDetail} />
          {/* Scroll container — separate fixed layer on top of backdrop */}
          <div className="fixed inset-0 z-50 overflow-y-auto">
            <div className="flex min-h-full items-start justify-center p-4">
          <motion.div initial={{ opacity: 0, scale: 0.96, y: 16 }} animate={{ opacity: 1, scale: 1, y: 0 }}
            className="relative w-full max-w-3xl bg-card border border-border rounded-2xl shadow-2xl my-8 overflow-hidden">

            {/* Header */}
            <div className="bg-primary p-6 text-primary-foreground relative overflow-hidden">
              <div className="absolute top-0 right-0 w-40 h-40 bg-white/10 rounded-full -mr-20 -mt-20" />
              <div className="relative flex items-start justify-between gap-4">
                <div className="flex items-start gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-white/20 flex items-center justify-center font-black text-white text-xl flex-shrink-0">
                    {(appDetail?.full_name ?? detailProject.founder_name).charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <span className="text-[10px] font-black uppercase bg-white/20 px-2 py-0.5 rounded-full tracking-wider">Incubating</span>
                    <h3 className="text-xl font-bold mt-1.5">{appDetail?.project_title ?? detailProject.name}</h3>
                    <p className="text-white/80 text-sm mt-0.5">
                      {appDetail?.full_name ?? detailProject.founder_name}
                      {appDetail?.department ? ` · ${appDetail.department}` : detailProject.department ? ` · ${detailProject.department}` : ''}
                    </p>
                    {appDetail && (
                      <p className="text-white/60 text-xs mt-0.5">{appDetail.school_college} · Year {appDetail.year_of_study}</p>
                    )}
                  </div>
                </div>
                <button onClick={closeDetail} className="p-1.5 hover:bg-white/20 rounded-lg transition flex-shrink-0">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-5">
              {loadingDetail && (
                <div className="flex items-center justify-center py-16">
                  <Loader2 className="w-8 h-8 animate-spin text-primary" />
                </div>
              )}

              {detailError && (
                <div className="flex items-center gap-2 p-4 bg-red-50 border border-red-200 rounded-xl text-red-600 text-sm">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" /> {detailError}
                </div>
              )}

              {appDetail && !loadingDetail && (
                <>
                  {/* Application content sections — identical to mentor review */}
                  {APP_SECTIONS.map(({ title, key }) => {
                    const content = appDetail[key as keyof ApplicationDetail] as string | undefined;
                    if (key === 'application_area') {
                      if (!hasApplicationAreas(content)) return null;
                      return (
                        <div key={key} className="bg-card border border-border rounded-2xl p-5 space-y-2">
                          <h4 className="text-[10px] font-black uppercase tracking-[0.15em] text-primary">{title}</h4>
                          <ApplicationAreasDisplay value={content} />
                        </div>
                      );
                    }
                    if (!content) return null;
                    return (
                      <div key={key} className="bg-card border border-border rounded-2xl p-5 space-y-2">
                        <h4 className="text-[10px] font-black uppercase tracking-[0.15em] text-primary">{title}</h4>
                        <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">{content}</p>
                      </div>
                    );
                  })}

                  {/* Attachments */}
                  {(appDetail.gantt_chart_original_name || appDetail.budget_table_original_name) && (
                    <div className="bg-card border border-border rounded-2xl p-5 space-y-3">
                      <h4 className="text-[10px] font-black uppercase tracking-[0.15em] text-primary">Attachments</h4>
                      <div className="flex flex-wrap gap-2">
                        {appDetail.gantt_chart_original_name && (
                          <button
                            onClick={() => applicationService.downloadApplicationFile(appDetail.id, 'gantt_chart', appDetail.gantt_chart_original_name!)}
                            className="flex items-center gap-2 px-3 py-2 bg-primary/10 border border-primary/20 rounded-xl text-xs font-medium text-primary hover:bg-primary/20 transition">
                            <FileText className="w-3.5 h-3.5" /> {appDetail.gantt_chart_original_name} <Download className="w-3 h-3 ml-1" />
                          </button>
                        )}
                        {appDetail.budget_table_original_name && (
                          <button
                            onClick={() => applicationService.downloadApplicationFile(appDetail.id, 'budget_table', appDetail.budget_table_original_name!)}
                            className="flex items-center gap-2 px-3 py-2 bg-primary/10 border border-primary/20 rounded-xl text-xs font-medium text-primary hover:bg-primary/20 transition">
                            <FileText className="w-3.5 h-3.5" /> {appDetail.budget_table_original_name} <Download className="w-3 h-3 ml-1" />
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* Advising request section — always at the bottom */}
              <div className="border-t border-border pt-5">
                {detailProject.request_status === 'pending' ? (
                  <div className="flex items-center gap-2 p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-700 text-sm font-semibold">
                    <Clock className="w-4 h-4 flex-shrink-0" /> Your advising request is pending the innovator's response.
                  </div>
                ) : detailProject.request_status === 'declined' ? (
                  <div className="flex items-center gap-2 p-4 bg-secondary border border-border rounded-xl text-muted-foreground text-sm font-semibold">
                    <XCircle className="w-4 h-4 flex-shrink-0" /> Your previous request was declined.
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-foreground mb-1.5">
                        Message to Innovator <span className="text-muted-foreground font-normal">(optional)</span>
                      </label>
                      <textarea value={message} onChange={e => setMessage(e.target.value)} rows={3}
                        placeholder="Introduce yourself and explain why you'd be a great fit for this project..."
                        className="w-full px-4 py-2.5 border border-border rounded-xl text-sm text-foreground bg-background placeholder:text-muted-foreground/50 focus:border-primary focus:ring-2 focus:ring-primary/20 transition resize-none"
                      />
                    </div>
                    {sendError && <p className="text-xs text-red-500">{sendError}</p>}
                    <button onClick={handleRequest} disabled={sending}
                      className="w-full py-3 bg-primary text-primary-foreground rounded-xl text-sm font-bold hover:opacity-90 transition disabled:opacity-40 flex items-center justify-center gap-2">
                      {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} Send Advising Request
                    </button>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
            </div>
          </div>
        </>
      )}
    </motion.div>
  );
}

// ── Connections (incoming requests) ──────────────────────────────────────────

function ConnectionsView() {
  const [connections, setConnections] = useState<AdvisorConnection[]>([]);
  const [loading, setLoading] = useState(true);
  const [responding, setResponding] = useState<string | null>(null);

  useEffect(() => {
    getIncomingConnections().then(setConnections).finally(() => setLoading(false));
  }, []);

  const handleRespond = async (id: string, status: 'accepted' | 'declined') => {
    setResponding(id);
    try {
      const updated = await respondConnection(id, status);
      setConnections(prev => prev.map(c => c.id === id ? { ...c, ...updated } : c));
    } finally {
      setResponding(null);
    }
  };

  if (loading) return <div className="flex items-center justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;

  const pending = connections.filter(c => c.status === 'pending');
  const responded = connections.filter(c => c.status !== 'pending');

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      {pending.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-foreground uppercase tracking-wide">Pending Requests ({pending.length})</h3>
          {pending.map((conn, i) => (
            <motion.div key={conn.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
              className="bg-card border border-border rounded-2xl p-5">
              <div className="flex items-start gap-4">
                <div className="w-11 h-11 bg-primary/10 rounded-xl flex items-center justify-center text-primary font-bold text-sm flex-shrink-0">
                  {(conn.innovator_name || 'IN').slice(0, 2).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-foreground">{conn.innovator_name}</p>
                  <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                    <p className="text-xs text-muted-foreground">{conn.startup_name} · {conn.startup_department}</p>
                    {conn.pipeline_status && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full font-black uppercase bg-blue-100 text-blue-700">
                        {stageLabel[conn.pipeline_status] ?? conn.pipeline_status}
                      </span>
                    )}
                  </div>
                  {conn.project_title && (
                    <p className="mt-2 text-sm font-semibold text-foreground">{conn.project_title}</p>
                  )}
                  {conn.startup_description && (
                    <p className="mt-1 text-xs text-muted-foreground leading-relaxed line-clamp-3">{conn.startup_description}</p>
                  )}
                  {hasApplicationAreas(conn.application_area) && (
                    <div className="mt-2 space-y-1">
                      <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Application Area</p>
                      <ApplicationAreasDisplay value={conn.application_area} />
                    </div>
                  )}
                  {conn.general_objective && (
                    <div className="mt-2.5 space-y-0.5">
                      <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">General Objective</p>
                      <p className="text-xs text-foreground leading-relaxed">{conn.general_objective}</p>
                    </div>
                  )}
                  {conn.specific_objectives && (
                    <div className="mt-2 space-y-0.5">
                      <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Specific Objectives</p>
                      <p className="text-xs text-foreground leading-relaxed">{conn.specific_objectives}</p>
                    </div>
                  )}
                  {conn.message && (
                    <div className="mt-2 p-3 bg-secondary/30 rounded-xl text-xs text-muted-foreground italic">
                      "{conn.message}"
                    </div>
                  )}
                </div>
                <div className="flex gap-2 flex-shrink-0">
                  <button onClick={() => handleRespond(conn.id, 'accepted')} disabled={responding === conn.id}
                    className="flex items-center gap-1 px-3 py-2 bg-green-100 text-green-700 rounded-xl text-xs font-bold hover:bg-green-600 hover:text-white transition disabled:opacity-40">
                    {responding === conn.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />} Accept
                  </button>
                  <button onClick={() => handleRespond(conn.id, 'declined')} disabled={responding === conn.id}
                    className="flex items-center gap-1 px-3 py-2 bg-red-100 text-red-700 rounded-xl text-xs font-bold hover:bg-red-600 hover:text-white transition disabled:opacity-40">
                    <XCircle className="w-3.5 h-3.5" /> Decline
                  </button>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {responded.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-wide">Past Requests</h3>
          {responded.map((conn) => {
            const cfg = connStatusConfig[conn.status];
            const Icon = cfg.icon;
            return (
              <div key={conn.id} className="bg-card border border-border rounded-2xl p-4 flex items-center gap-4">
                <div className="w-9 h-9 bg-secondary rounded-xl flex items-center justify-center text-muted-foreground font-bold text-xs flex-shrink-0">
                  {(conn.innovator_name || 'IN').slice(0, 2).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">{conn.innovator_name}</p>
                  <p className="text-xs text-muted-foreground">{conn.startup_name}</p>
                </div>
                <span className={cn('inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase', cfg.color)}>
                  <Icon className="w-3 h-3" /> {cfg.label}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {connections.length === 0 && (
        <div className="text-center py-20 bg-card border border-border rounded-2xl">
          <Users className="w-10 h-10 text-muted-foreground/20 mx-auto mb-3" />
          <p className="text-muted-foreground font-medium text-sm">No connection requests yet.</p>
        </div>
      )}
    </motion.div>
  );
}

// ── Startups ──────────────────────────────────────────────────────────────────

function StartupsView({ onSelectStartup }: { onSelectStartup: (id: string) => void }) {
  const [startups, setStartups] = useState<{ startup_id: string; startup_name: string; department: string; pipeline_stage: number; pipeline_status: string; innovator_name: string; }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getAdvisorStartups().then(setStartups).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="flex items-center justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;

  if (startups.length === 0) {
    return (
      <div className="text-center py-20 bg-card border border-border rounded-2xl">
        <Building2 className="w-10 h-10 text-muted-foreground/20 mx-auto mb-3" />
        <p className="text-muted-foreground font-medium text-sm">No accepted connections yet.</p>
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid md:grid-cols-2 gap-4">
      {startups.map((s, i) => (
        <motion.div key={s.startup_id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }}
          className="bg-card border border-border rounded-2xl p-5 hover:shadow-lg hover:border-primary/30 hover:-translate-y-0.5 transition-all duration-200">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-11 h-11 bg-primary/10 rounded-xl flex items-center justify-center text-primary font-bold text-sm">
              {s.startup_name.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <p className="font-bold text-foreground">{s.startup_name}</p>
              <p className="text-xs text-muted-foreground">{s.department} · Stage {s.pipeline_stage}</p>
            </div>
          </div>
          <p className="text-xs text-muted-foreground mb-4">Founder: {s.innovator_name}</p>
          <button onClick={() => onSelectStartup(s.startup_id)}
            className="w-full py-2 text-xs text-primary border border-primary rounded-xl hover:bg-primary/10 transition-colors font-medium flex items-center justify-center gap-1">
            <FileText className="w-3.5 h-3.5" /> View Documents
          </button>
        </motion.div>
      ))}
    </motion.div>
  );
}

// ── Documents ─────────────────────────────────────────────────────────────────

function DocumentsView() {
  const [searchParams] = useSearchParams();
  const [startups, setStartups] = useState<{ startup_id: string; startup_name: string }[]>([]);
  const [selectedStartup, setSelectedStartup] = useState<string | null>(null);
  const [docs, setDocs] = useState<IncubationDocument[]>([]);
  const [awardLetter, setAwardLetter] = useState<AwardLetter | null>(null);
  const [awardBlobUrl, setAwardBlobUrl] = useState<string | null>(null);
  const [loadingDocs, setLoadingDocs] = useState(false);

  useEffect(() => {
    getAdvisorStartups().then(setStartups);
  }, []);

  const loadDocs = async (startupId: string) => {
    setSelectedStartup(startupId);
    setAwardLetter(null);
    setAwardBlobUrl(null);
    setLoadingDocs(true);
    try {
      const d = await getDocuments(startupId);
      setDocs(d);
      getAwardLetter(startupId)
        .then(al => {
          setAwardLetter(al);
          fetchPdfBlobUrl(`/incubation/documents/${startupId}/award-letter/pdf`)
            .then(url => setAwardBlobUrl(url))
            .catch(() => {});
        })
        .catch(() => {});
    } finally {
      setLoadingDocs(false);
    }
  };

  // Auto-select startup when navigated here from the Startups tab
  useEffect(() => {
    const startupId = searchParams.get('startup');
    if (startupId && !selectedStartup) {
      loadDocs(startupId);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    return () => { if (awardBlobUrl) URL.revokeObjectURL(awardBlobUrl); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [awardBlobUrl]);

  if (!selectedStartup) {
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-3">
        <p className="text-sm text-muted-foreground">Select a startup to view and sign their incubation documents.</p>
        {startups.length === 0 ? (
          <div className="text-center py-16 bg-card border border-border rounded-2xl">
            <FileText className="w-10 h-10 text-muted-foreground/20 mx-auto mb-3" />
            <p className="text-muted-foreground font-medium text-sm">No accepted connections.</p>
          </div>
        ) : (
          startups.map((s, i) => (
            <motion.button key={s.startup_id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
              onClick={() => loadDocs(s.startup_id)}
              className="w-full flex items-center gap-4 p-4 bg-card border border-border rounded-2xl hover:border-primary/30 hover:bg-primary/5 transition-all text-left">
              <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center text-primary font-bold text-sm">
                {s.startup_name.slice(0, 2).toUpperCase()}
              </div>
              <span className="font-medium text-foreground">{s.startup_name}</span>
              <ChevronRight className="w-4 h-4 text-muted-foreground ml-auto" />
            </motion.button>
          ))
        )}
      </motion.div>
    );
  }

  if (loadingDocs) return <div className="flex items-center justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;

  return (
    <div className="space-y-4">
      <button onClick={() => {
        setSelectedStartup(null);
        window.history.replaceState({}, '', '?tab=documents');
      }}
        className="text-sm text-primary hover:underline flex items-center gap-1 font-medium">
        ← Back to startups
      </button>
      <IncubationDocumentForm
        startupId={selectedStartup}
        documents={docs}
        onRefresh={() => loadDocs(selectedStartup)}
      />
      {awardLetter && (
        <div className="bg-card border border-green-200 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-semibold text-foreground">Award Letter</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Issued {new Date(awardLetter.issued_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                {awardLetter.issued_by_name && ` · By ${awardLetter.issued_by_name}`}
              </p>
            </div>
            <a href={getAwardLetterPdfUrl(selectedStartup)} target="_blank" rel="noreferrer"
              className="flex items-center gap-1.5 px-3 py-1.5 border border-border rounded-xl text-xs font-medium hover:bg-secondary transition">
              ↗ Open PDF
            </a>
          </div>
          {awardBlobUrl
            ? <iframe src={awardBlobUrl} title="Award Letter" className="w-full rounded-xl border border-border" style={{ height: '500px' }} />
            : <div className="flex items-center justify-center h-20 text-xs text-muted-foreground gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Loading PDF…</div>
          }
        </div>
      )}
    </div>
  );
}

// ── Root ──────────────────────────────────────────────────────────────────────

export function AdvisorDashboard() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'overview';
  const [startupCount, setStartupCount] = useState(0);
  const [pendingConnections, setPendingConnections] = useState(0);

  const firstName = user?.name?.split(' ')[0] || 'Advisor';

  useEffect(() => {
    Promise.all([
      getAdvisorStartups().then(s => setStartupCount(s.length)).catch(() => {}),
      getIncomingConnections().then(c => setPendingConnections(c.filter(x => x.status === 'pending').length)).catch(() => {}),
    ]);
  }, []);

  return (
    <div className="space-y-6">
      {activeTab === 'overview' && (
        <OverviewView userName={firstName} startupCount={startupCount} pendingConnections={pendingConnections} />
      )}
      {activeTab === 'projects' && <BrowseProjectsView />}
      {activeTab === 'connections' && <ConnectionsView />}
      {activeTab === 'startups' && (
        <StartupsView onSelectStartup={(id) => {
          window.history.pushState({}, '', `?tab=documents&startup=${id}`);
          window.dispatchEvent(new PopStateEvent('popstate'));
        }} />
      )}
      {activeTab === 'documents' && <DocumentsView />}
      {!['overview', 'projects', 'connections', 'startups', 'documents'].includes(activeTab) && (
        <OverviewView userName={firstName} startupCount={startupCount} pendingConnections={pendingConnections} />
      )}
    </div>
  );
}
