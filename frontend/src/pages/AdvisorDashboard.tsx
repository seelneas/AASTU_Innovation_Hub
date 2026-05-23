import { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Building2, Users, CheckCircle2, Clock, XCircle,
  FileText, Loader2, ChevronRight, ChevronLeft,
  Briefcase, Search, Send, X, BookOpen, Download, AlertCircle,
  CalendarPlus, CalendarClock, MapPin, Trash2,
  Upload, Video, FolderOpen, MessageSquare, RefreshCw, Plus,
  ChevronDown, ChevronUp, ExternalLink,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { InlineNotifications } from '@/components/InlineNotifications';
import { IncubationDocumentForm } from '@/components/IncubationDocumentForm';
import {
  getAdvisorStartups, getIncomingConnections, respondConnection,
  browseIncubationProjects, requestToAdvise,
  scheduleMeeting, getMeetings, cancelMeeting,
  uploadResource, addVideoLink, getAdvisorResources, deleteResource,
  getReviewSubmissions, commentOnReview,
} from '@/services/advisorService';
import type { AdvisorMeeting, AdvisorResource, BdDocumentReview } from '@/services/advisorService';
import {
  getDocuments, getAwardLetter, getAwardLetterPdfUrl, fetchPdfBlobUrl,
} from '@/services/incubationDocService';
import { applicationService } from '@/services/applicationService';
import type { ApplicationDetail } from '@/services/applicationService';
import type { AdvisorConnection, IncubationDocument, AwardLetter, IncubationProject } from '@/types';
import { cn } from '@/lib/utils';
import { getFileUrl } from '@/lib/api';
import { getYouTubeId, getYouTubeThumbnail, getYouTubeEmbedUrl } from '@/lib/youtube';
import { ApplicationAreasDisplay } from '@/components/ApplicationAreasDisplay';
import { hasApplicationAreas } from '@/lib/applicationAreas';
import { TasksPanel } from '@/components/TasksPanel';

// ── Types ─────────────────────────────────────────────────────────────────────

type AdvisorStartup = {
  connection_id: string;
  startup_id: string;
  startup_name: string;
  department: string;
  pipeline_stage: number;
  pipeline_status: string;
  application_id: string | null;
  description: string | null;
  innovator_name: string;
  innovator_email: string;
};

// ── Constants ─────────────────────────────────────────────────────────────────

const connStatusConfig = {
  pending:  { label: 'Pending',  color: 'bg-amber-100 text-amber-700',  icon: Clock },
  accepted: { label: 'Accepted', color: 'bg-green-100 text-green-700',  icon: CheckCircle2 },
  declined: { label: 'Declined', color: 'bg-red-100 text-red-700',      icon: XCircle },
};

const stageLabel: Record<string, string> = {
  submitted: 'Submitted', under_review: 'Under Review', approved: 'Approved',
  prototyping: 'Prototyping', competition_ready: 'Competition Ready',
  competition_winner: 'Competition Winner', incubating: 'Incubating', graduated: 'Graduated',
};

const PIPELINE_STAGES: Record<number, string> = {
  1: 'Application', 2: 'Prototyping', 3: 'Competition',
  4: 'Proposal Review', 5: 'Incubating', 6: 'Business', 7: 'Graduated',
};

const APP_SECTIONS = [
  { title: 'Innovation Summary',         key: 'short_summary' },
  { title: 'Background & Justification', key: 'background_justification' },
  { title: 'General Objective',          key: 'general_objective' },
  { title: 'Specific Objectives',        key: 'specific_objectives' },
  { title: 'Application Area',           key: 'application_area' },
  { title: 'Methodology',               key: 'methodology' },
  { title: 'Expected Output',            key: 'expected_output' },
  { title: 'Timeline / Work Plan',       key: 'timeline_workplan' },
  { title: 'Budget & Materials',         key: 'budget_materials' },
] as const;

// ── Overview ──────────────────────────────────────────────────────────────────

const STAGE_COLORS: Record<number, { bg: string; text: string }> = {
  1: { bg: 'bg-gray-100',   text: 'text-gray-600' },
  2: { bg: 'bg-purple-100', text: 'text-purple-700' },
  3: { bg: 'bg-amber-100',  text: 'text-amber-700' },
  4: { bg: 'bg-orange-100', text: 'text-orange-700' },
  5: { bg: 'bg-green-100',  text: 'text-green-700' },
  6: { bg: 'bg-blue-100',   text: 'text-blue-700' },
  7: { bg: 'bg-emerald-100', text: 'text-emerald-700' },
};

function OverviewView({ userName, startupCount, pendingConnections, startups }: {
  userName: string; startupCount: number; pendingConnections: number; startups: AdvisorStartup[];
}) {
  const metrics = [
    { label: 'Connected Startups',  val: startupCount,       icon: Building2, bg: 'bg-blue-500/10',   color: 'text-blue-500' },
    { label: 'Pending Requests',    val: pendingConnections, icon: Clock,     bg: 'bg-amber-500/10',  color: 'text-amber-500', alert: pendingConnections > 0 },
    { label: 'Documents to Review', val: 0,                  icon: FileText,  bg: 'bg-purple-500/10', color: 'text-purple-500' },
    { label: 'Active Connections',  val: startupCount,       icon: Users,     bg: 'bg-green-500/10',  color: 'text-green-500' },
  ];

  const preview = startups.slice(0, 5);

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
        {/* My Startups snapshot */}
        <div className="lg:col-span-2 bg-card border border-border rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold flex items-center gap-2 text-foreground">
              <Building2 className="text-primary" size={18} /> My Startups
            </h3>
            {startups.length > 0 && (
              <Link to="?tab=startups"
                className="text-xs text-primary font-semibold hover:underline flex items-center gap-1">
                View all <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>

          {startups.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <Building2 className="w-8 h-8 text-muted-foreground/20 mb-2" />
              <p className="text-sm text-muted-foreground">No connected startups yet.</p>
              <Link to="?tab=connections" className="text-xs text-primary mt-1 hover:underline">
                Check connection requests →
              </Link>
            </div>
          ) : (
            <div className="space-y-2">
              {preview.map((s, i) => {
                const stageColor = STAGE_COLORS[s.pipeline_stage] ?? { bg: 'bg-secondary', text: 'text-muted-foreground' };
                return (
                  <motion.div
                    key={s.startup_id}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.05 }}
                    className="flex items-center gap-3 p-3 rounded-xl hover:bg-secondary/40 transition-colors"
                  >
                    <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary font-bold text-xs shrink-0">
                      {s.startup_name.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-foreground truncate">{s.startup_name}</p>
                      <p className="text-xs text-muted-foreground truncate">{s.innovator_name}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={cn('text-[10px] px-2 py-0.5 rounded-full font-black uppercase tracking-wide', stageColor.bg, stageColor.text)}>
                        {PIPELINE_STAGES[s.pipeline_stage] ?? `Stage ${s.pipeline_stage}`}
                      </span>
                      <span className="text-[10px] text-muted-foreground font-medium">
                        S{s.pipeline_stage}
                      </span>
                    </div>
                  </motion.div>
                );
              })}
              {startups.length > 5 && (
                <Link to="?tab=startups"
                  className="block text-center text-xs text-muted-foreground hover:text-primary pt-1 transition-colors">
                  +{startups.length - 5} more startup{startups.length - 5 !== 1 ? 's' : ''}
                </Link>
              )}
            </div>
          )}
        </div>
        <InlineNotifications />
      </div>
    </div>
  );
}

// ── Browse Incubation Projects ────────────────────────────────────────────────

function BrowseProjectsView() {
  const [projects, setProjects]       = useState<IncubationProject[]>([]);
  const [loading, setLoading]         = useState(true);
  const [search, setSearch]           = useState('');
  const [detailProject, setDetailProject] = useState<IncubationProject | null>(null);
  const [appDetail, setAppDetail]     = useState<ApplicationDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [message, setMessage]         = useState('');
  const [sending, setSending]         = useState(false);
  const [sendError, setSendError]     = useState('');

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

  const closeDetail = () => { setDetailProject(null); setAppDetail(null); };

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
            const hasPending  = project.request_status === 'pending';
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
          <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm" onClick={closeDetail} />
          <div className="fixed inset-0 z-50 overflow-y-auto">
            <div className="flex min-h-full items-start justify-center p-4">
              <motion.div initial={{ opacity: 0, scale: 0.96, y: 16 }} animate={{ opacity: 1, scale: 1, y: 0 }}
                className="relative w-full max-w-3xl bg-card border border-border rounded-2xl shadow-2xl my-8 overflow-hidden">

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
  const [loading, setLoading]         = useState(true);
  const [responding, setResponding]   = useState<string | null>(null);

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

  const pending   = connections.filter(c => c.status === 'pending');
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
                  {conn.project_title && <p className="mt-2 text-sm font-semibold text-foreground">{conn.project_title}</p>}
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
            const cfg  = connStatusConfig[conn.status];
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

// ── Advisor Startup Detail (full page) ────────────────────────────────────────

type DetailTab = 'overview' | 'application' | 'documents' | 'meetings' | 'tasks';

const DURATION_OPTIONS = [
  { label: '30 min',  value: 30 },
  { label: '1 hour',  value: 60 },
  { label: '1.5 hrs', value: 90 },
  { label: '2 hours', value: 120 },
];

function AdvisorStartupDetail({ startup, onBack }: { startup: AdvisorStartup; onBack: () => void }) {
  const [searchParams]              = useSearchParams();
  const initialSubtab: DetailTab    = (() => {
    const p = searchParams.get('subtab') || searchParams.get('panel') || 'overview';
    const valid: DetailTab[] = ['overview', 'application', 'documents', 'meetings', 'tasks'];
    return valid.includes(p as DetailTab) ? (p as DetailTab) : 'overview';
  })();
  const [tab, setTab]               = useState<DetailTab>(initialSubtab);
  const [appDetail, setAppDetail]   = useState<ApplicationDetail | null>(null);
  const [loadingApp, setLoadingApp] = useState(true);
  const [docs, setDocs]             = useState<IncubationDocument[]>([]);
  const [awardLetter, setAwardLetter]   = useState<AwardLetter | null>(null);
  const [awardBlobUrl, setAwardBlobUrl] = useState<string | null>(null);
  const [loadingDocs, setLoadingDocs]   = useState(true);

  // Meetings state
  const [meetings, setMeetings]         = useState<AdvisorMeeting[]>([]);
  const [loadingMeetings, setLoadingMeetings] = useState(true);
  const [showScheduleForm, setShowScheduleForm] = useState(false);
  const [meetingForm, setMeetingForm] = useState({
    title: '', description: '', date: '', time: '', duration_minutes: 60, location: '',
  });
  const [scheduling, setScheduling]   = useState(false);
  const [scheduleError, setScheduleError] = useState('');
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  useEffect(() => {
    if (startup.application_id) {
      applicationService.getApplication(startup.application_id)
        .then(setAppDetail)
        .catch(() => {})
        .finally(() => setLoadingApp(false));
    } else {
      setLoadingApp(false);
    }

    const loadDocs = async () => {
      try {
        const d = await getDocuments(startup.startup_id);
        setDocs(d);
        try {
          const al  = await getAwardLetter(startup.startup_id);
          setAwardLetter(al);
          const url = await fetchPdfBlobUrl(`/incubation/documents/${startup.startup_id}/award-letter/pdf`);
          setAwardBlobUrl(url);
        } catch { /* no award letter yet */ }
      } catch { /* no docs yet */ }
      finally { setLoadingDocs(false); }
    };
    loadDocs();

    getMeetings(startup.startup_id)
      .then(setMeetings)
      .catch(() => {})
      .finally(() => setLoadingMeetings(false));

    return () => { if (awardBlobUrl) URL.revokeObjectURL(awardBlobUrl); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startup.startup_id]);

  const handleSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!meetingForm.title || !meetingForm.date || !meetingForm.time) return;
    setScheduling(true);
    setScheduleError('');
    try {
      const scheduled_at = new Date(`${meetingForm.date}T${meetingForm.time}`).toISOString();
      const created = await scheduleMeeting({
        startup_id: startup.startup_id,
        title: meetingForm.title,
        description: meetingForm.description || undefined,
        scheduled_at,
        duration_minutes: meetingForm.duration_minutes,
        location: meetingForm.location || undefined,
      });
      setMeetings(prev => [...prev, created].sort(
        (a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime()
      ));
      setMeetingForm({ title: '', description: '', date: '', time: '', duration_minutes: 60, location: '' });
      setShowScheduleForm(false);
    } catch (err: unknown) {
      setScheduleError(
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message
        || 'Failed to schedule meeting.'
      );
    } finally {
      setScheduling(false);
    }
  };

  const handleCancel = async (meetingId: string) => {
    setCancellingId(meetingId);
    try {
      const updated = await cancelMeeting(meetingId);
      setMeetings(prev => prev.map(m => m.id === meetingId ? updated : m));
    } catch { /* ignore */ }
    finally { setCancellingId(null); }
  };

  const tabs: { id: DetailTab; label: string }[] = [
    { id: 'overview',    label: 'Overview' },
    { id: 'application', label: 'Application' },
    { id: 'documents',   label: 'Documents' },
    { id: 'meetings',    label: 'Meetings' },
    { id: 'tasks',       label: 'Tasks' },
  ];

  const statusColor = cn(
    'text-[10px] px-2.5 py-1 rounded-full font-black uppercase tracking-widest',
    startup.pipeline_status === 'incubating'
      ? 'bg-green-100 text-green-700'
      : startup.pipeline_status === 'competition_winner'
        ? 'bg-blue-100 text-blue-700'
        : 'bg-amber-100 text-amber-700'
  );

  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">

      {/* Back button */}
      <button onClick={onBack}
        className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition group">
        <ChevronLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
        Back to My Startups
      </button>

      {/* Hero header */}
      <div className="bg-primary rounded-2xl p-8 text-primary-foreground relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -mr-32 -mt-32" />
        <div className="relative flex items-start gap-5">
          <div className="w-16 h-16 rounded-2xl bg-white/20 flex items-center justify-center font-black text-white text-2xl flex-shrink-0">
            {startup.startup_name.slice(0, 2).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <span className={cn('text-[10px] font-black uppercase tracking-wider bg-white/20 px-2 py-0.5 rounded-full', statusColor.split(' ').slice(2).join(' '), 'bg-white/20 text-white')}>
              {startup.pipeline_status.replace(/_/g, ' ')}
            </span>
            <h1 className="text-2xl font-black mt-2 leading-tight">{startup.startup_name}</h1>
            <p className="text-white/80 text-sm mt-1">{startup.innovator_name} · {startup.department}</p>
            <p className="text-white/60 text-xs mt-0.5">
              Stage {startup.pipeline_stage} — {PIPELINE_STAGES[startup.pipeline_stage] ?? 'Unknown'}
            </p>
          </div>
        </div>
      </div>

      {/* Tab bar */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="flex border-b border-border px-2">
          {tabs.map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                'py-4 px-5 text-sm font-semibold border-b-2 transition-colors -mb-px',
                tab === t.id
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Tab content */}
        <div className="p-6">

          {/* ── Overview tab ─────────────────────────────────────────── */}
          {tab === 'overview' && (
            <div className="grid lg:grid-cols-2 gap-6">
              <div className="space-y-5">
                <div className="space-y-3">
                  <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Details</p>
                  {[
                    { label: 'Startup Name', value: startup.startup_name },
                    { label: 'Founder',      value: startup.innovator_name },
                    { label: 'Email',        value: startup.innovator_email },
                    { label: 'Department',   value: startup.department },
                    { label: 'Stage',        value: `${startup.pipeline_stage} — ${PIPELINE_STAGES[startup.pipeline_stage] ?? 'Unknown'}` },
                    { label: 'Status',       value: startup.pipeline_status.replace(/_/g, ' ') },
                  ].map(({ label, value }) => (
                    <div key={label} className="flex items-center justify-between gap-4 py-2.5 border-b border-border/50">
                      <span className="text-xs text-muted-foreground shrink-0">{label}</span>
                      <span className="text-xs font-semibold text-foreground text-right">{value}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Pipeline Progress</p>
                <div className="space-y-2">
                  {Object.entries(PIPELINE_STAGES).map(([stageNum, label]) => {
                    const stage     = Number(stageNum);
                    const isPast    = stage < startup.pipeline_stage;
                    const isCurrent = stage === startup.pipeline_stage;
                    return (
                      <div key={stage} className={cn(
                        'flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs',
                        isCurrent ? 'bg-primary/10 border border-primary/20' : isPast ? 'opacity-50' : 'opacity-30'
                      )}>
                        <div className={cn(
                          'w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0',
                          isCurrent ? 'bg-primary text-primary-foreground' : isPast ? 'bg-green-500 text-white' : 'bg-border text-muted-foreground'
                        )}>
                          {isPast
                            ? <CheckCircle2 size={12} />
                            : <span className="text-[9px] font-black">{stage}</span>
                          }
                        </div>
                        <span className={cn('font-medium', isCurrent && 'font-bold text-primary')}>{label}</span>
                        {isCurrent && <span className="ml-auto text-[9px] font-black text-primary uppercase tracking-wider">Current</span>}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ── Application tab ──────────────────────────────────────── */}
          {tab === 'application' && (
            <div className="space-y-4">
              {loadingApp ? (
                <div className="flex items-center justify-center py-20">
                  <Loader2 className="w-8 h-8 animate-spin text-primary" />
                </div>
              ) : !appDetail ? (
                <div className="text-center py-16 border border-dashed border-border rounded-2xl">
                  <FileText className="w-10 h-10 text-muted-foreground/20 mx-auto mb-3" />
                  <p className="text-muted-foreground text-sm">No application details available.</p>
                </div>
              ) : (
                <>
                  <div className="bg-primary/5 border border-primary/20 rounded-2xl p-4">
                    <p className="font-bold text-foreground">{appDetail.project_title}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {appDetail.full_name} · {appDetail.department}
                    </p>
                    {appDetail.school_college && (
                      <p className="text-xs text-muted-foreground">{appDetail.school_college} · Year {appDetail.year_of_study}</p>
                    )}
                  </div>

                  <div className="grid lg:grid-cols-2 gap-4">
                    {APP_SECTIONS.map(({ title, key }) => {
                      const content = appDetail[key as keyof ApplicationDetail] as string | undefined;
                      if (key === 'application_area') {
                        if (!hasApplicationAreas(content)) return null;
                        return (
                          <div key={key} className="bg-secondary/10 border border-border rounded-2xl p-5 space-y-2">
                            <h4 className="text-[10px] font-black uppercase tracking-[0.15em] text-primary">{title}</h4>
                            <ApplicationAreasDisplay value={content} />
                          </div>
                        );
                      }
                      if (!content) return null;
                      return (
                        <div key={key} className="bg-secondary/10 border border-border rounded-2xl p-5 space-y-2">
                          <h4 className="text-[10px] font-black uppercase tracking-[0.15em] text-primary">{title}</h4>
                          <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">{content}</p>
                        </div>
                      );
                    })}
                  </div>

                  {(appDetail.gantt_chart_original_name || appDetail.budget_table_original_name) && (
                    <div className="bg-secondary/10 border border-border rounded-2xl p-5 space-y-3">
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
            </div>
          )}

          {/* ── Documents tab ────────────────────────────────────────── */}
          {tab === 'documents' && (
            <div className="space-y-4">
              {loadingDocs ? (
                <div className="flex items-center justify-center py-20">
                  <Loader2 className="w-8 h-8 animate-spin text-primary" />
                </div>
              ) : (
                <>
                  <IncubationDocumentForm
                    startupId={startup.startup_id}
                    documents={docs}
                    onRefresh={async () => {
                      const d = await getDocuments(startup.startup_id);
                      setDocs(d);
                    }}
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
                        <a href={getAwardLetterPdfUrl(startup.startup_id)} target="_blank" rel="noreferrer"
                          className="flex items-center gap-1.5 px-3 py-1.5 border border-border rounded-xl text-xs font-medium hover:bg-secondary transition">
                          ↗ Open PDF
                        </a>
                      </div>
                      {awardBlobUrl
                        ? <iframe src={awardBlobUrl} title="Award Letter" className="w-full rounded-xl border border-border" style={{ height: '400px' }} />
                        : <div className="flex items-center justify-center h-20 text-xs text-muted-foreground gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Loading PDF…</div>
                      }
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* ── Meetings tab ─────────────────────────────────────────── */}
          {tab === 'meetings' && (
            <div className="space-y-4">
              {/* Header row */}
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold text-foreground">Scheduled Meetings</p>
                <button
                  onClick={() => { setShowScheduleForm(v => !v); setScheduleError(''); }}
                  className="flex items-center gap-1.5 px-3 py-2 bg-primary text-primary-foreground rounded-xl text-xs font-bold hover:opacity-90 transition"
                >
                  <CalendarPlus className="w-3.5 h-3.5" />
                  {showScheduleForm ? 'Cancel' : 'Schedule Meeting'}
                </button>
              </div>

              {/* Schedule form */}
              {showScheduleForm && (
                <motion.form
                  initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
                  onSubmit={handleSchedule}
                  className="bg-secondary/20 border border-border rounded-2xl p-5 space-y-4"
                >
                  <p className="text-xs font-black uppercase tracking-widest text-muted-foreground">New Meeting</p>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2">
                      <label className="text-xs text-muted-foreground mb-1 block">Title *</label>
                      <input
                        required
                        value={meetingForm.title}
                        onChange={e => setMeetingForm(f => ({ ...f, title: e.target.value }))}
                        placeholder="e.g. Weekly check-in"
                        className="w-full px-3 py-2 border border-border rounded-xl text-sm bg-card focus:ring-2 focus:ring-primary focus:border-primary transition"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground mb-1 block">Date *</label>
                      <input
                        required
                        type="date"
                        value={meetingForm.date}
                        onChange={e => setMeetingForm(f => ({ ...f, date: e.target.value }))}
                        className="w-full px-3 py-2 border border-border rounded-xl text-sm bg-card focus:ring-2 focus:ring-primary focus:border-primary transition"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground mb-1 block">Time *</label>
                      <input
                        required
                        type="time"
                        value={meetingForm.time}
                        onChange={e => setMeetingForm(f => ({ ...f, time: e.target.value }))}
                        className="w-full px-3 py-2 border border-border rounded-xl text-sm bg-card focus:ring-2 focus:ring-primary focus:border-primary transition"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground mb-1 block">Duration</label>
                      <select
                        value={meetingForm.duration_minutes}
                        onChange={e => setMeetingForm(f => ({ ...f, duration_minutes: Number(e.target.value) }))}
                        className="w-full px-3 py-2 border border-border rounded-xl text-sm bg-card focus:ring-2 focus:ring-primary focus:border-primary transition"
                      >
                        {DURATION_OPTIONS.map(o => (
                          <option key={o.value} value={o.value}>{o.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground mb-1 block">Location / Link</label>
                      <input
                        value={meetingForm.location}
                        onChange={e => setMeetingForm(f => ({ ...f, location: e.target.value }))}
                        placeholder="Room 204 or https://meet.google.com/..."
                        className="w-full px-3 py-2 border border-border rounded-xl text-sm bg-card focus:ring-2 focus:ring-primary focus:border-primary transition"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="text-xs text-muted-foreground mb-1 block">Notes</label>
                      <textarea
                        rows={2}
                        value={meetingForm.description}
                        onChange={e => setMeetingForm(f => ({ ...f, description: e.target.value }))}
                        placeholder="Agenda or anything to prepare..."
                        className="w-full px-3 py-2 border border-border rounded-xl text-sm bg-card focus:ring-2 focus:ring-primary focus:border-primary transition resize-none"
                      />
                    </div>
                  </div>

                  {scheduleError && (
                    <p className="text-xs text-red-500 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> {scheduleError}
                    </p>
                  )}

                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => setShowScheduleForm(false)}
                      className="px-4 py-2 text-sm border border-border rounded-xl hover:bg-secondary transition">
                      Cancel
                    </button>
                    <button type="submit" disabled={scheduling}
                      className="px-4 py-2 text-sm bg-primary text-primary-foreground rounded-xl hover:opacity-90 disabled:opacity-50 flex items-center gap-2 transition">
                      {scheduling && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      Confirm Meeting
                    </button>
                  </div>
                </motion.form>
              )}

              {/* Meeting list */}
              {loadingMeetings ? (
                <div className="flex items-center justify-center py-16">
                  <Loader2 className="w-6 h-6 animate-spin text-primary" />
                </div>
              ) : meetings.length === 0 && !showScheduleForm ? (
                <div className="text-center py-16 border border-dashed border-border rounded-2xl">
                  <CalendarClock className="w-10 h-10 text-muted-foreground/20 mx-auto mb-3" />
                  <p className="text-sm text-muted-foreground">No meetings scheduled yet.</p>
                  <button onClick={() => setShowScheduleForm(true)}
                    className="mt-3 text-xs text-primary hover:underline">
                    Schedule the first one →
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {meetings.map(m => {
                    const date  = new Date(m.scheduled_at);
                    const isPast = date < new Date();
                    const isScheduled = m.status === 'scheduled';
                    return (
                      <div key={m.id} className={cn(
                        'flex items-start gap-4 p-4 rounded-2xl border transition-colors',
                        m.status === 'cancelled'
                          ? 'border-border bg-secondary/10 opacity-60'
                          : isPast
                            ? 'border-border bg-secondary/20'
                            : 'border-primary/20 bg-primary/5'
                      )}>
                        {/* Date block */}
                        <div className={cn(
                          'shrink-0 w-12 text-center rounded-xl py-1.5',
                          m.status === 'cancelled' ? 'bg-secondary' : isPast ? 'bg-secondary' : 'bg-primary/10'
                        )}>
                          <p className={cn('text-lg font-black leading-none', m.status === 'cancelled' || isPast ? 'text-muted-foreground' : 'text-primary')}>
                            {date.getDate()}
                          </p>
                          <p className="text-[10px] font-semibold text-muted-foreground uppercase">
                            {date.toLocaleString('en-US', { month: 'short' })}
                          </p>
                        </div>

                        {/* Info */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-sm font-bold text-foreground">{m.title}</p>
                            <span className={cn(
                              'text-[10px] px-2 py-0.5 rounded-full font-black uppercase',
                              m.status === 'cancelled' ? 'bg-red-100 text-red-600'
                                : isPast ? 'bg-secondary text-muted-foreground'
                                : 'bg-green-100 text-green-700'
                            )}>
                              {m.status === 'cancelled' ? 'Cancelled' : isPast ? 'Past' : 'Upcoming'}
                            </span>
                          </div>
                          <div className="flex items-center gap-3 mt-1 flex-wrap">
                            <span className="flex items-center gap-1 text-xs text-muted-foreground">
                              <Clock className="w-3 h-3" />
                              {date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                              {' · '}
                              {DURATION_OPTIONS.find(o => o.value === m.duration_minutes)?.label ?? `${m.duration_minutes} min`}
                            </span>
                            {m.location && (
                              <span className="flex items-center gap-1 text-xs text-muted-foreground truncate max-w-xs">
                                <MapPin className="w-3 h-3 shrink-0" /> {m.location}
                              </span>
                            )}
                          </div>
                          {m.description && (
                            <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed">{m.description}</p>
                          )}
                        </div>

                        {/* Cancel button */}
                        {isScheduled && !isPast && (
                          <button
                            onClick={() => handleCancel(m.id)}
                            disabled={cancellingId === m.id}
                            title="Cancel meeting"
                            className="shrink-0 p-1.5 rounded-lg text-muted-foreground hover:text-red-500 hover:bg-red-50 transition-colors disabled:opacity-40"
                          >
                            {cancellingId === m.id
                              ? <Loader2 className="w-4 h-4 animate-spin" />
                              : <Trash2 className="w-4 h-4" />
                            }
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ── Tasks tab ──────────────────────────────────────────── */}
          {tab === 'tasks' && (
            <TasksPanel startupId={startup.startup_id} />
          )}

        </div>
      </div>
    </motion.div>
  );
}

// ── Startups + Connection Requests ────────────────────────────────────────────

function StartupsView() {
  const [startups, setStartups] = useState<AdvisorStartup[]>([]);
  const [loading, setLoading]   = useState(true);
  const [selected, setSelected] = useState<AdvisorStartup | null>(null);
  const [searchParams]          = useSearchParams();
  const startupIdParam          = searchParams.get('startup');

  // Connection requests state
  const [connections, setConnections] = useState<AdvisorConnection[]>([]);
  const [responding, setResponding]   = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      getAdvisorStartups().then(data => {
        setStartups(data as AdvisorStartup[]);
        if (startupIdParam) {
          const found = data.find((x: AdvisorStartup) => x.startup_id === startupIdParam);
          if (found) setSelected(found);
        }
      }),
      getIncomingConnections().then(data => setConnections(data as AdvisorConnection[])),
    ]).finally(() => setLoading(false));
  }, [startupIdParam]);

  const handleRespond = async (id: string, status: 'accepted' | 'declined') => {
    setResponding(id);
    try {
      await respondConnection(id, status);
      setConnections(prev => prev.filter(c => c.id !== id));
      if (status === 'accepted') {
        const data = await getAdvisorStartups();
        setStartups(data as AdvisorStartup[]);
      }
    } catch { /* ignore */ }
    finally { setResponding(null); }
  };

  if (loading) return <div className="flex items-center justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;

  if (selected) {
    return (
      <AdvisorStartupDetail
        startup={selected}
        onBack={() => {
          setSelected(null);
          const params = new URLSearchParams(window.location.search);
          params.delete('startup');
          params.delete('subtab');
          params.delete('panel');
          window.history.replaceState({}, '', `${window.location.pathname}?${params.toString()}`);
        }}
      />
    );
  }

  const pending = connections.filter(c => c.status === 'pending');

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8">
      {/* My Startups */}
      <div className="space-y-5">
        <div>
          <h2 className="text-xl font-black text-foreground">My Startups</h2>
          <p className="text-sm text-muted-foreground mt-0.5">Click a startup to view its details, application, and incubation documents.</p>
        </div>

        {startups.length === 0 ? (
          <div className="text-center py-20 bg-card border border-dashed border-border rounded-2xl">
            <Building2 className="w-10 h-10 text-muted-foreground/20 mx-auto mb-3" />
            <p className="text-muted-foreground font-medium text-sm">No accepted connections yet.</p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {startups.map((s, i) => (
              <motion.button
                key={s.startup_id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.07 }}
                onClick={() => setSelected(s)}
                className="text-left bg-card border border-border rounded-2xl p-5 space-y-3 hover:border-primary/50 hover:shadow-md transition-all group w-full"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center text-primary font-bold text-sm flex-shrink-0">
                    {s.startup_name.slice(0, 2).toUpperCase()}
                  </div>
                  <span className="text-[10px] px-2.5 py-1 rounded-full font-black uppercase tracking-widest bg-secondary/50 text-muted-foreground">
                    Stage {s.pipeline_stage}
                  </span>
                </div>
                <div>
                  <p className="font-black text-foreground group-hover:text-primary transition-colors">{s.startup_name}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{s.innovator_name}</p>
                  <p className="text-xs text-muted-foreground">{s.department}</p>
                </div>
                <div className="pt-1 border-t border-border flex items-center justify-between">
                  <span className={cn(
                    'text-[10px] px-2.5 py-1 rounded-full font-black uppercase tracking-widest',
                    s.pipeline_status === 'incubating'
                      ? 'bg-green-100 text-green-700'
                      : s.pipeline_status === 'competition_winner'
                        ? 'bg-blue-100 text-blue-700'
                        : 'bg-amber-100 text-amber-700'
                  )}>
                    {s.pipeline_status.replace(/_/g, ' ')}
                  </span>
                  <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
                </div>
              </motion.button>
            ))}
          </div>
        )}
      </div>

      {/* Connection Requests */}
      {pending.length > 0 && (
        <div className="space-y-4 pt-4 border-t border-border">
          <div>
            <h2 className="text-xl font-black text-foreground">Connection Requests ({pending.length})</h2>
            <p className="text-sm text-muted-foreground mt-0.5">Review and respond to advising requests from innovators.</p>
          </div>
          <div className="space-y-3">
            {pending.map((conn, i) => (
              <motion.div key={conn.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
                className="bg-card border border-border rounded-2xl p-5">
                <div className="flex flex-col md:flex-row md:items-start gap-4">
                  <div className="flex items-start gap-4 flex-1 min-w-0">
                    <div className="w-11 h-11 bg-primary/10 rounded-xl flex items-center justify-center text-primary font-bold text-sm flex-shrink-0">
                      {(conn.innovator_name || 'IN').slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-foreground">{conn.innovator_name}</p>
                      <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                        <p className="text-xs text-muted-foreground">{conn.startup_name} · {conn.startup_department}</p>
                        {conn.pipeline_status && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded-full font-black uppercase bg-blue-100 text-blue-700">
                            {stageLabel[conn.pipeline_status] ?? conn.pipeline_status}
                          </span>
                        )}
                      </div>
                      {conn.project_title && <p className="mt-2 text-sm font-semibold text-foreground">{conn.project_title}</p>}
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
                  </div>
                  <div className="flex gap-2 flex-shrink-0 self-end md:self-start">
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
        </div>
      )}
    </motion.div>
  );
}

// ── Resource Library View ─────────────────────────────────────────────────────

type AddMode = 'file' | 'link';

function ResourcesView() {
  const [startups, setStartups] = useState<AdvisorStartup[]>([]);
  const [resources, setResources] = useState<AdvisorResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [filterStartup, setFilterStartup] = useState<string>('');
  const [formStartup, setFormStartup] = useState<string>('');
  const [showForm, setShowForm] = useState(false);
  const [addMode, setAddMode] = useState<AddMode>('file');
  const [fileForm, setFileForm] = useState({ title: '', description: '', resource_type: 'document' as 'video' | 'document', file: null as File | null });
  const [linkForm, setLinkForm] = useState({ title: '', description: '', video_url: '' });
  const [linkPreviewId, setLinkPreviewId] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      getAdvisorStartups().then(s => setStartups(s as AdvisorStartup[])),
      getAdvisorResources().then(r => setResources(r)),
    ]).catch(() => setError('Failed to load data.')).finally(() => setLoading(false));
  }, []);

  const filtered = filterStartup ? resources.filter(r => r.startup_id === filterStartup) : resources;

  function showSuccess(msg: string) {
    setSuccess(msg);
    setTimeout(() => setSuccess(null), 4000);
  }

  async function handleFileUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!fileForm.file || !fileForm.title || !formStartup) {
      setError('Please select a startup, enter a title, and choose a file.');
      return;
    }
    setSubmitting(true); setError(null);
    try {
      const newRes = await uploadResource({ startup_id: formStartup, title: fileForm.title, description: fileForm.description, resource_type: fileForm.resource_type, file: fileForm.file });
      setResources(prev => [newRes, ...prev]);
      setFileForm({ title: '', description: '', resource_type: 'document', file: null });
      setShowForm(false);
      showSuccess('Resource uploaded successfully.');
    } catch { setError('Upload failed. Please try again.'); }
    finally { setSubmitting(false); }
  }

  async function handleLinkAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!linkForm.video_url || !linkForm.title || !formStartup) {
      setError('Please select a startup, enter a title, and paste a YouTube URL.');
      return;
    }
    const ytId = getYouTubeId(linkForm.video_url);
    if (!ytId) { setError('Invalid YouTube URL. Use youtube.com or youtu.be links.'); return; }
    setSubmitting(true); setError(null);
    try {
      const newRes = await addVideoLink({ startup_id: formStartup, title: linkForm.title, description: linkForm.description, video_url: linkForm.video_url });
      setResources(prev => [newRes, ...prev]);
      setLinkForm({ title: '', description: '', video_url: '' });
      setLinkPreviewId(null);
      setShowForm(false);
      showSuccess('Video link added successfully.');
    } catch { setError('Failed to add video link.'); }
    finally { setSubmitting(false); }
  }

  async function handleDelete(id: string) {
    try {
      await deleteResource(id);
      setResources(prev => prev.filter(r => r.id !== id));
    } catch { setError('Failed to delete resource.'); }
  }

  const formatSize = (bytes: number | null) => {
    if (!bytes) return '';
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  if (loading) return (
    <div className="flex items-center justify-center py-20">
      <Loader2 className="w-6 h-6 animate-spin text-primary" />
    </div>
  );

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Resource Library</h2>
          <p className="text-sm text-muted-foreground mt-0.5">Share videos, documents, and YouTube links with your startups.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => { setAddMode('link'); setShowForm(f => !f); }}
            className="flex items-center gap-2 px-4 py-2 border border-border rounded-xl text-sm font-semibold hover:bg-secondary/50 transition">
            <Video className="w-4 h-4 text-red-500" /> Add YouTube Link
          </button>
          <button onClick={() => { setAddMode('file'); setShowForm(f => !f); }}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-xl text-sm font-semibold hover:opacity-90 transition">
            <Upload className="w-4 h-4" /> Upload File
          </button>
        </div>
      </div>

      {error && <div className="bg-destructive/10 border border-destructive/30 rounded-xl p-3 text-sm text-destructive">{error}</div>}
      {success && <div className="bg-primary/10 border border-primary/30 rounded-xl p-3 text-sm text-primary font-medium">{success}</div>}

      {/* Startup selector (shared between both forms) */}
      {showForm && (
        <div className="bg-card border border-border rounded-2xl p-6 space-y-4">
          {/* Mode toggle */}
          <div className="flex gap-1 p-1 bg-secondary/30 rounded-xl w-fit">
            {(['file', 'link'] as AddMode[]).map(m => (
              <button key={m} type="button" onClick={() => setAddMode(m)}
                className={cn('px-4 py-1.5 rounded-lg text-xs font-semibold transition', addMode === m ? 'bg-card shadow text-foreground' : 'text-muted-foreground hover:text-foreground')}>
                {m === 'file' ? 'Upload File' : 'YouTube Link'}
              </button>
            ))}
          </div>

          <div>
            <label className="text-xs font-semibold text-muted-foreground mb-1 block">Startup *</label>
            <select value={formStartup} onChange={e => setFormStartup(e.target.value)} required
              className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none">
              <option value="">Select a startup…</option>
              {startups.map(s => <option key={s.startup_id} value={s.startup_id}>{s.startup_name}</option>)}
            </select>
          </div>

          {addMode === 'file' ? (
            <form onSubmit={handleFileUpload} className="space-y-4">
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-muted-foreground mb-1 block">Type *</label>
                  <select value={fileForm.resource_type} onChange={e => setFileForm(f => ({ ...f, resource_type: e.target.value as 'video' | 'document' }))}
                    className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none">
                    <option value="document">Document (PDF, DOCX, XLSX)</option>
                    <option value="video">Video File (MP4, WEBM, MOV)</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-muted-foreground mb-1 block">Title *</label>
                  <input value={fileForm.title} onChange={e => setFileForm(f => ({ ...f, title: e.target.value }))} required
                    placeholder="e.g. Business Model Canvas Template"
                    className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none" />
                </div>
                <div className="md:col-span-2">
                  <label className="text-xs font-semibold text-muted-foreground mb-1 block">Description</label>
                  <textarea value={fileForm.description} onChange={e => setFileForm(f => ({ ...f, description: e.target.value }))} rows={2}
                    placeholder="Brief description…"
                    className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none resize-none" />
                </div>
                <div className="md:col-span-2">
                  <label className="text-xs font-semibold text-muted-foreground mb-1 block">File * (max {fileForm.resource_type === 'video' ? '200 MB' : '10 MB'})</label>
                  <input type="file" required onChange={e => setFileForm(f => ({ ...f, file: e.target.files?.[0] ?? null }))}
                    accept={fileForm.resource_type === 'video' ? 'video/mp4,video/webm,video/ogg,video/quicktime' : '.pdf,.docx,.xlsx,.doc,.xls'}
                    className="w-full text-sm text-muted-foreground file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-primary/10 file:text-primary hover:file:bg-primary/20 cursor-pointer" />
                </div>
              </div>
              <div className="flex gap-3">
                <button type="submit" disabled={submitting}
                  className="flex items-center gap-2 px-5 py-2 bg-primary text-primary-foreground rounded-xl text-sm font-semibold hover:opacity-90 transition disabled:opacity-50">
                  {submitting ? <><Loader2 className="w-4 h-4 animate-spin" /> Uploading…</> : <><Upload className="w-4 h-4" /> Upload</>}
                </button>
                <button type="button" onClick={() => setShowForm(false)}
                  className="px-4 py-2 rounded-xl border border-border text-sm font-medium text-muted-foreground hover:bg-secondary/50 transition">
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleLinkAdd} className="space-y-4">
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-muted-foreground mb-1 block">Title *</label>
                  <input value={linkForm.title} onChange={e => setLinkForm(f => ({ ...f, title: e.target.value }))} required
                    placeholder="e.g. How to Pitch to Investors"
                    className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-muted-foreground mb-1 block">YouTube URL *</label>
                  <input value={linkForm.video_url} onChange={e => {
                    const v = e.target.value;
                    setLinkForm(f => ({ ...f, video_url: v }));
                    setLinkPreviewId(getYouTubeId(v));
                  }} required placeholder="https://youtube.com/watch?v=..."
                    className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none" />
                </div>
                <div className="md:col-span-2">
                  <label className="text-xs font-semibold text-muted-foreground mb-1 block">Description</label>
                  <textarea value={linkForm.description} onChange={e => setLinkForm(f => ({ ...f, description: e.target.value }))} rows={2}
                    placeholder="What will the startup learn from this video?"
                    className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none resize-none" />
                </div>
              </div>
              {/* Live thumbnail preview */}
              {linkPreviewId && (
                <div className="relative rounded-xl overflow-hidden border border-border w-full max-w-xs">
                  <img src={getYouTubeThumbnail(linkPreviewId)} alt="Video thumbnail"
                    className="w-full aspect-video object-cover" />
                  <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                    <div className="w-12 h-12 bg-red-600 rounded-full flex items-center justify-center shadow-lg">
                      <div className="w-0 h-0 border-t-[8px] border-t-transparent border-l-[16px] border-l-white border-b-[8px] border-b-transparent ml-1" />
                    </div>
                  </div>
                </div>
              )}
              <div className="flex gap-3">
                <button type="submit" disabled={submitting || !linkPreviewId}
                  className="flex items-center gap-2 px-5 py-2 bg-primary text-primary-foreground rounded-xl text-sm font-semibold hover:opacity-90 transition disabled:opacity-50">
                  {submitting ? <><Loader2 className="w-4 h-4 animate-spin" /> Adding…</> : <><Video className="w-4 h-4" /> Add Video</>}
                </button>
                <button type="button" onClick={() => setShowForm(false)}
                  className="px-4 py-2 rounded-xl border border-border text-sm font-medium text-muted-foreground hover:bg-secondary/50 transition">
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Filter */}
      <div className="flex items-center gap-3">
        <select value={filterStartup} onChange={e => setFilterStartup(e.target.value)}
          className="px-3 py-2 rounded-xl border border-border bg-background text-sm text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none">
          <option value="">All Startups</option>
          {startups.map(s => <option key={s.startup_id} value={s.startup_id}>{s.startup_name}</option>)}
        </select>
        <span className="text-xs text-muted-foreground">{filtered.length} resource{filtered.length !== 1 ? 's' : ''}</span>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-card border border-border rounded-2xl p-12 flex flex-col items-center text-center">
          <FolderOpen className="w-10 h-10 text-muted-foreground/30 mb-3" />
          <p className="text-sm font-semibold text-foreground">No resources yet</p>
          <p className="text-xs text-muted-foreground mt-1">Upload a file or add a YouTube link to help a startup.</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {filtered.map(r => {
            const ytId = r.resource_type === 'video_link' && r.video_url ? getYouTubeId(r.video_url) : null;
            return (
              <motion.div key={r.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                className="bg-card border border-border rounded-2xl overflow-hidden">
                {/* YouTube thumbnail strip */}
                {ytId && (
                  <div className="relative w-full aspect-video bg-black">
                    <img src={getYouTubeThumbnail(ytId)} alt={r.title}
                      className="w-full h-full object-cover opacity-90" />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="w-14 h-14 bg-red-600/90 rounded-full flex items-center justify-center shadow-xl backdrop-blur-sm">
                        <div className="w-0 h-0 border-t-[10px] border-t-transparent border-l-[20px] border-l-white border-b-[10px] border-b-transparent ml-1" />
                      </div>
                    </div>
                    <a href={r.video_url!} target="_blank" rel="noopener noreferrer" className="absolute inset-0" aria-label="Open on YouTube" />
                  </div>
                )}
                <div className="p-4 flex gap-3">
                  {!ytId && (
                    <div className={cn('w-9 h-9 rounded-lg flex items-center justify-center shrink-0',
                      r.resource_type === 'video' ? 'bg-purple-100' : 'bg-blue-100')}>
                      {r.resource_type === 'video'
                        ? <Video className="w-4 h-4 text-purple-600" />
                        : <FileText className="w-4 h-4 text-blue-600" />}
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-foreground truncate">{r.title}</p>
                    <p className="text-xs text-muted-foreground">{r.startup_name}</p>
                    {r.description && <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{r.description}</p>}
                    <div className="flex items-center gap-3 mt-1.5">
                      {r.resource_type === 'video_link' && r.video_url ? (
                        <a href={r.video_url} target="_blank" rel="noopener noreferrer"
                          className="flex items-center gap-1 text-[10px] font-semibold text-red-500 hover:underline">
                          <ExternalLink className="w-3 h-3" /> YouTube
                        </a>
                      ) : r.file_url ? (
                        <>
                          <span className="text-[10px] text-muted-foreground">{formatSize(r.file_size_bytes)}</span>
                          <a href={getFileUrl(r.file_url)} target="_blank" rel="noopener noreferrer"
                            className="flex items-center gap-1 text-[10px] font-semibold text-primary hover:underline">
                            <ExternalLink className="w-3 h-3" /> Open
                          </a>
                        </>
                      ) : null}
                    </div>
                  </div>
                  <button onClick={() => handleDelete(r.id)}
                    className="text-muted-foreground hover:text-destructive transition shrink-0 self-start">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}

// ── Document Reviews View ─────────────────────────────────────────────────────

const reviewStatusConfig: Record<string, { label: string; color: string }> = {
  pending:            { label: 'Pending',           color: 'bg-amber-100 text-amber-700' },
  in_review:          { label: 'In Review',         color: 'bg-blue-100 text-blue-700' },
  reviewed:           { label: 'Reviewed',          color: 'bg-green-100 text-green-700' },
  revision_requested: { label: 'Revision Needed',   color: 'bg-orange-100 text-orange-700' },
};

function DocumentReviewsView() {
  const [reviews, setReviews] = useState<BdDocumentReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [commenting, setCommenting] = useState<string | null>(null);
  const [comment, setComment] = useState('');
  const [commentStatus, setCommentStatus] = useState<'in_review' | 'reviewed' | 'revision_requested'>('reviewed');
  const [commentFile, setCommentFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getReviewSubmissions()
      .then(setReviews)
      .catch(() => setError('Failed to load submissions.'))
      .finally(() => setLoading(false));
  }, []);

  async function handleComment(reviewId: string) {
    if (!comment.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      await commentOnReview(reviewId, comment.trim(), commentStatus, commentFile ?? undefined);
      const updated = await getReviewSubmissions();
      setReviews(updated);
      setComment('');
      setCommentFile(null);
      setCommenting(null);
    } catch {
      setError('Failed to post comment.');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return (
    <div className="flex items-center justify-center py-20">
      <Loader2 className="w-6 h-6 animate-spin text-primary" />
    </div>
  );

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground">Document Reviews</h2>
        <p className="text-sm text-muted-foreground mt-0.5">Review documents submitted by your startups and provide feedback.</p>
      </div>

      {error && <div className="bg-destructive/10 border border-destructive/30 rounded-xl p-3 text-sm text-destructive">{error}</div>}

      {reviews.length === 0 ? (
        <div className="bg-card border border-border rounded-2xl p-12 flex flex-col items-center text-center">
          <MessageSquare className="w-10 h-10 text-muted-foreground/30 mb-3" />
          <p className="text-sm font-semibold text-foreground">No submissions yet</p>
          <p className="text-xs text-muted-foreground mt-1">Your startups haven't submitted any documents for review.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {reviews.map(review => {
            const isExpanded = expanded === review.id;
            const statusCfg = reviewStatusConfig[review.status] ?? { label: review.status, color: 'bg-secondary text-muted-foreground' };
            return (
              <div key={review.id} className="bg-card border border-border rounded-2xl overflow-hidden">
                {/* Header row */}
                <button className="w-full flex items-center gap-4 p-5 hover:bg-secondary/30 transition text-left"
                  onClick={() => setExpanded(isExpanded ? null : review.id)}>
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-foreground truncate">{review.title}</p>
                    <p className="text-xs text-muted-foreground">{review.startup_name} · {review.innovator_name}</p>
                  </div>
                  <span className={cn('text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0', statusCfg.color)}>{statusCfg.label}</span>
                  {isExpanded ? <ChevronUp className="w-4 h-4 text-muted-foreground shrink-0" /> : <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" />}
                </button>

                {isExpanded && (
                  <div className="border-t border-border p-5 space-y-4">
                    {review.description && (
                      <p className="text-sm text-muted-foreground">{review.description}</p>
                    )}
                    <a href={getFileUrl(review.file_url)}
                      target="_blank" rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-2 bg-primary/10 text-primary rounded-xl text-sm font-semibold hover:bg-primary/20 transition">
                      <Download className="w-4 h-4" /> {review.file_name}
                    </a>

                    {/* Comment thread */}
                    {review.comments.length > 0 && (
                      <div className="space-y-3">
                        <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Comments</p>
                        {review.comments.map(c => (
                          <div key={c.id} className={cn('flex gap-3', c.author_role === 'advisor' ? 'flex-row-reverse' : '')}>
                            <div className={cn('w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-[10px] font-bold',
                              c.author_role === 'advisor' ? 'bg-primary text-primary-foreground' : 'bg-secondary text-foreground')}>
                              {c.author_role === 'advisor' ? 'ME' : 'IN'}
                            </div>
                            <div className={cn('max-w-[80%] rounded-2xl px-4 py-2.5 text-sm',
                              c.author_role === 'advisor' ? 'bg-primary/10 text-foreground' : 'bg-secondary text-foreground')}>
                              <p>{c.comment}</p>
                              {c.file_url && (
                                <a href={getFileUrl(c.file_url!)}
                                  target="_blank" rel="noopener noreferrer"
                                  className="flex items-center gap-1 mt-1.5 text-xs font-semibold text-primary hover:underline">
                                  <Download className="w-3 h-3" /> {c.file_name}
                                </a>
                              )}
                              <p className="text-[10px] text-muted-foreground mt-1">{new Date(c.created_at).toLocaleString()}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Comment form */}
                    {commenting === review.id ? (
                      <div className="space-y-3 bg-secondary/20 rounded-xl p-4">
                        <div className="flex gap-3">
                          <div>
                            <label className="text-xs font-semibold text-muted-foreground mb-1 block">Set Status</label>
                            <select value={commentStatus} onChange={e => setCommentStatus(e.target.value as typeof commentStatus)}
                              className="px-3 py-1.5 rounded-lg border border-border bg-background text-xs text-foreground outline-none focus:ring-2 focus:ring-primary/20">
                              <option value="in_review">In Review</option>
                              <option value="reviewed">Reviewed ✓</option>
                              <option value="revision_requested">Needs Revision</option>
                            </select>
                          </div>
                        </div>
                        <textarea value={comment} onChange={e => setComment(e.target.value)} rows={3}
                          placeholder="Write your feedback…"
                          className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none resize-none" />
                        <div>
                          <label className="text-xs font-semibold text-muted-foreground mb-1 block">Attach file (optional)</label>
                          <input type="file" onChange={e => setCommentFile(e.target.files?.[0] ?? null)}
                            accept=".pdf,.docx,.xlsx,.png,.jpg"
                            className="text-xs text-muted-foreground file:mr-2 file:py-1 file:px-2 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-primary/10 file:text-primary cursor-pointer" />
                        </div>
                        <div className="flex gap-2">
                          <button onClick={() => handleComment(review.id)} disabled={submitting || !comment.trim()}
                            className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-xl text-xs font-semibold hover:opacity-90 transition disabled:opacity-50">
                            {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />} Post Feedback
                          </button>
                          <button onClick={() => { setCommenting(null); setComment(''); setCommentFile(null); }}
                            className="px-3 py-2 rounded-xl border border-border text-xs font-medium text-muted-foreground hover:bg-secondary/50 transition">
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button onClick={() => setCommenting(review.id)}
                        className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-xl text-sm font-semibold hover:opacity-90 transition">
                        <MessageSquare className="w-4 h-4" /> Add Feedback
                      </button>
                    )}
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

// ── Root ──────────────────────────────────────────────────────────────────────

export function AdvisorDashboard() {
  const { user }      = useAuth();
  const [searchParams] = useSearchParams();
  const activeTab     = searchParams.get('tab') || 'overview';
  const [startups, setStartups]                     = useState<AdvisorStartup[]>([]);
  const [pendingConnections, setPendingConnections] = useState(0);

  const firstName = user?.name?.split(' ')[0] || 'Advisor';

  useEffect(() => {
    Promise.all([
      getAdvisorStartups().then(s => setStartups(s as AdvisorStartup[])).catch(() => {}),
      getIncomingConnections().then(c => setPendingConnections(c.filter((x: AdvisorConnection) => x.status === 'pending').length)).catch(() => {}),
    ]);
  }, []);

  return (
    <div className="space-y-6">
      {activeTab === 'overview'     && <OverviewView userName={firstName} startupCount={startups.length} pendingConnections={pendingConnections} startups={startups} />}
      {activeTab === 'projects'     && <BrowseProjectsView />}
      {activeTab === 'startups'     && <StartupsView />}
      {activeTab === 'connections'  && <ConnectionsView />}
      {activeTab === 'resources'    && <ResourcesView />}
      {activeTab === 'reviews'      && <DocumentReviewsView />}
      {!['overview', 'projects', 'startups', 'connections', 'resources', 'reviews'].includes(activeTab) && (
        <OverviewView userName={firstName} startupCount={startups.length} pendingConnections={pendingConnections} startups={startups} />
      )}
    </div>
  );
}
