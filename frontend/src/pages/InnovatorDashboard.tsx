import { useState, useEffect, useCallback } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import {
  Upload, ClipboardCheck, FlaskConical, Trophy, Building2,
  GraduationCap, Calendar,
  FileText, ChevronRight, Clock, User, AlertCircle,
  CheckCircle2, XCircle, Loader2, FolderOpen,
  FileEdit, Send, Eye, Download, Plus,
  Package, BarChart2, Crown, UserPlus, UserMinus,
  CalendarClock, MapPin, Video, MessageSquare, ExternalLink,
  Sparkles, RefreshCw,
} from 'lucide-react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';
import { useAuth } from '@/context/AuthContext';
import { applicationService } from '@/services/applicationService';
import type { DashboardStats, ApplicationSummary, ApplicationDetail } from '@/services/applicationService';
import { cn } from '@/lib/utils';
import { getFileUrl } from '@/lib/api';
import { getYouTubeId, getYouTubeThumbnail, getYouTubeEmbedUrl } from '@/lib/youtube';
import {
  listEvents, registerForEvent, cancelRegistration,
  type EventItem,
} from '@/services/eventService';
import { getDocuments, getAwardLetter, fetchPdfBlobUrl } from '@/services/incubationDocService';
import { getGrants, createGrantRequest, submitEvidence } from '@/services/grantService';
import type { AwardLetter } from '@/types';
import { IncubationDocumentForm } from '@/components/IncubationDocumentForm';
import type { IncubationDocument, GrantSummary } from '@/types';
import { listRequests, createRequest, resubmitRequest, listResourceListings, type ResourceRequest, type ResourceListing } from '@/services/resourceService';
import {
  getProgress, listPeriods, getMyPeriodStatus, getMyAssessmentDetail, getMyProgressReports,
  type EvaluationPeriod, type PeriodStatus, type DetailedAssessment,
} from '@/services/evaluationService';
import { ProgressReportForm } from '@/components/ProgressReportForm';
import { AssessmentDetailCard } from '@/components/AssessmentDetailCard';
import { getWindowStatus, type WindowStatus } from '@/services/windowService';
import { listOpportunities, type PublishedOpportunity } from '@/services/opportunityService';
import { getOpenCompetitions, registerForCompetition, unregisterFromCompetition, type InnovatorCompetition, type EligibilityDetail } from '@/services/competitionService';
import {
  getStartupMeetings, getStartupResources, getMyReviewSubmissions,
  submitDocumentReview, replyToReview,
  type AdvisorMeeting, type AdvisorResource, type BdDocumentReview,
} from '@/services/advisorService';
import { ApplicationAreasDisplay } from '@/components/ApplicationAreasDisplay';
import { TasksPanel } from '@/components/TasksPanel';

console.log('[InnovatorDashboard] File loaded and executing');

// Helper components defined within the same file to ensure they are available
const statusConfig: Record<string, { label: string; color: string; icon: React.ElementType }> = {
  draft: { label: 'In Progress', color: 'bg-amber-100 text-amber-700', icon: FileEdit },
  submitted: { label: 'Submitted', color: 'bg-blue-100 text-blue-700', icon: Send },
  under_review: { label: 'Under Review', color: 'bg-amber-100 text-amber-700', icon: Eye },
  approved: { label: 'Approved', color: 'bg-green-100 text-green-700', icon: CheckCircle2 },
  rejected: { label: 'Rejected', color: 'bg-red-100 text-red-700', icon: XCircle },
  revision_requested: { label: 'Revision Needed', color: 'bg-orange-100 text-orange-700', icon: AlertCircle },
};



// Returns the period the innovator should currently be working on.
// submittedPeriodIds: periods where the innovator has already filed a progress report.
// evaluatedPeriodIds: periods where the mentor has submitted an assessment.
// A future quarter unlocks early only after the mentor evaluates the previous quarter.
function findActivePeriod(
  periods: EvaluationPeriod[],
  submittedPeriodIds: Set<string>,
  evaluatedPeriodIds: Set<string>,
): EvaluationPeriod | null {
  const now = new Date();
  const sorted = [...periods].sort((a, b) => (a.quarter ?? 99) - (b.quarter ?? 99));

  for (const p of sorted) {
    if (now > new Date(p.end_date)) continue;

    const hasReport = submittedPeriodIds.has(p.id);
    const hasAssessment = evaluatedPeriodIds.has(p.id);
    if (hasReport && hasAssessment) continue; // quarter fully complete

    if (now >= new Date(p.start_date)) return p; // time-based open

    // Early access: mentor evaluated the previous quarter in the same cycle
    if (p.quarter && p.quarter > 1 && p.cycle_id) {
      const prev = sorted.find(pp => pp.quarter === p.quarter! - 1 && pp.cycle_id === p.cycle_id);
      if (prev && evaluatedPeriodIds.has(prev.id)) return p;
    }
  }

  // Fallback: show most recent submitted period still within its window (awaiting evaluation)
  for (const p of [...sorted].reverse()) {
    if (submittedPeriodIds.has(p.id) && now <= new Date(p.end_date)) return p;
  }

  return null;
}

// ── Incubation View ───────────────────────────────────────────────────────────

function IncubationView({ startupId, isWinner, initialSubTab }: { startupId: string | null; isWinner: boolean; initialSubTab?: string }) {
  const [docs, setDocs] = useState<IncubationDocument[]>([]);
  const [grantSummary, setGrantSummary] = useState<GrantSummary | null>(null);
  const [awardLetter, setAwardLetter] = useState<AwardLetter | null>(null);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const validSubTabs = ['development', 'documents', 'grants', 'meetings', 'tasks'] as const;
  const defaultSubTab = isWinner ? 'documents' : 'development';
  const resolvedInitial = validSubTabs.includes(initialSubTab as typeof validSubTabs[number])
    ? (initialSubTab as typeof validSubTabs[number])
    : defaultSubTab;
  const [subTab, setSubTab] = useState<'development' | 'documents' | 'grants' | 'meetings' | 'tasks'>(resolvedInitial);
  const [meetings, setMeetings] = useState<AdvisorMeeting[]>([]);
  const [loadingMeetings, setLoadingMeetings] = useState(true);
  const [showGrantForm, setShowGrantForm] = useState(false);
  const [grantForm, setGrantForm] = useState({ amount: '', purpose: '' });
  const [submittingGrant, setSubmittingGrant] = useState(false);
  const [grantError, setGrantError] = useState('');
  const [showEvidenceFor, setShowEvidenceFor] = useState<string | null>(null);
  const [evidenceForm, setEvidenceForm] = useState({
    description: '',
    evidence_type: 'receipt',
    spent_at: '',
    expense_items: [{ description: '', amount: '' }] as { description: string; amount: string }[],
  });
  const [evidenceFiles, setEvidenceFiles] = useState<File[]>([]);
  const [submittingEvidence, setSubmittingEvidence] = useState(false);
  const [evidenceError, setEvidenceError] = useState('');
  const [refreshingGrants, setRefreshingGrants] = useState(false);
  const [checkingAward, setCheckingAward] = useState(false);
  const [awardError, setAwardError] = useState<string | null>(null);
  // Business Development
  const [bdResources, setBdResources] = useState<AdvisorResource[]>([]);
  const [bdReviews, setBdReviews] = useState<BdDocumentReview[]>([]);
  const [bdLoading, setBdLoading] = useState(false);
  const [bdReviewForm, setBdReviewForm] = useState({ title: '', description: '', file: null as File | null });
  const [bdSubmitting, setBdSubmitting] = useState(false);
  const [bdError, setBdError] = useState<string | null>(null);
  const [bdSuccess, setBdSuccess] = useState<string | null>(null);
  const [bdShowSubmit, setBdShowSubmit] = useState(false);
  const [bdReplyTarget, setBdReplyTarget] = useState<string | null>(null);
  const [bdReplyText, setBdReplyText] = useState('');
  const [bdReplyFile, setBdReplyFile] = useState<File | null>(null);
  const [bdReplySubmitting, setBdReplySubmitting] = useState(false);
  const [playingVideoId, setPlayingVideoId] = useState<string | null>(null);

  const fetchAwardLetter = useCallback(async () => {
    if (!startupId) return;
    setAwardError(null);
    try {
      const letter = await getAwardLetter(startupId);
      setAwardLetter(letter);
    } catch (e: unknown) {
      setAwardLetter(null);
      const axErr = e as { response?: { status?: number; data?: { error?: { message?: string } } } };
      const status = axErr?.response?.status;
      const msg = axErr?.response?.data?.error?.message;
      if (status === 404) {
        setAwardError('Award letter not found in the system yet. Ask your mentor to re-issue it.');
      } else if (status === 403) {
        setAwardError('Access denied (403). Your account may not be linked to this startup correctly.');
      } else if (status === 401) {
        setAwardError('Session expired (401). Please refresh the page and log in again.');
      } else {
        setAwardError(msg || `Unexpected error${status ? ` (${status})` : ''}. Try again or contact support.`);
      }
    }
  }, [startupId]);

  const loadAll = useCallback(async () => {
    if (!startupId) { setLoadingDocs(false); return; }
    try {
      const [d, g] = await Promise.all([getDocuments(startupId), getGrants(startupId)]);
      setDocs(d);
      setGrantSummary(g);
    } catch { /* best-effort */ }
    finally { setLoadingDocs(false); }
    fetchAwardLetter();
  }, [startupId, fetchAwardLetter]);

  useEffect(() => { loadAll(); }, [loadAll]);

  useEffect(() => {
    if (!startupId) { setLoadingMeetings(false); return; }
    getStartupMeetings(startupId)
      .then(setMeetings)
      .catch(() => {})
      .finally(() => setLoadingMeetings(false));
  }, [startupId]);

  const loadBdData = useCallback(async () => {
    if (!startupId) return;
    setBdLoading(true);
    try {
      const [res, rev] = await Promise.all([
        getStartupResources(startupId),
        getMyReviewSubmissions(startupId),
      ]);
      setBdResources(res);
      setBdReviews(rev);
    } catch { /* best-effort */ }
    finally { setBdLoading(false); }
  }, [startupId]);

  useEffect(() => {
    if (subTab === 'development') loadBdData();
  }, [subTab, loadBdData]);

  const allDocsApproved = docs.length === 3 && docs.every(d => ['approved', 'mentor_approved'].includes(d.status));

  const handleBdSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!startupId || !bdReviewForm.file || !bdReviewForm.title) {
      setBdError('Title and file are required.');
      return;
    }
    setBdSubmitting(true);
    setBdError(null);
    try {
      await submitDocumentReview({ startup_id: startupId, title: bdReviewForm.title, description: bdReviewForm.description, file: bdReviewForm.file });
      setBdReviewForm({ title: '', description: '', file: null });
      setBdShowSubmit(false);
      setBdSuccess('Document submitted for review.');
      setTimeout(() => setBdSuccess(null), 4000);
      await loadBdData();
    } catch {
      setBdError('Failed to submit document. Please try again.');
    } finally {
      setBdSubmitting(false);
    }
  };

  const handleBdReply = async (reviewId: string) => {
    if (!bdReplyText.trim()) return;
    setBdReplySubmitting(true);
    try {
      await replyToReview(reviewId, bdReplyText.trim(), bdReplyFile ?? undefined);
      setBdReplyText('');
      setBdReplyFile(null);
      setBdReplyTarget(null);
      await loadBdData();
    } catch {
      setBdError('Failed to post reply.');
    } finally {
      setBdReplySubmitting(false);
    }
  };

  const handleGrantSubmit = async () => {
    if (!startupId || !grantForm.amount || !grantForm.purpose) return;
    const amt = parseFloat(grantForm.amount);
    if (isNaN(amt) || amt <= 0) {
      setGrantError('Amount must be a positive number.');
      return;
    }
    const grantTotal = grantSummary?.grant_total ?? 0;
    if (amt > grantTotal) {
      setGrantError(`Amount cannot exceed the grant limit of ${grantTotal.toLocaleString()} ETB.`);
      return;
    }
    if (amt > remaining) {
      setGrantError(`Amount exceeds remaining balance of ${remaining.toLocaleString()} ETB.`);
      return;
    }
    setSubmittingGrant(true);
    setGrantError('');
    try {
      await createGrantRequest(startupId, { amount: amt, purpose: grantForm.purpose });
      setShowGrantForm(false);
      setGrantForm({ amount: '', purpose: '' });
      await loadAll();
    } catch (e: unknown) {
      setGrantError((e as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message || 'Failed to submit request.');
    } finally {
      setSubmittingGrant(false);
    }
  };

  const refreshGrants = async () => {
    if (!startupId) return;
    setRefreshingGrants(true);
    try {
      const g = await getGrants(startupId);
      setGrantSummary(g);
    } catch { /* silent */ }
    finally { setRefreshingGrants(false); }
  };

  const handleSubTabChange = (tab: 'development' | 'documents' | 'grants' | 'meetings' | 'tasks') => {
    setSubTab(tab);
    if (tab === 'grants' && startupId) {
      refreshGrants();
    }
  };

  const closeEvidenceModal = () => {
    setShowEvidenceFor(null);
    setEvidenceFiles([]);
    setEvidenceError('');
    setEvidenceForm({ description: '', evidence_type: 'receipt', spent_at: '', expense_items: [{ description: '', amount: '' }] });
  };

  const handleEvidenceSubmit = async () => {
    if (!showEvidenceFor || !evidenceForm.description.trim()) {
      setEvidenceError('Description is required.');
      return;
    }
    setSubmittingEvidence(true);
    setEvidenceError('');
    try {
      const fd = new FormData();
      fd.append('description', evidenceForm.description.trim());
      fd.append('evidence_type', evidenceForm.evidence_type);
      if (evidenceForm.spent_at) fd.append('spent_at', evidenceForm.spent_at);
      const validItems = evidenceForm.expense_items.filter(i => i.description.trim() && parseFloat(i.amount) > 0);
      if (validItems.length) {
        fd.append('expense_items', JSON.stringify(validItems.map(i => ({ description: i.description.trim(), amount: parseFloat(i.amount) }))));
      }
      evidenceFiles.forEach(f => fd.append('files', f));
      await submitEvidence(showEvidenceFor, fd);
      closeEvidenceModal();
      await loadAll();
    } catch (e: unknown) {
      setEvidenceError((e as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message || 'Failed to submit evidence.');
    } finally {
      setSubmittingEvidence(false);
    }
  };

  if (!startupId) {
    return (
      <div className="text-center py-20 bg-card border border-border rounded-2xl">
        <Building2 className="w-10 h-10 text-muted-foreground/20 mx-auto mb-3" />
        <p className="text-muted-foreground font-medium text-sm">Incubation features are available once your application is approved and your startup enters the incubation stage.</p>
      </div>
    );
  }

  if (loadingDocs) {
    return <div className="flex items-center justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  }

  const grantStatusColors: Record<string, string> = {
    pending: 'bg-amber-100 text-amber-700',
    pending_uil: 'bg-blue-100 text-blue-700',
    pending_vp: 'bg-purple-100 text-purple-700',
    awaiting_evidence: 'bg-green-100 text-green-700',
    evidence_pending: 'bg-teal-100 text-teal-700',
    evidence_approved: 'bg-green-100 text-green-800',
    approved: 'bg-green-100 text-green-700',
    rejected: 'bg-red-100 text-red-700',
  };

  const grantStatusLabel: Record<string, string> = {
    pending: 'Pending Review',
    pending_uil: 'Pending UIL Approval',
    pending_vp: 'Pending VP Approval',
    awaiting_evidence: 'Approved — Submit Evidence',
    evidence_pending: 'Evidence Under Review',
    evidence_approved: 'Evidence Approved',
    approved: 'Approved',
    rejected: 'Rejected',
  };

  const hasPendingGrant = grantSummary?.requests.some(r =>
    ['pending', 'pending_uil', 'pending_vp'].includes(r.status)
  ) ?? false;

  const hasEvidenceBlocked = grantSummary?.requests.some(r =>
    ['awaiting_evidence', 'evidence_pending'].includes(r.status)
  ) ?? false;

  const remaining = grantSummary?.grant_remaining ?? 0;
  const canRequestGrant = allDocsApproved && !hasPendingGrant && !hasEvidenceBlocked && remaining > 0;

  return (
    <div className="space-y-4">
      {/* Sub-tabs */}
      <div className="flex gap-1 bg-secondary/30 border border-border rounded-xl p-1 w-fit flex-wrap">
        <button onClick={() => handleSubTabChange('development')}
          className={cn('px-4 py-1.5 rounded-lg text-sm font-semibold transition-colors',
            subTab === 'development' ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'
          )}>
          Business Development
        </button>
        {isWinner && (
          <>
            <button onClick={() => handleSubTabChange('documents')}
              className={cn('px-4 py-1.5 rounded-lg text-sm font-semibold transition-colors',
                subTab === 'documents' ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'
              )}>
              Documents
            </button>
            <button onClick={() => handleSubTabChange('grants')}
              className={cn('px-4 py-1.5 rounded-lg text-sm font-semibold transition-colors',
                subTab === 'grants' ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'
              )}>
              Grants
            </button>
          </>
        )}
        <button onClick={() => handleSubTabChange('meetings')}
          className={cn('px-4 py-1.5 rounded-lg text-sm font-semibold transition-colors flex items-center gap-1.5',
            subTab === 'meetings' ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'
          )}>
          Meetings
          {meetings.filter(m => m.status === 'scheduled' && new Date(m.scheduled_at) >= new Date()).length > 0 && (
            <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
          )}
        </button>
        <button onClick={() => handleSubTabChange('tasks')}
          className={cn('px-4 py-1.5 rounded-lg text-sm font-semibold transition-colors',
            subTab === 'tasks' ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'
          )}>
          Tasks
        </button>
      </div>

      {subTab === 'development' && (
        <div className="space-y-6">
          {/* Header */}
          <div className="bg-gradient-to-r from-primary/10 to-emerald-500/10 border border-primary/20 rounded-2xl p-6">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 bg-primary/15 rounded-xl flex items-center justify-center">
                <BarChart2 className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-foreground">Business Development</h3>
                <p className="text-xs text-muted-foreground">
                  Access resources uploaded by your advisor and submit documents for expert feedback.
                </p>
              </div>
            </div>
          </div>

          {bdError && <div className="bg-destructive/10 border border-destructive/30 rounded-xl p-3 text-sm text-destructive">{bdError}</div>}
          {bdSuccess && <div className="bg-primary/10 border border-primary/30 rounded-xl p-3 text-sm text-primary font-medium">{bdSuccess}</div>}

          {/* Resource Library */}
          <div className="bg-card border border-border rounded-2xl p-5">
            <h4 className="text-sm font-bold text-foreground mb-4 flex items-center gap-2">
              <FolderOpen className="w-4 h-4 text-primary" /> Advisor Resources
            </h4>
            {bdLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-5 h-5 animate-spin text-primary" />
              </div>
            ) : bdResources.length === 0 ? (
              <div className="flex flex-col items-center py-8 text-center">
                <FolderOpen className="w-8 h-8 text-muted-foreground/20 mb-2" />
                <p className="text-sm text-muted-foreground">No resources uploaded yet. Your advisor will add videos and documents here.</p>
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {bdResources.map(r => {
                  const ytId = r.resource_type === 'video_link' && r.video_url ? getYouTubeId(r.video_url) : null;
                  const isPlaying = playingVideoId === r.id;
                  return (
                    <div key={r.id} className="bg-secondary/20 rounded-xl border border-border overflow-hidden">
                      {/* YouTube embed area */}
                      {ytId && (
                        <div className="relative w-full aspect-video bg-black">
                          {isPlaying ? (
                            <iframe
                              src={getYouTubeEmbedUrl(ytId)}
                              title={r.title}
                              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                              allowFullScreen
                              className="absolute inset-0 w-full h-full"
                            />
                          ) : (
                            <>
                              <img
                                src={getYouTubeThumbnail(ytId)}
                                alt={r.title}
                                className="w-full h-full object-cover"
                              />
                              <button
                                onClick={() => setPlayingVideoId(r.id)}
                                className="absolute inset-0 flex items-center justify-center group"
                                aria-label="Play video"
                              >
                                <div className="w-16 h-16 bg-red-600 rounded-full flex items-center justify-center shadow-2xl transition-transform group-hover:scale-110">
                                  <div className="w-0 h-0 border-t-[12px] border-t-transparent border-l-[22px] border-l-white border-b-[12px] border-b-transparent ml-1.5" />
                                </div>
                              </button>
                            </>
                          )}
                        </div>
                      )}
                      {/* Card body */}
                      <div className="p-3 flex gap-3">
                        {!ytId && (
                          <div className={cn('w-9 h-9 rounded-lg flex items-center justify-center shrink-0',
                            r.resource_type === 'video' ? 'bg-purple-100' : 'bg-blue-100')}>
                            {r.resource_type === 'video'
                              ? <Video className="w-4 h-4 text-purple-600" />
                              : <FileText className="w-4 h-4 text-blue-600" />}
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-foreground truncate">{r.title}</p>
                          {r.description && <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{r.description}</p>}
                          <div className="flex items-center gap-3 mt-1.5">
                            <span className="text-[10px] text-muted-foreground">{r.advisor_name}</span>
                            {r.resource_type === 'video_link' && r.video_url ? (
                              <a href={r.video_url} target="_blank" rel="noopener noreferrer"
                                className="flex items-center gap-1 text-[10px] font-semibold text-red-500 hover:underline">
                                <ExternalLink className="w-3 h-3" /> Open on YouTube
                              </a>
                            ) : r.file_url ? (
                              <a href={getFileUrl(r.file_url)} target="_blank" rel="noopener noreferrer"
                                className="flex items-center gap-1 text-[10px] font-semibold text-primary hover:underline">
                                <Download className="w-3 h-3" />
                                {r.resource_type === 'video' ? 'Download Video' : 'Download'}
                              </a>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Document Review */}
          <div className="bg-card border border-border rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-sm font-bold text-foreground flex items-center gap-2">
                <Send className="w-4 h-4 text-primary" /> Document Review
              </h4>
              <button onClick={() => setBdShowSubmit(s => !s)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-primary text-primary-foreground rounded-lg text-xs font-semibold hover:opacity-90 transition">
                <Plus className="w-3.5 h-3.5" /> Submit Document
              </button>
            </div>

            {bdShowSubmit && (
              <form onSubmit={handleBdSubmit} className="mb-5 space-y-3 bg-secondary/20 rounded-xl p-4 border border-border">
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">New Submission</p>
                <div>
                  <label className="text-xs font-semibold text-muted-foreground mb-1 block">Title *</label>
                  <input value={bdReviewForm.title} onChange={e => setBdReviewForm(f => ({ ...f, title: e.target.value }))} required
                    placeholder="e.g. Business Plan Draft v2"
                    className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-muted-foreground mb-1 block">Description</label>
                  <textarea value={bdReviewForm.description} onChange={e => setBdReviewForm(f => ({ ...f, description: e.target.value }))} rows={2}
                    placeholder="What feedback are you looking for?"
                    className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none resize-none" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-muted-foreground mb-1 block">File * (PDF, DOCX, XLSX, PNG, JPG — max 20 MB)</label>
                  <input type="file" required onChange={e => setBdReviewForm(f => ({ ...f, file: e.target.files?.[0] ?? null }))}
                    accept=".pdf,.docx,.xlsx,.doc,.xls,.png,.jpg,.jpeg"
                    className="w-full text-sm text-muted-foreground file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-primary/10 file:text-primary hover:file:bg-primary/20 cursor-pointer" />
                </div>
                <div className="flex gap-2">
                  <button type="submit" disabled={bdSubmitting}
                    className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-xl text-xs font-semibold hover:opacity-90 transition disabled:opacity-50">
                    {bdSubmitting ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Submitting…</> : <><Send className="w-3.5 h-3.5" /> Submit</>}
                  </button>
                  <button type="button" onClick={() => setBdShowSubmit(false)}
                    className="px-3 py-2 rounded-xl border border-border text-xs font-medium text-muted-foreground hover:bg-secondary/50 transition">
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {bdLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-5 h-5 animate-spin text-primary" />
              </div>
            ) : bdReviews.length === 0 ? (
              <div className="flex flex-col items-center py-8 text-center">
                <Send className="w-8 h-8 text-muted-foreground/20 mb-2" />
                <p className="text-sm text-muted-foreground">No documents submitted yet. Submit a document for your advisor to review.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {bdReviews.map(review => {
                  const statusColors: Record<string, string> = {
                    pending: 'bg-amber-100 text-amber-700',
                    in_review: 'bg-blue-100 text-blue-700',
                    reviewed: 'bg-green-100 text-green-700',
                    revision_requested: 'bg-orange-100 text-orange-700',
                  };
                  const statusLabels: Record<string, string> = {
                    pending: 'Pending', in_review: 'In Review', reviewed: 'Reviewed', revision_requested: 'Revision Needed',
                  };
                  return (
                    <div key={review.id} className="border border-border rounded-xl overflow-hidden">
                      <div className="flex items-center gap-3 p-4">
                        <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                          <FileText className="w-4 h-4 text-primary" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-bold text-foreground truncate">{review.title}</p>
                          {review.advisor_name && <p className="text-xs text-muted-foreground">Assigned to: {review.advisor_name}</p>}
                        </div>
                        <span className={cn('text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0', statusColors[review.status] ?? 'bg-secondary text-muted-foreground')}>
                          {statusLabels[review.status] ?? review.status}
                        </span>
                      </div>

                      {/* Comments thread */}
                      {review.comments.length > 0 && (
                        <div className="border-t border-border px-4 py-3 space-y-3 bg-secondary/10">
                          {review.comments.map(c => (
                            <div key={c.id} className={cn('flex gap-2.5', c.author_role === 'innovator' ? 'flex-row-reverse' : '')}>
                              <div className={cn('w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-[9px] font-bold',
                                c.author_role === 'advisor' ? 'bg-primary text-primary-foreground' : 'bg-secondary text-foreground border border-border')}>
                                {c.author_role === 'advisor' ? 'AD' : 'ME'}
                              </div>
                              <div className={cn('max-w-[80%] rounded-xl px-3 py-2 text-xs',
                                c.author_role === 'advisor' ? 'bg-primary/10 text-foreground' : 'bg-secondary text-foreground')}>
                                <p>{c.comment}</p>
                                {c.file_url && (
                                  <a href={getFileUrl(c.file_url!)}
                                    target="_blank" rel="noopener noreferrer"
                                    className="flex items-center gap-1 mt-1 text-[10px] font-semibold text-primary hover:underline">
                                    <Download className="w-3 h-3" /> {c.file_name}
                                  </a>
                                )}
                                <p className="text-[10px] text-muted-foreground mt-1">{new Date(c.created_at).toLocaleString()}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Reply form */}
                      <div className="border-t border-border p-4">
                        {bdReplyTarget === review.id ? (
                          <div className="space-y-2">
                            <textarea value={bdReplyText} onChange={e => setBdReplyText(e.target.value)} rows={2}
                              placeholder="Write a reply…"
                              className="w-full px-3 py-2 rounded-xl border border-border bg-background text-xs text-foreground focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none resize-none" />
                            <input type="file" onChange={e => setBdReplyFile(e.target.files?.[0] ?? null)}
                              accept=".pdf,.docx,.xlsx,.png,.jpg"
                              className="text-xs text-muted-foreground file:mr-2 file:py-1 file:px-2 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-primary/10 file:text-primary cursor-pointer" />
                            <div className="flex gap-2">
                              <button onClick={() => handleBdReply(review.id)} disabled={bdReplySubmitting || !bdReplyText.trim()}
                                className="flex items-center gap-1.5 px-3 py-1.5 bg-primary text-primary-foreground rounded-lg text-xs font-semibold hover:opacity-90 transition disabled:opacity-50">
                                {bdReplySubmitting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Send className="w-3 h-3" />} Send
                              </button>
                              <button onClick={() => { setBdReplyTarget(null); setBdReplyText(''); setBdReplyFile(null); }}
                                className="px-2 py-1.5 rounded-lg border border-border text-xs font-medium text-muted-foreground hover:bg-secondary/50 transition">
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button onClick={() => setBdReplyTarget(review.id)}
                            className="text-xs font-semibold text-primary hover:underline flex items-center gap-1">
                            <MessageSquare className="w-3.5 h-3.5" /> Reply
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Path to graduation */}
          <div className="bg-emerald-50 dark:bg-emerald-900/10 border border-emerald-200 dark:border-emerald-800 rounded-2xl p-5">
            <h4 className="text-sm font-bold text-emerald-800 dark:text-emerald-300 mb-2 flex items-center gap-2">
              <GraduationCap className="w-4 h-4" /> Path to Graduation
            </h4>
            <p className="text-sm text-emerald-700 dark:text-emerald-400">
              Once you complete the incubation requirements and your coordinator confirms readiness, you will be advanced to
              the Graduation stage — marking your startup as a fully independent, operational business.
            </p>
          </div>
        </div>
      )}

      {subTab === 'documents' && isWinner && (
        <div className="space-y-4">
          {/* Award letter card */}
          {awardLetter ? (
            <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-2xl p-4">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-3">
                  <Trophy className="w-5 h-5 text-green-600 flex-shrink-0" />
                  <div>
                    <p className="font-semibold text-sm text-green-800 dark:text-green-300">Award Letter Issued</p>
                    <p className="text-xs text-green-600 dark:text-green-400 mt-0.5">
                      Issued {new Date(awardLetter.issued_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                      {awardLetter.issued_by_name && ` · By ${awardLetter.issued_by_name}`}
                    </p>
                  </div>
                </div>
                <button
                  onClick={async () => {
                    try {
                      const url = await fetchPdfBlobUrl(`/incubation/documents/${startupId}/award-letter/pdf`);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = 'award_letter.pdf';
                      a.click();
                      URL.revokeObjectURL(url);
                    } catch { /* ignore */ }
                  }}
                  className="flex items-center gap-1.5 px-4 py-2 bg-green-600 text-white rounded-xl text-xs font-bold hover:bg-green-700 transition"
                >
                  <Download className="w-3.5 h-3.5" /> Download Award Letter
                </button>
              </div>
            </div>
          ) : allDocsApproved && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3 px-4 py-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl text-xs text-blue-700 dark:text-blue-300">
                <div className="flex items-center gap-3">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>All documents approved. Your award letter will appear here once your mentor issues it.</span>
                </div>
                <button
                  onClick={async () => {
                    setCheckingAward(true);
                    await fetchAwardLetter();
                    setCheckingAward(false);
                  }}
                  disabled={checkingAward}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-blue-300 dark:border-blue-700 hover:bg-blue-100 dark:hover:bg-blue-800/40 font-semibold transition whitespace-nowrap disabled:opacity-50"
                >
                  {checkingAward ? <Loader2 className="w-3 h-3 animate-spin" /> : null}
                  {checkingAward ? 'Checking…' : 'Check now'}
                </button>
              </div>
              {awardError && (
                <div className="flex items-start gap-2 px-3 py-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-xs text-red-700 dark:text-red-300">
                  <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                  <span>{awardError}</span>
                </div>
              )}
            </div>
          )}

          {/* Full form */}
          <IncubationDocumentForm startupId={startupId} documents={docs} onRefresh={loadAll} grantTotal={grantSummary?.grant_total} />
        </div>
      )}

      {subTab === 'grants' && isWinner && (
        <div className="space-y-4">
          {/* Grant balance */}
          {grantSummary && (
            <div className="flex items-start gap-3">
              <div className="grid grid-cols-3 gap-4 flex-1">
                {[
                  { label: 'Total Grant', val: grantSummary.grant_total, color: 'text-foreground' },
                  { label: 'Used', val: grantSummary.grant_used, color: 'text-amber-600' },
                  { label: 'Remaining', val: grantSummary.grant_remaining, color: 'text-primary' },
                ].map(m => (
                  <div key={m.label} className="bg-card border border-border rounded-2xl p-4 text-center">
                    <p className={cn('text-2xl font-bold', m.color)}>{m.val.toLocaleString()}</p>
                    <p className="text-xs text-muted-foreground mt-1">{m.label} (ETB)</p>
                  </div>
                ))}
              </div>
              <button onClick={refreshGrants} disabled={refreshingGrants}
                className="flex items-center gap-1.5 px-3 py-2 border border-border rounded-xl text-xs font-medium hover:bg-secondary transition disabled:opacity-40 flex-shrink-0 mt-1">
                {refreshingGrants ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5 text-muted-foreground" />}
                Refresh
              </button>
            </div>
          )}

          {!allDocsApproved && (
            <div className="flex items-start gap-3 px-4 py-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl text-xs text-amber-700 dark:text-amber-300">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>All 3 incubation documents must be approved before you can request a grant.</span>
            </div>
          )}

          {allDocsApproved && hasPendingGrant && (
            <div className="flex items-start gap-3 px-4 py-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl text-xs text-blue-700 dark:text-blue-300">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>You have a pending grant request. Please wait for it to be processed before submitting another.</span>
            </div>
          )}

          {allDocsApproved && hasEvidenceBlocked && (
            <div className="flex items-start gap-3 px-4 py-3 bg-teal-50 dark:bg-teal-900/20 border border-teal-200 dark:border-teal-800 rounded-xl text-xs text-teal-700 dark:text-teal-300">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>You must submit evidence for your previous approved grant and have it verified by your mentor before requesting another grant.</span>
            </div>
          )}

          {allDocsApproved && remaining <= 0 && !hasPendingGrant && !hasEvidenceBlocked && (
            <div className="flex items-start gap-3 px-4 py-3 bg-secondary border border-border rounded-xl text-xs text-muted-foreground">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>You have reached the maximum grant limit of 500,000 ETB. No further requests can be made.</span>
            </div>
          )}

          {canRequestGrant && !showGrantForm && (
            <button onClick={() => setShowGrantForm(true)}
              className="flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-xl text-sm font-bold hover:opacity-90 transition">
              <Plus className="w-4 h-4" /> Request Grant
            </button>
          )}

          {showGrantForm && (
            <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
              <h4 className="font-bold text-foreground">New Grant Request</h4>
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">Amount (ETB)</label>
                <input type="number" value={grantForm.amount} onChange={e => setGrantForm(p => ({ ...p, amount: e.target.value }))}
                  className="w-full px-4 py-2.5 border border-border rounded-xl text-sm bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
                  placeholder={`Max: ${remaining.toLocaleString()} ETB`}
                  min={1} max={remaining} />
                <p className="text-[11px] text-muted-foreground mt-1">Remaining balance: <strong>{remaining.toLocaleString()} ETB</strong></p>
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">Purpose</label>
                <textarea value={grantForm.purpose} onChange={e => setGrantForm(p => ({ ...p, purpose: e.target.value }))} rows={3}
                  className="w-full px-4 py-2.5 border border-border rounded-xl text-sm bg-background resize-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
                  placeholder="Describe what this grant will be used for..." />
              </div>
              {grantError && <p className="text-xs text-red-500">{grantError}</p>}
              <div className="flex gap-3">
                <button onClick={() => setShowGrantForm(false)} className="flex-1 py-2.5 border border-border rounded-xl text-sm font-medium hover:bg-secondary transition">Cancel</button>
                <button onClick={handleGrantSubmit} disabled={submittingGrant || !grantForm.amount || !grantForm.purpose}
                  className="flex-1 py-2.5 bg-primary text-primary-foreground rounded-xl text-sm font-bold hover:opacity-90 transition disabled:opacity-40 flex items-center justify-center gap-2">
                  {submittingGrant ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} Submit Request
                </button>
              </div>
            </div>
          )}

          {/* Request history */}
          {grantSummary && grantSummary.requests.length > 0 && (
            <div className="space-y-3">
              <h4 className="text-sm font-bold text-foreground">Request History</h4>
              {grantSummary.requests.map(req => (
                <div key={req.id} className="bg-card border border-border rounded-2xl p-4">
                  <div className="flex items-center justify-between mb-2">
                    <div>
                      <p className="font-semibold text-foreground">{Number(req.amount).toLocaleString()} ETB</p>
                      <p className="text-xs text-muted-foreground">{req.purpose}</p>
                    </div>
                    <span className={cn('text-[10px] px-2.5 py-1 rounded-full font-black uppercase', grantStatusColors[req.status] ?? 'bg-secondary text-muted-foreground')}>
                      {grantStatusLabel[req.status] ?? req.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  {req.approver_notes && (
                    <p className="text-xs text-muted-foreground italic mt-1">Note: {req.approver_notes}</p>
                  )}
                  {req.status === 'awaiting_evidence' && (
                    <button onClick={() => setShowEvidenceFor(req.id)}
                      className="mt-2 text-xs text-primary font-medium hover:underline flex items-center gap-1">
                      <Upload className="w-3.5 h-3.5" /> Submit Evidence of Fund Usage
                    </button>
                  )}
                  {req.status === 'evidence_pending' && (
                    <p className="mt-2 text-xs text-teal-600 font-medium flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" /> Evidence submitted — awaiting mentor verification
                    </p>
                  )}
                  {req.status === 'evidence_approved' && (
                    <p className="mt-2 text-xs text-green-600 font-medium flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Evidence verified — you may request another grant
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Evidence submission modal */}
          {showEvidenceFor && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={closeEvidenceModal} />
              <div className="relative z-10 w-full max-w-2xl bg-card border border-border rounded-2xl shadow-2xl flex flex-col max-h-[90vh]">
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
                  <div>
                    <h4 className="font-bold text-foreground text-lg">Submit Fund Usage Evidence</h4>
                    <p className="text-xs text-muted-foreground mt-0.5">Provide a detailed breakdown of how the grant funds were used.</p>
                  </div>
                  <button onClick={closeEvidenceModal} className="p-1.5 hover:bg-secondary rounded-lg transition">
                    <XCircle className="w-5 h-5 text-muted-foreground" />
                  </button>
                </div>

                {/* Scrollable body */}
                <div className="overflow-y-auto flex-1 px-6 py-5 space-y-5">
                  {/* Row 1: type + date */}
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-foreground mb-1.5">Evidence Type</label>
                      <select value={evidenceForm.evidence_type} onChange={e => setEvidenceForm(p => ({ ...p, evidence_type: e.target.value }))}
                        className="w-full px-3 py-2.5 border border-border rounded-xl text-sm bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition">
                        {[['receipt','Receipt'],['bank_statement','Bank Statement'],['photo','Photo / Image'],['invoice','Invoice'],['report','Report'],['other','Other']].map(([v, l]) => (
                          <option key={v} value={v}>{l}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-foreground mb-1.5">Date of Expenditure</label>
                      <input type="date" value={evidenceForm.spent_at} onChange={e => setEvidenceForm(p => ({ ...p, spent_at: e.target.value }))}
                        className="w-full px-3 py-2.5 border border-border rounded-xl text-sm bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition" />
                    </div>
                  </div>

                  {/* Description */}
                  <div>
                    <label className="block text-xs font-semibold text-foreground mb-1.5">Description <span className="text-red-500">*</span></label>
                    <textarea value={evidenceForm.description} onChange={e => setEvidenceForm(p => ({ ...p, description: e.target.value }))} rows={4}
                      className="w-full px-3 py-2.5 border border-border rounded-xl text-sm bg-background resize-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
                      placeholder="Describe in detail how the grant funds were used — what was purchased, from whom, and for what purpose..." />
                  </div>

                  {/* Expense line items */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-semibold text-foreground">Expense Breakdown</label>
                      <button onClick={() => setEvidenceForm(p => ({ ...p, expense_items: [...p.expense_items, { description: '', amount: '' }] }))}
                        className="flex items-center gap-1 text-xs font-medium text-primary hover:underline">
                        <Plus className="w-3.5 h-3.5" /> Add Item
                      </button>
                    </div>
                    <div className="space-y-2">
                      {evidenceForm.expense_items.map((item, i) => (
                        <div key={i} className="flex gap-2 items-center">
                          <input value={item.description} onChange={e => setEvidenceForm(p => { const items = [...p.expense_items]; items[i] = { ...items[i], description: e.target.value }; return { ...p, expense_items: items }; })}
                            className="flex-1 px-3 py-2 border border-border rounded-xl text-sm bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
                            placeholder="Item description (e.g. Microcontroller × 3)" />
                          <input type="number" min="0" value={item.amount} onChange={e => setEvidenceForm(p => { const items = [...p.expense_items]; items[i] = { ...items[i], amount: e.target.value }; return { ...p, expense_items: items }; })}
                            className="w-32 px-3 py-2 border border-border rounded-xl text-sm bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
                            placeholder="ETB" />
                          {evidenceForm.expense_items.length > 1 && (
                            <button onClick={() => setEvidenceForm(p => ({ ...p, expense_items: p.expense_items.filter((_, j) => j !== i) }))}
                              className="p-1.5 text-muted-foreground hover:text-red-500 hover:bg-red-50 rounded-lg transition">
                              <XCircle className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                    {evidenceForm.expense_items.some(i => parseFloat(i.amount) > 0) && (
                      <p className="text-xs text-muted-foreground mt-2 text-right">
                        Total: <span className="font-semibold text-foreground">
                          {evidenceForm.expense_items.reduce((s, i) => s + (parseFloat(i.amount) || 0), 0).toLocaleString()} ETB
                        </span>
                      </p>
                    )}
                  </div>

                  {/* File uploads */}
                  <div>
                    <label className="block text-xs font-semibold text-foreground mb-1.5">Supporting Documents / Photos <span className="text-muted-foreground font-normal">(up to 5 files, 10 MB each)</span></label>
                    <label className={cn('flex flex-col items-center justify-center gap-2 border-2 border-dashed rounded-xl p-6 cursor-pointer transition',
                      evidenceFiles.length >= 5 ? 'border-border opacity-50 cursor-not-allowed' : 'border-border hover:border-primary/50 hover:bg-primary/5')}>
                      <Upload className="w-6 h-6 text-muted-foreground" />
                      <span className="text-sm text-muted-foreground text-center">Click to upload receipts, photos, bank statements, or invoices<br /><span className="text-xs">PDF, DOCX, XLSX, PNG, JPG</span></span>
                      <input type="file" multiple accept=".pdf,.docx,.xlsx,.doc,.xls,.png,.jpg,.jpeg" className="hidden"
                        disabled={evidenceFiles.length >= 5}
                        onChange={e => {
                          const picked = Array.from(e.target.files || []);
                          setEvidenceFiles(prev => [...prev, ...picked].slice(0, 5));
                          e.target.value = '';
                        }} />
                    </label>
                    {evidenceFiles.length > 0 && (
                      <ul className="mt-2 space-y-1">
                        {evidenceFiles.map((f, i) => (
                          <li key={i} className="flex items-center gap-2 text-sm text-foreground bg-secondary/50 px-3 py-1.5 rounded-lg">
                            <FileText className="w-3.5 h-3.5 text-primary shrink-0" />
                            <span className="flex-1 truncate">{f.name}</span>
                            <span className="text-xs text-muted-foreground shrink-0">{(f.size / 1024 / 1024).toFixed(1)} MB</span>
                            <button onClick={() => setEvidenceFiles(prev => prev.filter((_, j) => j !== i))}
                              className="text-muted-foreground hover:text-red-500 transition shrink-0">
                              <XCircle className="w-4 h-4" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {evidenceError && (
                    <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-2.5">
                      <AlertCircle className="w-4 h-4 shrink-0" /> {evidenceError}
                    </div>
                  )}
                </div>

                {/* Footer */}
                <div className="flex gap-3 px-6 py-4 border-t border-border shrink-0">
                  <button onClick={closeEvidenceModal} className="flex-1 py-2.5 border border-border rounded-xl text-sm font-medium hover:bg-secondary transition">Cancel</button>
                  <button onClick={handleEvidenceSubmit} disabled={submittingEvidence || !evidenceForm.description.trim()}
                    className="flex-1 py-2.5 bg-primary text-primary-foreground rounded-xl text-sm font-bold hover:opacity-90 disabled:opacity-40 flex items-center justify-center gap-2 transition">
                    {submittingEvidence ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    Submit Evidence
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Meetings sub-tab ───────────────────────────────────────────── */}
      {subTab === 'meetings' && (
        <div className="space-y-4">
          <div className="bg-gradient-to-r from-primary/10 to-blue-500/10 border border-primary/20 rounded-2xl p-6">
            <div className="flex items-center gap-3 mb-1">
              <div className="w-10 h-10 bg-primary/15 rounded-xl flex items-center justify-center">
                <CalendarClock className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-foreground">Advisor Meetings</h3>
                <p className="text-xs text-muted-foreground">Meetings scheduled by your advisor</p>
              </div>
            </div>
          </div>

          {loadingMeetings ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
            </div>
          ) : meetings.length === 0 ? (
            <div className="text-center py-16 border border-dashed border-border rounded-2xl">
              <CalendarClock className="w-10 h-10 text-muted-foreground/20 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">No meetings scheduled yet.</p>
              <p className="text-xs text-muted-foreground/70 mt-1">Your advisor will schedule meetings from their dashboard.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {meetings.map(m => {
                const date = new Date(m.scheduled_at);
                const isPast = date < new Date();
                const isUpcoming = m.status === 'scheduled' && !isPast;
                return (
                  <div key={m.id} className={cn(
                    'flex items-start gap-4 p-4 rounded-2xl border',
                    m.status === 'cancelled' ? 'border-border bg-secondary/10 opacity-60'
                      : isPast ? 'border-border bg-secondary/20'
                      : 'border-primary/20 bg-primary/5'
                  )}>
                    {/* Date block */}
                    <div className={cn(
                      'shrink-0 w-12 text-center rounded-xl py-1.5',
                      isUpcoming ? 'bg-primary/10' : 'bg-secondary'
                    )}>
                      <p className={cn('text-lg font-black leading-none', isUpcoming ? 'text-primary' : 'text-muted-foreground')}>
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
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Scheduled by <span className="font-semibold">{(m as AdvisorMeeting & { advisor_name?: string }).advisor_name ?? 'your advisor'}</span>
                      </p>
                      <div className="flex items-center gap-3 mt-1 flex-wrap">
                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Clock className="w-3 h-3" />
                          {date.toLocaleString('en-US', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}
                          {' · '}
                          {m.duration_minutes >= 60
                            ? `${m.duration_minutes / 60}h${m.duration_minutes % 60 ? ` ${m.duration_minutes % 60}m` : ''}`
                            : `${m.duration_minutes} min`}
                        </span>
                        {m.location && (
                          <span className="flex items-center gap-1 text-xs text-muted-foreground truncate max-w-xs">
                            <MapPin className="w-3 h-3 shrink-0" /> {m.location}
                          </span>
                        )}
                      </div>
                      {m.description && (
                        <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed italic">"{m.description}"</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── Tasks sub-tab ────────────────────────────────────────────── */}
      {subTab === 'tasks' && startupId && (
        <TasksPanel startupId={startupId} />
      )}
    </div>
  );
}

// ── Events View ───────────────────────────────────────────────────────────────

function isRequiredEventForMe(ev: EventItem, pipelineStage: number | null): boolean {
  if (ev.is_mandatory_for_me) return true;
  if (ev.audience_mode !== 'mandatory' || pipelineStage == null) return false;
  return (ev.pipeline_stages ?? []).includes(pipelineStage);
}

// ── Opportunities View ────────────────────────────────────────────────────────

const OPP_TYPE_COLORS: Record<string, string> = {
  hackathon:   'bg-purple-100 text-purple-700',
  grant:       'bg-green-100 text-green-700',
  competition: 'bg-amber-100 text-amber-700',
  conference:  'bg-blue-100 text-blue-700',
  other:       'bg-gray-100 text-gray-600',
};

function OpportunitiesView() {
  const [opportunities, setOpportunities] = useState<PublishedOpportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listOpportunities();
      setOpportunities(res.data);
    } catch {
      setError('Failed to load opportunities.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) return (
    <div className="flex justify-center py-20">
      <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-black text-foreground flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-primary" /> Opportunities
          </h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            Hackathons, grants, and competitions curated by your coordinators and mentors.
          </p>
        </div>
        <button onClick={load} className="p-2 rounded-lg hover:bg-secondary transition text-muted-foreground">
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" /> {error}
        </div>
      )}

      {!error && opportunities.length === 0 && (
        <div className="text-center py-16 text-muted-foreground">
          <Sparkles className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="font-semibold">No opportunities posted yet</p>
          <p className="text-sm mt-1">Your coordinators and mentors will post relevant opportunities here.</p>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {opportunities.map(opp => (
          <div key={opp.id} className="rounded-xl border border-border bg-card p-4 flex flex-col gap-3">
            <div>
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <span className={cn('text-xs font-bold px-2 py-0.5 rounded-full capitalize', OPP_TYPE_COLORS[opp.type] || OPP_TYPE_COLORS.other)}>
                  {opp.type}
                </span>
                {opp.deadline && (
                  <span className="text-xs text-muted-foreground">Deadline: {opp.deadline}</span>
                )}
              </div>
              <h3 className="font-bold text-sm text-foreground leading-snug">{opp.title}</h3>
            </div>
            {opp.description && (
              <p className="text-xs text-muted-foreground leading-relaxed line-clamp-4">{opp.description}</p>
            )}
            <div className="flex items-center gap-2 mt-auto">
              {opp.url && (
                <a
                  href={opp.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 text-xs text-primary hover:underline font-medium"
                >
                  <ExternalLink className="w-3 h-3" /> Apply / Learn More
                </a>
              )}
              <span className="text-xs text-muted-foreground ml-auto">
                via {opp.source || opp.posted_by_name || 'staff'}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function EventsView({ pipelineStage }: { pipelineStage: number | null }) {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [registering, setRegistering] = useState<string | null>(null);
  const [rsvpModal, setRsvpModal] = useState<EventItem | null>(null);
  const [needsBus, setNeedsBus] = useState(false);
  const [contactPhone, setContactPhone] = useState('');

  const load = () => {
    setLoading(true);
    listEvents()
      .then(r => setEvents(r.data))
      .catch(() => setError('Failed to load events.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const openConfirmModal = (ev: EventItem) => {
    setRsvpModal(ev);
    setNeedsBus(Boolean(ev.my_needs_bus));
    setContactPhone(ev.my_contact_phone || '');
  };

  const requiredEvents = events.filter(e => isRequiredEventForMe(e, pipelineStage));
  const optionalEvents = events.filter(e => !isRequiredEventForMe(e, pipelineStage));

  const submitRsvp = async (ev: EventItem) => {
    setRegistering(ev.id);
    setError('');
    try {
      await registerForEvent(ev.id, {
        needs_bus: ev.requires_bus ? needsBus : undefined,
        contact_phone: contactPhone.trim() || undefined,
      });
      setRsvpModal(null);
      setNeedsBus(false);
      setContactPhone('');
      load();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message;
      setError(msg || 'Failed to register.');
    } finally {
      setRegistering(null);
    }
  };

  const handleCancel = async (ev: EventItem) => {
    setRegistering(ev.id);
    try {
      await cancelRegistration(ev.id);
      load();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message;
      setError(msg || 'Failed to cancel.');
    } finally {
      setRegistering(null);
    }
  };

  const renderEventCard = (ev: EventItem, mandatory: boolean) => {
    const isReg = ev.is_registered;
    const isFull = !mandatory && ev.max_attendees !== null && ev.registration_count >= ev.max_attendees && !isReg;
    const needsConfirm = mandatory && ev.my_rsvp_status !== 'confirmed';

    return (
      <div key={ev.id} className="bg-card border border-border rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center gap-5">
        <div className={cn(
          'w-14 h-14 rounded-xl flex flex-col items-center justify-center shrink-0',
          mandatory ? 'bg-amber-100' : 'bg-primary/10'
        )}>
          <span className="text-[10px] font-black uppercase text-muted-foreground">
            {new Date(ev.date).toLocaleString('default', { month: 'short' })}
          </span>
          <span className={cn('text-xl font-black', mandatory ? 'text-amber-600' : 'text-primary')}>
            {new Date(ev.date).getDate()}
          </span>
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="font-black text-foreground">{ev.title}</p>
            {mandatory && (
              <span className="text-[10px] px-2 py-0.5 rounded-full font-black uppercase bg-amber-100 text-amber-800">Required</span>
            )}
            <span className="text-[10px] px-2 py-0.5 rounded-full font-black uppercase tracking-widest bg-secondary text-secondary-foreground">{ev.event_type.replace('_', ' ')}</span>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            {new Date(ev.date).toLocaleString()} {ev.location ? `· ${ev.location}` : ''}
          </p>
          {ev.my_attendance_status && (
            <p className={cn(
              'text-xs font-bold mt-1 capitalize',
              ev.my_attendance_status === 'present' ? 'text-green-600' : ev.my_attendance_status === 'excused' ? 'text-amber-600' : 'text-red-600'
            )}>
              Attendance: {ev.my_attendance_status}
            </p>
          )}
          {!mandatory && (
            <p className="text-xs text-muted-foreground">
              {ev.registration_count} registered{ev.max_attendees ? ` / ${ev.max_attendees}` : ''}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          {mandatory ? (
            needsConfirm ? (
              <button
                type="button"
                onClick={() => openConfirmModal(ev)}
                disabled={registering === ev.id}
                className="px-4 py-2 text-sm font-bold rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                Confirm RSVP
              </button>
            ) : (
              <span className="text-xs font-bold text-green-600 flex items-center gap-1 px-3 py-2">
                <CheckCircle2 className="w-4 h-4" /> RSVP confirmed
                {ev.my_needs_bus && <span className="text-muted-foreground font-medium">· Bus</span>}
              </span>
            )
          ) : isReg ? (
            <button
              type="button"
              onClick={() => handleCancel(ev)}
              disabled={registering === ev.id}
              className="px-4 py-2 text-sm font-bold rounded-xl border border-border hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
            >
              Cancel RSVP
            </button>
          ) : (
            <button
              type="button"
              onClick={() => openConfirmModal(ev)}
              disabled={registering === ev.id || isFull}
              className="px-4 py-2 text-sm font-bold rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {isFull ? 'Full' : 'RSVP'}
            </button>
          )}
        </div>
      </div>
    );
  };

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="animate-spin text-primary" size={28} /></div>;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-black text-foreground">Events & Trainings</h2>
        <p className="text-sm text-muted-foreground mt-0.5">Required program events and optional sessions you can RSVP for.</p>
      </div>

      {error && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-3">{error}</p>}

      {events.length === 0 ? (
        <div className="bg-card border border-dashed border-border rounded-2xl p-16 text-center">
          <Calendar className="w-12 h-12 text-muted-foreground/20 mx-auto mb-4" />
          <p className="font-bold text-foreground mb-1">No events scheduled</p>
          <p className="text-sm text-muted-foreground">Check back later for upcoming workshops and training sessions.</p>
        </div>
      ) : (
        <>
          {requiredEvents.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-black uppercase tracking-widest text-amber-700">Required for you</h3>
              {requiredEvents.map(ev => renderEventCard(ev, true))}
            </div>
          )}
          {optionalEvents.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-black uppercase tracking-widest text-muted-foreground">Optional — RSVP</h3>
              {optionalEvents.map(ev => renderEventCard(ev, false))}
            </div>
          )}
        </>
      )}

      {rsvpModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/50">
          <div className="bg-card border border-border rounded-2xl p-6 max-w-md w-full space-y-4 shadow-xl">
            <h3 className="font-bold text-foreground">
              {isRequiredEventForMe(rsvpModal, pipelineStage) ? 'Confirm attendance' : 'RSVP'}: {rsvpModal.title}
            </h3>
            {isRequiredEventForMe(rsvpModal, pipelineStage) && (
              <p className="text-xs text-muted-foreground">
                This is a required program event for your stage. Confirm so coordinators know you are coming
                {rsvpModal.requires_bus ? ' and whether you need the bus.' : '.'}
              </p>
            )}
            {rsvpModal.requires_bus && (
              <>
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input type="checkbox" checked={needsBus} onChange={e => setNeedsBus(e.target.checked)} />
                  I need bus pickup
                </label>
                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1">Phone (day-of contact)</label>
                  <input
                    className="w-full px-3 py-2 text-sm border border-border rounded-lg bg-background"
                    value={contactPhone}
                    onChange={e => setContactPhone(e.target.value)}
                    placeholder="+251 …"
                  />
                  <p className="text-[10px] text-muted-foreground mt-1">Coordinator may call to confirm bus attendance.</p>
                </div>
              </>
            )}
            <div className="flex gap-3 justify-end">
              <button type="button" onClick={() => setRsvpModal(null)} className="px-4 py-2 text-sm border border-border rounded-lg">Cancel</button>
              <button
                type="button"
                onClick={() => submitRsvp(rsvpModal)}
                disabled={registering === rsvpModal.id}
                className="px-4 py-2 text-sm font-bold bg-primary text-primary-foreground rounded-lg disabled:opacity-50"
              >
                {registering === rsvpModal.id ? 'Saving…' : 'Confirm RSVP'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Resources View ────────────────────────────────────────────────────────────

function ResourceRequestForm({
  title: titleLabel,
  initial,
  submitting,
  onSubmit,
  onCancel,
}: {
  title: string;
  initial: { resource_type: ResourceRequest['resource_type']; title: string; description: string; quantity: string };
  submitting: boolean;
  onSubmit: (f: typeof initial) => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState(initial);
  return (
    <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
      <h3 className="text-base font-black">{titleLabel}</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1.5">Type</label>
          <select
            className="w-full px-3 py-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
            value={form.resource_type}
            onChange={e => setForm(f => ({ ...f, resource_type: e.target.value as ResourceRequest['resource_type'] }))}
          >
            <option value="lab_access">Lab Access</option>
            <option value="materials">Materials</option>
            <option value="equipment">Equipment</option>
            <option value="other">Other</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1.5">Quantity / Duration</label>
          <input
            className="w-full px-3 py-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
            placeholder="e.g. 3 units, 2 weeks"
            value={form.quantity}
            onChange={e => setForm(f => ({ ...f, quantity: e.target.value }))}
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1.5">Title</label>
          <input
            className="w-full px-3 py-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
            placeholder="Brief title for your request"
            value={form.title}
            onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1.5">Description</label>
          <textarea
            rows={2}
            className="w-full px-3 py-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
            placeholder="Explain why you need this resource…"
            value={form.description}
            onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
          />
        </div>
      </div>
      <div className="flex gap-3 justify-end">
        <button onClick={onCancel} className="px-5 py-2 text-sm font-bold border border-border rounded-xl hover:bg-secondary transition">Cancel</button>
        <button
          onClick={() => onSubmit(form)}
          disabled={submitting}
          className="flex items-center gap-2 px-5 py-2 text-sm font-bold bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 transition disabled:opacity-60"
        >
          {submitting ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
          Submit
        </button>
      </div>
    </div>
  );
}

function ResourcesView({ startupId, pipelineStage }: { startupId: string | null; pipelineStage: number | null }) {
  const [requests, setRequests] = useState<ResourceRequest[]>([]);
  const [listings, setListings] = useState<ResourceListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showNewForm, setShowNewForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [prefillFromListing, setPrefillFromListing] = useState<ResourceListing | null>(null);

  const blankForm = { resource_type: 'materials' as ResourceRequest['resource_type'], title: '', description: '', quantity: '' };

  const load = useCallback(async () => {
    if (!startupId) { setLoading(false); return; }
    try {
      const [reqRes, listRes] = await Promise.all([
        listRequests({ startup_id: startupId }),
        pipelineStage !== null && pipelineStage >= 2 ? listResourceListings(true) : Promise.resolve({ data: [] }),
      ]);
      setRequests(reqRes.data);
      setListings(listRes.data);
    } catch {
      setError('Failed to load resource requests.');
    } finally {
      setLoading(false);
    }
  }, [startupId, pipelineStage]);

  useEffect(() => { load(); }, [load]);

  const handleCreate = async (form: typeof blankForm) => {
    if (!startupId || !form.title.trim()) { setError('Title is required.'); return; }
    setSubmitting(true);
    setError('');
    try {
      await createRequest({ startup_id: startupId, ...form });
      setShowNewForm(false);
      setPrefillFromListing(null);
      load();
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Failed to submit request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResubmit = async (id: string, form: typeof blankForm) => {
    if (!form.title.trim()) { setError('Title is required.'); return; }
    setSubmitting(true);
    setError('');
    try {
      await resubmitRequest(id, form);
      setEditingId(null);
      load();
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Failed to resubmit request.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!startupId || pipelineStage === null || pipelineStage < 2) {
    const miniPhases = [
      { label: 'Application', icon: Upload, done: true, active: false },
      { label: 'Prototyping', icon: FlaskConical, done: false, active: true },
      { label: 'Incubation', icon: Building2, done: false, active: false },
      { label: 'Graduation', icon: GraduationCap, done: false, active: false },
    ];
    return (
      <div className="bg-card border border-border rounded-2xl p-10 space-y-6">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 bg-secondary rounded-2xl flex items-center justify-center shrink-0">
            <Package className="text-muted-foreground/40" size={24} />
          </div>
          <div>
            <h2 className="text-xl font-black text-foreground">Resources Locked</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Resource requests (lab access, materials, equipment) unlock when your project enters the{' '}
              <strong className="text-foreground">Prototyping phase</strong>.
            </p>
          </div>
        </div>

        {/* Mini 4-phase roadmap */}
        <div className="relative pt-2">
          <div className="absolute top-8 left-0 right-0 h-1 bg-border rounded-full" />
          <div className="relative flex justify-between">
            {miniPhases.map((phase) => {
              const Icon = phase.icon;
              return (
                <div key={phase.label} className="flex flex-col items-center text-center">
                  <div className={cn(
                    'w-10 h-10 rounded-xl border-2 border-card flex items-center justify-center z-10',
                    phase.done ? 'bg-primary text-primary-foreground' :
                      phase.active ? 'bg-secondary border-primary text-primary' :
                        'bg-secondary text-muted-foreground'
                  )}>
                    {phase.done ? <CheckCircle2 size={18} /> : <Icon size={16} />}
                  </div>
                  <p className={cn('text-[10px] font-black uppercase tracking-widest mt-2',
                    phase.done || phase.active ? 'text-foreground' : 'text-muted-foreground/50')}>
                    {phase.label}
                  </p>
                  {phase.active && (
                    <span className="text-[8px] font-bold bg-primary/10 text-primary px-1.5 py-0.5 rounded-full mt-0.5 uppercase">
                      Required
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex items-start gap-3 px-5 py-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-800">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
          <p className="text-sm">
            {!startupId
              ? 'Your application must first be approved and a startup profile created before resources become available.'
              : 'Your project is in the Application phase. Resources unlock when you advance to Prototyping (Phase 2).'}
          </p>
        </div>
      </div>
    );
  }

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="animate-spin text-primary" size={28} /></div>;

  const needsRevision = requests.filter(r => r.status === 'needs_revision');
  const pending = requests.filter(r => r.status === 'pending');
  const resolved = requests.filter(r => r.status === 'approved' || r.status === 'rejected');

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-black text-foreground">Resource Requests</h2>
          <p className="text-sm text-muted-foreground mt-0.5">Request lab access, materials, or equipment for your startup.</p>
        </div>
        <button
          onClick={() => { setShowNewForm(v => !v); setEditingId(null); }}
          className="flex items-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground text-sm font-bold rounded-xl hover:bg-primary/90 transition"
        >
          <Plus size={15} /> New Request
        </button>
      </div>

      {error && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-3">{error}</p>}

      {/* Available resources from mentors */}
      {listings.length > 0 && (
        <div className="space-y-3">
          <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-1.5">
            <Package size={12} /> Available from Your Mentor ({listings.length})
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {listings.map(l => (
              <div key={l.id} className="bg-card border border-border rounded-2xl p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-foreground text-sm truncate">{l.title}</p>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wide font-medium">
                      {l.resource_type.replace('_', ' ')}
                      {l.quantity ? ` · ${l.quantity}` : ''}
                    </p>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-green-100 text-green-700 font-black uppercase tracking-widest flex-shrink-0">Available</span>
                </div>
                {l.description && <p className="text-xs text-muted-foreground">{l.description}</p>}
                {l.location && <p className="text-xs text-muted-foreground">📍 {l.location}</p>}
                <button
                  onClick={() => {
                    setPrefillFromListing(l);
                    setShowNewForm(true);
                    setEditingId(null);
                  }}
                  className="w-full mt-1 py-1.5 text-xs font-bold bg-primary/10 text-primary border border-primary/20 rounded-xl hover:bg-primary/20 transition"
                >
                  Request This Resource
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {(showNewForm || prefillFromListing) && (
        <ResourceRequestForm
          title={prefillFromListing ? `Request: ${prefillFromListing.title}` : 'New Resource Request'}
          initial={prefillFromListing
            ? { resource_type: prefillFromListing.resource_type, title: prefillFromListing.title, description: prefillFromListing.description || '', quantity: '' }
            : blankForm
          }
          submitting={submitting}
          onSubmit={handleCreate}
          onCancel={() => { setShowNewForm(false); setPrefillFromListing(null); }}
        />
      )}

      {requests.length === 0 && !showNewForm && !prefillFromListing ? (
        <div className="bg-card border border-dashed border-border rounded-2xl p-14 text-center">
          <BarChart2 className="w-12 h-12 text-muted-foreground/20 mx-auto mb-4" />
          <p className="font-bold text-foreground mb-1">No requests yet</p>
          <p className="text-sm text-muted-foreground">Submit your first resource request to get started.</p>
        </div>
      ) : (
        <div className="space-y-4">

          {/* Needs Revision */}
          {needsRevision.length > 0 && (
            <div className="space-y-3">
              <p className="text-xs font-bold text-orange-600 uppercase tracking-widest flex items-center gap-1.5">
                <AlertCircle size={12} /> Needs Revision ({needsRevision.length})
              </p>
              {needsRevision.map(req => (
                <div key={req.id} className="space-y-3">
                  <div className="bg-orange-50 border border-orange-200 rounded-2xl p-5">
                    <div className="flex items-start gap-4">
                      <Package className="text-orange-500 shrink-0 mt-0.5" size={18} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-bold text-foreground">{req.title}</p>
                            <p className="text-xs text-muted-foreground">{req.resource_type.replace('_', ' ')}{req.quantity ? ` · ${req.quantity}` : ''}</p>
                            {req.revision_count > 0 && (
                              <p className="text-[10px] text-muted-foreground mt-0.5">Revision #{req.revision_count + 1}</p>
                            )}
                          </div>
                          <span className="text-[10px] px-2.5 py-1 bg-orange-100 text-orange-700 rounded-full font-black uppercase tracking-widest shrink-0">Needs Revision</span>
                        </div>
                        {req.mentor_notes && (
                          <div className="mt-3 p-3 bg-orange-100/60 border border-orange-200 rounded-xl">
                            <p className="text-[10px] font-black text-orange-700 uppercase tracking-widest mb-1">Mentor Feedback</p>
                            <p className="text-sm text-orange-900">{req.mentor_notes}</p>
                          </div>
                        )}
                        <button
                          onClick={() => setEditingId(editingId === req.id ? null : req.id)}
                          className="mt-3 flex items-center gap-1.5 text-xs font-bold text-primary hover:text-primary/80 transition"
                        >
                          <FileEdit size={13} /> {editingId === req.id ? 'Cancel Edit' : 'Revise & Resubmit'}
                        </button>
                      </div>
                    </div>
                  </div>
                  {editingId === req.id && (
                    <ResourceRequestForm
                      title="Revise Your Request"
                      initial={{
                        resource_type: req.resource_type,
                        title: req.title,
                        description: req.description ?? '',
                        quantity: req.quantity ?? '',
                      }}
                      submitting={submitting}
                      onSubmit={form => handleResubmit(req.id, form)}
                      onCancel={() => setEditingId(null)}
                    />
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Pending */}
          {pending.length > 0 && (
            <div className="space-y-3">
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Pending ({pending.length})</p>
              {pending.map(req => (
                <div key={req.id} className="bg-card border border-amber-200 bg-amber-50/30 rounded-2xl px-5 py-4 flex items-center gap-4">
                  <Package className="text-amber-500 shrink-0" size={18} />
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-foreground">{req.title}</p>
                    <p className="text-xs text-muted-foreground">{req.resource_type.replace('_', ' ')}{req.quantity ? ` · ${req.quantity}` : ''}</p>
                    {req.revision_count > 0 && <p className="text-[10px] text-muted-foreground">Revision #{req.revision_count}</p>}
                  </div>
                  <span className="text-[10px] px-2.5 py-1 bg-amber-100 text-amber-700 rounded-full font-black uppercase tracking-widest">Pending</span>
                </div>
              ))}
            </div>
          )}

          {/* Resolved */}
          {resolved.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Resolved ({resolved.length})</p>
              {resolved.map(req => (
                <div key={req.id} className="bg-card border border-border rounded-2xl px-5 py-4 flex items-center gap-4">
                  <Package className="text-muted-foreground shrink-0" size={18} />
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-foreground">{req.title}</p>
                    {req.mentor_notes && <p className="text-xs text-muted-foreground mt-0.5">{req.mentor_notes}</p>}
                  </div>
                  <span className={cn(
                    'text-[10px] px-2.5 py-1 rounded-full font-black uppercase tracking-widest',
                    req.status === 'approved' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                  )}>{req.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Rubric Progress Chart ─────────────────────────────────────────────────────

function RubricProgressChart({ startupId }: { startupId: string | null }) {
  const [data, setData] = useState<{ period_label: string; weighted_score: number; rubric_name: string }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!startupId) { setLoading(false); return; }
    getProgress(startupId)
      .then(r => setData(r.data.map(d => ({ ...d, weighted_score: parseFloat(String(d.weighted_score)) }))))
      .catch(() => null)
      .finally(() => setLoading(false));
  }, [startupId]);

  if (loading) return <div className="h-40 flex items-center justify-center"><Loader2 className="animate-spin text-primary" size={20} /></div>;
  if (data.length === 0) return (
    <div className="h-40 flex flex-col items-center justify-center text-center">
      <BarChart2 className="w-8 h-8 text-muted-foreground/20 mb-2" />
      <p className="text-xs text-muted-foreground">No evaluations yet. Scores will appear here once your mentor submits an assessment.</p>
    </div>
  );

  return (
    <ResponsiveContainer width="100%" height={180}>
      <LineChart data={data} margin={{ top: 5, right: 5, left: -20, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
        <XAxis dataKey="period_label" tick={{ fontSize: 11 }} />
        <YAxis domain={[0, 5]} tick={{ fontSize: 11 }} />
        <Tooltip
          contentStyle={{ fontSize: 12, borderRadius: 8 }}
          formatter={(v) => [Number(v).toFixed(2), 'Score']}
        />
        <Line type="monotone" dataKey="weighted_score" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 4 }} activeDot={{ r: 6 }} />
      </LineChart>
    </ResponsiveContainer>
  );
}

// ── Competitions View ─────────────────────────────────────────────────────────

function CompetitionsView() {
  const [competitions, setCompetitions] = useState<InnovatorCompetition[]>([]);
  const [startupId, setStartupId] = useState<string | null>(null);
  const [eligible, setEligible] = useState(true);
  const [eligibilityDetails, setEligibilityDetails] = useState<EligibilityDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionId, setActionId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const { competitions: data, startup_id, eligible: elig, eligibility_details } = await getOpenCompetitions();
      setCompetitions(data);
      setStartupId(startup_id);
      setEligible(elig);
      setEligibilityDetails(eligibility_details);
    } catch {
      setError('Failed to load competitions.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleRegister = async (id: string) => {
    setActionId(id);
    try {
      await registerForCompetition(id);
      await load();
    } catch (e: unknown) {
      const msg = (e as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message;
      setError(msg || 'Failed to register.');
    } finally {
      setActionId(null);
    }
  };

  const handleWithdraw = async (id: string) => {
    setActionId(id);
    try {
      await unregisterFromCompetition(id);
      await load();
    } catch (e: unknown) {
      const msg = (e as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message;
      setError(msg || 'Failed to withdraw.');
    } finally {
      setActionId(null);
    }
  };

  if (loading) return <div className="flex items-center justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-black">Competitions</h2>
        <p className="text-sm text-muted-foreground mt-1">Register your startup for open competitions. Winners advance directly to the Incubation stage.</p>
      </div>

      {error && (
        <div className="flex items-center gap-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
          <AlertCircle size={15} /> {error}
        </div>
      )}

      {!startupId && (
        <div className="text-center py-16 bg-card border border-border rounded-2xl">
          <Crown className="w-10 h-10 text-muted-foreground/20 mx-auto mb-3" />
          <p className="text-sm font-semibold text-muted-foreground">You need an approved startup to register for competitions.</p>
          <p className="text-xs text-muted-foreground mt-1">Submit an innovation application and wait for approval first.</p>
        </div>
      )}

      {/* Eligibility banner — only shown when startup exists and cycles have been scored */}
      {startupId && eligibilityDetails.length > 0 && (
        <div className={cn(
          'border rounded-2xl p-4 space-y-3',
          eligible ? 'bg-green-50 border-green-200 dark:bg-green-900/20 dark:border-green-800' : 'bg-red-50 border-red-200 dark:bg-red-900/20 dark:border-red-800'
        )}>
          <div className="flex items-center gap-2">
            {eligible
              ? <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
              : <XCircle className="w-4 h-4 text-red-500 shrink-0" />
            }
            <p className={cn('text-sm font-bold', eligible ? 'text-green-700' : 'text-red-700')}>
              {eligible ? 'You are eligible to compete' : 'Not yet eligible to compete'}
            </p>
          </div>
          <div className="space-y-1.5">
            {eligibilityDetails.map(d => (
              <div key={d.cycle_label} className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground font-medium">{d.cycle_label}</span>
                <div className="flex items-center gap-3">
                  <span className={cn('font-bold', d.passed ? 'text-green-700' : 'text-red-600')}>
                    Avg: {d.avg_score !== null ? d.avg_score : 'N/A'} / {d.passing_mark} min
                  </span>
                  {d.passed
                    ? <CheckCircle2 className="w-3.5 h-3.5 text-green-600" />
                    : <XCircle className="w-3.5 h-3.5 text-red-500" />
                  }
                </div>
              </div>
            ))}
          </div>
          {!eligible && (
            <p className="text-xs text-red-600">
              Your startup must reach the minimum score in all evaluation cycles before you can register. Keep improving your progress reports.
            </p>
          )}
        </div>
      )}

      {startupId && competitions.length === 0 && (
        <div className="text-center py-16 bg-card border border-border rounded-2xl">
          <Crown className="w-10 h-10 text-muted-foreground/20 mx-auto mb-3" />
          <p className="text-sm font-semibold text-muted-foreground">No open competitions right now.</p>
          <p className="text-xs text-muted-foreground mt-1">Check back later — the coordinator will announce new competitions here.</p>
        </div>
      )}

      {startupId && competitions.map(c => {
        const isBusy = actionId === c.id;
        const date = new Date(c.date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
        return (
          <div key={c.id} className={cn(
            'bg-card border rounded-2xl p-5 space-y-4',
            c.is_registered ? 'border-primary/40 bg-primary/5' : 'border-border'
          )}>
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-black text-base">{c.name}</h3>
                  {c.is_winner && (
                    <span className="text-[10px] px-2.5 py-0.5 bg-amber-100 text-amber-700 rounded-full font-black uppercase tracking-widest flex items-center gap-1">
                      <Trophy size={10} /> Winner
                    </span>
                  )}
                  {c.is_registered && !c.is_winner && (
                    <span className="text-[10px] px-2.5 py-0.5 bg-primary/10 text-primary rounded-full font-black uppercase tracking-widest">Registered</span>
                  )}
                  <span className={cn(
                    'text-[10px] px-2.5 py-0.5 rounded-full font-black uppercase tracking-widest',
                    c.status === 'active' ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'
                  )}>{c.status}</span>
                </div>
                {c.description && <p className="text-sm text-muted-foreground mt-1">{c.description}</p>}
              </div>

              <div className="shrink-0">
                {c.is_registered ? (
                  <button
                    onClick={() => handleWithdraw(c.id)}
                    disabled={isBusy}
                    className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold border border-red-300 text-red-600 rounded-xl hover:bg-red-50 transition disabled:opacity-60"
                  >
                    {isBusy ? <Loader2 size={12} className="animate-spin" /> : <UserMinus size={13} />}
                    Withdraw
                  </button>
                ) : eligible ? (
                  <button
                    onClick={() => handleRegister(c.id)}
                    disabled={isBusy}
                    className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 transition disabled:opacity-60"
                  >
                    {isBusy ? <Loader2 size={12} className="animate-spin" /> : <UserPlus size={13} />}
                    Register
                  </button>
                ) : (
                  <div className="flex flex-col items-end gap-1">
                    <button
                      disabled
                      title="You have not met the minimum evaluation score to register"
                      className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-muted text-muted-foreground rounded-xl cursor-not-allowed opacity-60"
                    >
                      <XCircle size={13} /> Not Eligible
                    </button>
                    <span className="text-[10px] text-muted-foreground">Score below passing mark</span>
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div className="bg-background border border-border rounded-xl py-2 px-3">
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-0.5">Date</p>
                <p className="text-xs font-bold">{date}</p>
              </div>
              <div className="bg-background border border-border rounded-xl py-2 px-3">
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-0.5">Max Winners</p>
                <p className="text-xs font-bold">{c.max_winners}</p>
              </div>
              <div className="bg-background border border-border rounded-xl py-2 px-3">
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-0.5">Grant Prize</p>
                <p className="text-xs font-bold">{Number(c.grant_limit).toLocaleString()} ETB</p>
              </div>
              <div className="bg-background border border-border rounded-xl py-2 px-3">
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-0.5">Participants</p>
                <p className="text-xs font-bold">{c.participant_count}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function InnovatorDashboard() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'overview';
  const activeSubTab = searchParams.get('subtab') ?? undefined;

  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [allApplications, setAllApplications] = useState<ApplicationSummary[]>([]);
  const [windowStatus, setWindowStatus] = useState<WindowStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    const fetchData = async () => {
      try {
        setLoading(true);
        const [statsData, appsData] = await Promise.all([
          applicationService.getDashboardStats(),
          applicationService.getMyApplications(),
        ]);

        if (mounted) {
          setStats(statsData);
          setAllApplications(appsData || []);
          setError(null);
        }

        // Window status is best-effort; never blocks the dashboard
        try {
          const winRes = await getWindowStatus();
          if (mounted) setWindowStatus(winRes.data);
        } catch { /* silently skip if unavailable */ }
      } catch (err: any) {
        console.error('[Dashboard] Fetch error:', err);
        if (mounted) {
          setError('Could not load dashboard data. Please check your connection.');
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };
    fetchData();
    return () => { mounted = false; };
  }, [activeTab]);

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
        <button onClick={() => window.location.reload()} className="px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition">
          Try Again
        </button>
      </div>
    );
  }

  // Redirect first-time users to the standalone welcome page
  const totalAppsForRedirect = parseInt(String(stats?.applications?.stats?.total_applications || 0));
  const hasDraftForRedirect = parseInt(String(stats?.applications?.stats?.drafts || 0)) > 0;
  if (totalAppsForRedirect === 0 && !hasDraftForRedirect) {
    return <Navigate to="/dashboard/innovator/welcome" replace />;
  }

  // Resolve the startup ID and pipeline stage from the approved application (if any)
  const approvedApp = allApplications.find(a => a.startup_id);
  const startupId = approvedApp?.startup_id ?? null;
  const pipelineStage: number | null = approvedApp?.pipeline_stage ?? null;

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {activeTab === 'startup' && <StartupView applications={allApplications} />}
      {activeTab === 'overview' && <OverviewView stats={stats} user={user} windowStatus={windowStatus} allApplications={allApplications} />}
      {activeTab === 'events' && <EventsView pipelineStage={pipelineStage} />}
      {activeTab === 'opportunities' && <OpportunitiesView />}
      {activeTab === 'resources' && <ResourcesView startupId={startupId} pipelineStage={pipelineStage} />}
      {activeTab === 'incubation' && <IncubationView startupId={startupId} isWinner={approvedApp?.is_competition_winner ?? false} initialSubTab={activeSubTab} />}
      {activeTab === 'competitions' && <CompetitionsView />}

      {!['overview', 'startup', 'events', 'opportunities', 'resources', 'incubation', 'competitions'].includes(activeTab) && (
        <OverviewView stats={stats} user={user} windowStatus={windowStatus} allApplications={allApplications} />
      )}
    </div>
  );
}

// ── Post-submission status metadata ──────────────────────────────────────────

const POST_SUB_CONFIG: Record<string, {
  accent: string; badge: string; title: string; subtitle: string;
  description: string; currentStep: number; urgent: boolean;
}> = {
  submitted: {
    accent: 'bg-blue-500/5 border-b border-blue-500/20',
    badge: 'bg-blue-100 text-blue-700',
    title: 'Application Received',
    subtitle: 'Waiting to be assigned to a mentor',
    description: 'Your innovation proposal has been submitted to the AASTU IIC. The coordination team will review it and assign a mentor who will evaluate your project. This typically happens within 1–3 business days.',
    currentStep: 1, urgent: false,
  },
  under_review: {
    accent: 'bg-amber-500/5 border-b border-amber-500/20',
    badge: 'bg-amber-100 text-amber-700',
    title: 'Under Active Review',
    subtitle: 'A mentor is evaluating your proposal right now',
    description: 'A mentor has been assigned and is actively reviewing your innovation proposal against our assessment rubrics — evaluating originality, feasibility, impact potential, and methodology.',
    currentStep: 2, urgent: false,
  },
  revision_requested: {
    accent: 'bg-orange-500/5 border-b border-orange-500/20',
    badge: 'bg-orange-100 text-orange-700',
    title: 'Revision Required',
    subtitle: 'Action needed — your mentor has feedback for you',
    description: 'After reviewing your proposal, your mentor has requested revisions. Read the feedback carefully and submit an improved version. You have a limited number of resubmissions allowed.',
    currentStep: 2, urgent: true,
  },
  approved: {
    accent: 'bg-green-500/5 border-b border-green-500/20',
    badge: 'bg-green-100 text-green-700',
    title: 'Application Approved!',
    subtitle: 'You are now part of the AASTU Innovation Program',
    description: 'Congratulations! Your innovation proposal has been accepted. You are officially enrolled in the AASTU IIC, your startup profile has been created, and you are entering the Prototyping phase.',
    currentStep: 4, urgent: false,
  },
  rejected: {
    accent: 'bg-red-400/5 border-b border-red-400/20',
    badge: 'bg-red-100 text-red-700',
    title: 'Application Not Accepted',
    subtitle: 'Your proposal was not approved in this round',
    description: 'After careful evaluation, your proposal was not accepted in this application round. Review any feedback provided, refine your idea, and look out for the next application window.',
    currentStep: 4, urgent: false,
  },
};

const REVIEW_STEPS = [
  { label: 'Submitted', desc: 'Application received' },
  { label: 'Assigned', desc: 'Mentor matched' },
  { label: 'Reviewing', desc: 'Proposal evaluated' },
  { label: 'Decision', desc: 'Outcome delivered' },
];

const WHAT_TO_EXPECT: Record<string, string[]> = {
  submitted: [
    'A coordinator will assign a mentor to your project within 1–3 business days.',
    'You will receive an in-app notification the moment your application is picked up.',
    'Your mentor is matched based on your innovation domain and academic department.',
    'No action is required right now — check the Notifications tab regularly for updates.',
  ],
  under_review: [
    'Your mentor is scoring your proposal using our multi-criteria innovation rubric.',
    'They may reach out through the platform with clarifying questions — check notifications.',
    'Evaluation typically takes 2–5 business days once a mentor has been assigned.',
    'Possible outcomes: Approved, Revision Requested, or Not Accepted.',
  ],
  revision_requested: [
    'Click "Review Feedback & Revise" below to read the mentor\'s full written notes.',
    'Address every point raised in the reviewer feedback carefully and thoroughly.',
    'You have a limited number of resubmissions allowed — each one matters.',
    'Resubmit as soon as possible to stay active in the review queue.',
  ],
  approved: [
    'A startup profile has been created — visit the Startup tab to see your details.',
    'Your mentor will guide you through the Prototyping phase milestones and evaluations.',
    'You now have access to lab resources, equipment, and material request forms.',
    'Complete your evaluation milestones to advance toward the Incubation phase.',
  ],
  rejected: [
    'Review any mentor feedback in the Startup tab before preparing to reapply.',
    'Application windows open periodically — watch for the next announcement.',
    'Contact the IIC coordinator for guidance on how to strengthen your proposal.',
    'Many successful innovators refined and reapplied — keep developing your idea.',
  ],
};

// ── Journey Guide Banner ───────────────────────────────────────────────────────

type JourneyPhaseKey = 'application' | 'prototyping' | 'competition' | 'incubation' | 'graduation';

interface JourneyConfig {
  phaseKey: JourneyPhaseKey;
  phaseLabel: string;
  title: string;
  description: string;
  actions: Array<{ label: string; href: string; icon: React.ElementType; isPrimary?: boolean }>;
  isUrgent?: boolean;
  whatComesNext?: string;
}

function resolveJourneyConfig({
  allApplications, appStats, windowStatus,
}: {
  allApplications: ApplicationSummary[];
  appStats: { total_applications: string; approved: string; submitted: string; under_review: string; drafts: string };
  windowStatus: WindowStatus | null;
}): JourneyConfig {
  const approvedApp = allApplications.find(a => a.startup_id);
  const pipelineStage = approvedApp?.pipeline_stage ?? null;
  const hasDraft = parseInt(String(appStats.drafts || 0)) > 0;
  const submitted = parseInt(String(appStats.submitted || 0));
  const underReview = parseInt(String(appStats.under_review || 0));
  const revisionApp = allApplications.find(a => a.status === 'revision_requested');

  if (approvedApp && pipelineStage === 5) {
    return {
      phaseKey: 'graduation', phaseLabel: 'Graduated',
      title: 'Congratulations — You Have Graduated!',
      description: 'You have successfully completed the AASTU IIC program. Your startup has launched as a fully operational, independent business.',
      actions: [{ label: 'View Your Startup', href: '/dashboard/innovator?tab=startup', icon: Building2, isPrimary: true }],
    };
  }
  if (approvedApp && pipelineStage !== null && pipelineStage >= 4) {
    const isWinner = approvedApp.is_competition_winner ?? false;
    return {
      phaseKey: 'incubation', phaseLabel: 'Incubation',
      title: isWinner
        ? 'Complete Your Incubation Documents & Build Your Business'
        : 'Incubation — Build Your Business & Connect with Investors',
      description: isWinner
        ? 'You are a competition winner. Submit your Detailed Proposal, Agreement Letter, and Budget List to unlock grant funding. Use the Business Development tab to connect with investors and prepare for graduation.'
        : 'You are in the Incubation stage. Focus on building your business, connecting with investors, and preparing for graduation through the Business Development tab.',
      actions: [
        { label: 'Business Development & Investors', href: '/dashboard/innovator?tab=incubation', icon: BarChart2, isPrimary: true },
        ...(isWinner ? [{ label: 'Manage Documents & Grants', href: '/dashboard/innovator?tab=incubation', icon: FileText }] : []),
        { label: 'View Startup Dashboard', href: '/dashboard/innovator?tab=startup', icon: Building2 },
      ],
      whatComesNext: 'Graduation — final program review and launch as an independent business.',
    };
  }
  if (approvedApp && pipelineStage === 3) {
    return {
      phaseKey: 'competition', phaseLabel: 'Competition',
      title: 'Your Prototype is Ready — Register for Competition',
      description: 'You have completed the Prototyping phase. Register for open competitions. Winners are selected by the panel and advance directly to the Incubation phase with grant funding.',
      actions: [
        { label: 'View Open Competitions', href: '/dashboard/innovator?tab=competitions', icon: Trophy, isPrimary: true },
        { label: 'View Startup Dashboard', href: '/dashboard/innovator?tab=startup', icon: Building2 },
      ],
      whatComesNext: 'Incubation — documents, grant funding, and dedicated business mentorship.',
    };
  }
  if (approvedApp && pipelineStage !== null && pipelineStage >= 2) {
    return {
      phaseKey: 'prototyping', phaseLabel: 'Prototyping',
      title: 'Submit Your Milestone & Progress Report',
      description: 'You are in the Prototyping phase. Submit your milestone update and progress report for the active evaluation period. Request lab access, materials, or equipment from the Resources tab as needed.',
      actions: [
        { label: 'Submit Milestone & Report', href: '/dashboard/innovator?tab=startup', icon: FlaskConical, isPrimary: true },
        { label: 'Request Resources', href: '/dashboard/innovator?tab=resources', icon: Package },
      ],
      whatComesNext: 'Competition — register once your prototype is ready.',
    };
  }
  if (approvedApp) {
    return {
      phaseKey: 'prototyping', phaseLabel: 'Prototyping',
      title: 'Application Approved — Begin the Prototyping Phase',
      description: 'Your innovation application has been accepted and your startup profile is created. Visit the Startup tab to meet your assigned mentor and start building your prototype.',
      actions: [
        { label: 'View Startup Profile & Mentor', href: '/dashboard/innovator?tab=startup', icon: Building2, isPrimary: true },
        { label: 'Browse Available Resources', href: '/dashboard/innovator?tab=resources', icon: Package },
      ],
      whatComesNext: 'Submit milestones and progress reports during active evaluation periods.',
    };
  }
  if (revisionApp) {
    return {
      phaseKey: 'application', phaseLabel: 'Application',
      title: 'Action Required: Revise Your Application',
      description: 'Your mentor reviewed your proposal and requested changes. Read the feedback carefully and submit an improved version. You have a limited number of resubmissions — make each one count.',
      actions: [{ label: 'Review Feedback & Revise', href: '/dashboard/innovator/apply', icon: FileEdit, isPrimary: true }],
      isUrgent: true,
      whatComesNext: 'Approval decision — accepted projects enter the Prototyping phase.',
    };
  }
  if (underReview > 0) {
    return {
      phaseKey: 'application', phaseLabel: 'Application',
      title: 'Your Proposal is Under Active Review',
      description: 'A mentor is evaluating your innovation proposal against the AASTU IIC rubrics (originality, feasibility, impact, and methodology). No action needed — you will be notified the moment a decision is made.',
      actions: [],
      whatComesNext: 'Decision within 2–5 business days: Approved, Revision Needed, or Not Accepted.',
    };
  }
  if (submitted > 0) {
    return {
      phaseKey: 'application', phaseLabel: 'Application',
      title: 'Application Submitted — Awaiting Mentor Assignment',
      description: 'Your innovation proposal has been received by the AASTU IIC team. A mentor will be assigned to evaluate your project within 1–3 business days. Check the Notifications tab for updates.',
      actions: [],
      whatComesNext: 'Mentor evaluation — your proposal will be scored and a decision delivered.',
    };
  }
  if (hasDraft) {
    return {
      phaseKey: 'application', phaseLabel: 'Application',
      title: 'Finish and Submit Your Application',
      description: 'You have a draft application in progress. Complete all 6 sections — Applicant Details, Innovation Summary, Objectives, Application Area, Timeline & Resources, and Confirmation — then submit to enter the review queue.',
      actions: [{ label: 'Continue Application', href: '/dashboard/innovator/apply', icon: FileEdit, isPrimary: true }],
      whatComesNext: 'Mentor review begins within 1–3 business days of submission.',
    };
  }
  return {
    phaseKey: 'application', phaseLabel: 'Application',
    title: windowStatus?.open === false ? 'Application Window is Currently Closed' : 'Start Your Innovation Application',
    description: windowStatus?.open === false
      ? (windowStatus.reason || 'No application window is currently open. The coordinator will announce the next window — check back soon.')
      : 'Begin your journey by submitting an innovation project application. The form covers your idea, objectives, methodology, and project plan — it takes about 20 minutes.',
    actions: windowStatus?.open !== false
      ? [{ label: 'Start Application', href: '/dashboard/innovator/apply', icon: Send, isPrimary: true }]
      : [],
    whatComesNext: 'Mentor evaluation within 1–3 business days of submission.',
  };
}

function ApplicationStatusCard({
  allApplications, appStats, windowStatus,
}: {
  allApplications: ApplicationSummary[];
  appStats: any;
  windowStatus: WindowStatus | null;
}) {
  const config = resolveJourneyConfig({ allApplications, appStats, windowStatus });

  return (
    <div className={cn(
      'bg-card border rounded-2xl overflow-hidden',
      config.isUrgent ? 'border-orange-300 shadow-md shadow-orange-100/60' : 'border-border'
    )}>
      <div className={cn('p-5 flex items-start gap-4', config.isUrgent ? 'bg-orange-50/40 dark:bg-orange-900/10' : '')}>
        {config.isUrgent && (
          <span className="w-2.5 h-2.5 rounded-full bg-orange-500 animate-pulse shrink-0 mt-1.5" />
        )}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1.5">
            <span className={cn(
              'text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full',
              config.isUrgent ? 'bg-orange-100 text-orange-700' : 'bg-primary/10 text-primary'
            )}>
              {config.isUrgent ? 'Action Required' : config.phaseLabel}
            </span>
          </div>
          <h3 className={cn('text-[15px] font-bold leading-snug', config.isUrgent ? 'text-orange-800 dark:text-orange-300' : 'text-foreground')}>
            {config.title}
          </h3>
          <p className="text-sm text-muted-foreground mt-1.5 leading-relaxed max-w-2xl">
            {config.description}
          </p>
          {config.whatComesNext && (
            <p className="text-xs text-muted-foreground mt-2.5 flex items-start gap-1.5">
              <ChevronRight size={11} className="text-primary/60 shrink-0 mt-0.5" />
              <span><span className="font-semibold text-foreground/70">Up next:</span> {config.whatComesNext}</span>
            </p>
          )}
          {config.actions.length > 0 && (
            <div className="flex items-center gap-3 mt-4 flex-wrap">
              {config.actions.map((action, i) => {
                const ActionIcon = action.icon;
                return (
                  <Link
                    key={i}
                    to={action.href}
                    className={cn(
                      'flex items-center gap-2 text-sm font-semibold rounded-lg transition-colors',
                      action.isPrimary
                        ? config.isUrgent
                          ? 'px-4 py-2 bg-orange-500 text-white hover:bg-orange-600'
                          : 'px-4 py-2 bg-primary text-primary-foreground hover:bg-primary/90'
                        : 'px-4 py-2 bg-secondary text-foreground border border-border hover:bg-secondary/80'
                    )}
                  >
                    <ActionIcon size={15} />
                    {action.label}
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function PostSubmissionGuidance({ app }: { app: ApplicationSummary }) {
  const base = POST_SUB_CONFIG[app.status] ?? POST_SUB_CONFIG.submitted;
  const bullets = WHAT_TO_EXPECT[app.status] ?? WHAT_TO_EXPECT.submitted;

  // When a mentor is already auto-assigned but status is still 'submitted',
  // advance the step tracker and update the messaging to reflect reality.
  const mentorAssigned = app.status === 'submitted' && !!app.assigned_mentor_name;
  const cfg = mentorAssigned
    ? {
        ...base,
        subtitle: `Mentor assigned — ${app.assigned_mentor_name} is reviewing your proposal`,
        description: `${app.assigned_mentor_name} has been assigned as your reviewer and is now evaluating your innovation proposal against the AASTU IIC assessment criteria — originality, feasibility, impact potential, and methodology.`,
        currentStep: 2,
      }
    : base;

  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden">
      {/* Status header */}
      <div className={cn('px-6 py-5', cfg.accent)}>
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            {cfg.urgent && <span className="w-2.5 h-2.5 rounded-full bg-orange-500 animate-pulse shrink-0 mt-1" />}
            <div>
              <h3 className="text-lg font-bold text-foreground">{cfg.title}</h3>
              <p className="text-sm text-muted-foreground mt-0.5">{cfg.subtitle}</p>
            </div>
          </div>
          <span className={cn('px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide shrink-0', cfg.badge)}>
            {statusConfig[app.status]?.label ?? app.status}
          </span>
        </div>
      </div>

      <div className="p-5 space-y-5">
        {/* Plain-language description */}
        <p className="text-sm text-muted-foreground leading-relaxed border-l-2 border-primary/40 pl-4">
          {cfg.description}
        </p>

        {/* Mentor card — shown when auto-assigned but status still 'submitted' */}
        {mentorAssigned && (
          <div className="flex items-center gap-4 p-4 bg-primary/5 rounded-2xl border border-primary/20">
            <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center shrink-0">
              <GraduationCap className="text-primary" size={18} />
            </div>
            <div>
              <p className="text-[9px] font-black uppercase tracking-widest text-muted-foreground mb-0.5">Your Assigned Mentor</p>
              <p className="text-sm font-bold text-foreground">{app.assigned_mentor_name}</p>
            </div>
          </div>
        )}

        {/* 4-step review process timeline */}
        <div>
          <p className="text-[11px] font-black uppercase tracking-[0.15em] text-muted-foreground mb-6">Where You Are in the Process</p>
          <div className="relative flex items-start">
            <div className="absolute top-3.5 left-0 right-0 h-px bg-border" />
            {REVIEW_STEPS.map((step, i) => {
              const done = i < cfg.currentStep;
              const active = i === cfg.currentStep && cfg.currentStep < 4;
              const isLastRejected = i === 3 && app.status === 'rejected';
              return (
                <div key={step.label} className="flex flex-col items-center text-center flex-1 relative z-10">
                  <div className={cn(
                    'w-7 h-7 rounded-full flex items-center justify-center border-2 bg-card shrink-0',
                    isLastRejected ? 'border-red-400 bg-red-50 text-red-400' :
                    done ? 'border-green-500 bg-green-500 text-white' :
                    active ? 'border-primary bg-primary/10 text-primary' :
                    'border-border text-muted-foreground/30'
                  )}>
                    {isLastRejected ? <XCircle size={14} /> :
                     done ? <CheckCircle2 size={14} /> :
                     active ? <div className="w-2 h-2 rounded-full bg-primary animate-pulse" /> :
                     <span className="text-[10px] font-bold text-muted-foreground/40">{i + 1}</span>}
                  </div>
                  <p className={cn('text-[11px] font-semibold mt-2.5 leading-tight',
                    isLastRejected ? 'text-red-400' :
                    done ? 'text-foreground' :
                    active ? 'text-primary' :
                    'text-muted-foreground/40'
                  )}>{step.label}</p>
                  <p className="text-[10px] text-muted-foreground/60 mt-0.5 hidden sm:block leading-tight">{step.desc}</p>
                  {active && (
                    <span className="mt-1.5 text-[9px] font-bold bg-primary/10 text-primary px-2 py-0.5 rounded-full uppercase tracking-widest">Current</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* What to expect list */}
        <div className="bg-secondary/20 border border-border rounded-xl p-4">
          <p className="text-[10px] font-black uppercase tracking-[0.15em] text-muted-foreground mb-3">What Happens Next</p>
          <ul className="space-y-2">
            {bullets.slice(0, 2).map((text, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                <ChevronRight size={13} className="text-primary mt-0.5 shrink-0" />
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Status-specific CTAs */}
        {app.status === 'revision_requested' && (
          <Link
            to="/dashboard/innovator/apply"
            className="flex items-center justify-center gap-2 w-full px-6 py-3 bg-orange-500 text-white rounded-xl font-bold hover:bg-orange-600 transition shadow-sm"
          >
            <FileEdit size={18} /> Review Feedback & Revise Application
          </Link>
        )}
        {app.status === 'approved' && (
          <Link
            to="/dashboard/innovator?tab=startup"
            className="flex items-center justify-center gap-2 w-full px-6 py-3 bg-green-600 text-white rounded-xl font-bold hover:bg-green-700 transition shadow-sm"
          >
            <FlaskConical size={18} /> View Your Startup Profile & Milestones
          </Link>
        )}
      </div>
    </div>
  );
}

function OverviewView({
  stats, user, windowStatus, allApplications,
}: {
  stats: DashboardStats | null; user: any;
  windowStatus: WindowStatus | null; allApplications: ApplicationSummary[];
}) {
  if (!stats) return <div className="p-10 text-center text-muted-foreground">No stats available.</div>;

  const appStats = stats.applications?.stats || { total_applications: '0', approved: '0', submitted: '0', under_review: '0', drafts: '0' };
  const recentApps = stats.applications?.recent || [];
  const totalApps = parseInt(String(appStats.total_applications || 0));
  const hasDraft = parseInt(String(appStats.drafts || 0)) > 0;
  const submitted = parseInt(String(appStats.submitted || 0));
  const under_review = parseInt(String(appStats.under_review || 0));
  const approved = parseInt(String(appStats.approved || 0));
  const hasActiveApplication = submitted > 0 || under_review > 0 || approved > 0;

  const approvedApp = allApplications.find(a => a.startup_id);
  const pipelineStage = approvedApp?.pipeline_stage ?? null;
  const nextGoal = (() => {
    if (pipelineStage !== null && pipelineStage >= 4)
      return { title: 'Incubation Prep', desc: 'Complete your technical specs to unlock the next phase.', pct: 45, icon: Building2 };
    if (pipelineStage !== null && pipelineStage >= 2)
      return { title: 'Complete Prototyping Milestones', desc: 'Submit your milestone and progress report for the current evaluation period.', pct: Math.min(100, Math.round((pipelineStage / 3) * 100)), icon: FlaskConical };
    if (submitted > 0 || under_review > 0)
      return { title: 'Awaiting Review', desc: 'Your application is in the review queue. You will be notified once a decision is made.', pct: 60, icon: Clock };
    if (hasDraft)
      return { title: 'Finish Your Application', desc: 'Complete and submit your draft to move forward.', pct: 30, icon: FileEdit };
    return { title: 'Submit Your Application', desc: 'Start by filling out your innovation project application form.', pct: 0, icon: Send };
  })();

  // Sidebar: phase stepper data
  const currentPhaseIndex = pipelineStage === null ? 0
    : pipelineStage <= 1 ? 0
      : pipelineStage <= 3 ? 1
        : pipelineStage <= 5 ? 2
          : 3;
  const sidebarPhases = [
    {
      label: 'Application', icon: Upload,
      done: currentPhaseIndex > 0, active: currentPhaseIndex === 0,
      statusLabel: hasActiveApplication ? 'Under review' : hasDraft ? 'Draft in progress' : 'Not started',
    },
    {
      label: 'Prototyping', icon: FlaskConical,
      done: currentPhaseIndex > 1, active: currentPhaseIndex === 1,
      statusLabel: 'Building prototype',
    },
    {
      label: 'Incubation', icon: Building2,
      done: currentPhaseIndex > 2, active: currentPhaseIndex === 2,
      statusLabel: 'In incubation program',
    },
    {
      label: 'Graduation', icon: GraduationCap,
      done: currentPhaseIndex > 3, active: currentPhaseIndex === 3,
      statusLabel: 'Graduated',
    },
  ];

  // Determine whether to show post-submission guidance
  const activeNonApprovedApp = allApplications
    .filter(a => a.status !== 'draft' && !a.startup_id)
    .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())[0] ?? null;
  const showPostSubmissionGuidance = !!activeNonApprovedApp && !approvedApp;

  // Banner subtitle varies by state
  const bannerSubtitle = (() => {
    if (activeNonApprovedApp?.status === 'revision_requested') return 'Your mentor has requested changes to your application. Review the feedback and resubmit.';
    if (activeNonApprovedApp?.status === 'under_review') return 'Your application is being actively reviewed by a mentor. Hang tight — you\'ll be notified soon.';
    if (activeNonApprovedApp?.status === 'submitted') return 'Your application has been received. A mentor will be assigned shortly to evaluate your proposal.';
    if (activeNonApprovedApp?.status === 'rejected') return 'Your application was not accepted in this round. See the guidance below on your next steps.';
    if (approvedApp) return `Congratulations! Your project is in the ${pipelineStage != null && pipelineStage >= 4 ? 'Incubation' : 'Prototyping'} phase.`;
    return `You have ${totalApps} application${totalApps === 1 ? '' : 's'} in our system. Keep up the great work.`;
  })();

  // Sidebar JSX — identical in both layout branches
  const sidebar = (
    <div className="bg-card border border-border rounded-2xl overflow-hidden">
      <div className="p-6">
        <p className="text-[10px] font-black uppercase tracking-[0.15em] text-muted-foreground mb-5">Program Progress</p>
        <div>
          {sidebarPhases.map((phase, i, arr) => {
            const PhaseIcon = phase.icon;
            const isLast = i === arr.length - 1;
            return (
              <div key={phase.label} className="flex gap-3">
                <div className="flex flex-col items-center w-6 shrink-0">
                  <div className={cn(
                    'w-6 h-6 rounded-full flex items-center justify-center shrink-0 z-10 border-2',
                    phase.done ? 'bg-primary border-primary text-primary-foreground' :
                      phase.active ? 'border-primary bg-primary/10 text-primary' :
                        'border-border bg-secondary text-muted-foreground/40'
                  )}>
                    {phase.done ? <CheckCircle2 size={12} /> : <PhaseIcon size={11} />}
                  </div>
                  {!isLast && (
                    <div className={cn('w-px flex-1 my-1', phase.done ? 'bg-primary/40' : 'bg-border')} style={{ minHeight: 20 }} />
                  )}
                </div>
                <div className={cn('flex-1', isLast ? 'pb-0' : 'pb-4')}>
                  <p className={cn('text-xs font-bold leading-none',
                    phase.active ? 'text-primary' :
                      phase.done ? 'text-foreground' :
                        'text-muted-foreground/50'
                  )}>{phase.label}</p>
                  {(phase.active || phase.done) && (
                    <p className="text-[10px] text-muted-foreground mt-1">
                      {phase.done ? 'Completed' : phase.statusLabel}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="bg-primary rounded-2xl px-6 py-5 text-primary-foreground flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold">Hello, {user?.name?.split(' ')[0] || 'Innovator'}!</h1>
          <p className="text-primary-foreground/75 text-sm mt-0.5 max-w-md">{bannerSubtitle}</p>
        </div>
        {!showPostSubmissionGuidance && (
          <div className="flex gap-3 shrink-0">
            {hasDraft && (
              <Link to="/dashboard/innovator/apply" className="px-4 py-2 bg-white/20 border border-white/30 rounded-lg text-sm font-semibold hover:bg-white/30 transition flex items-center gap-2">
                <FileEdit size={15} /> Continue Draft
              </Link>
            )}
            {!hasActiveApplication && windowStatus?.open !== false && (
              <Link to="/dashboard/innovator/apply" className="px-4 py-2 bg-white text-primary rounded-lg text-sm font-semibold hover:shadow-lg transition flex items-center gap-2">
                <Plus size={15} /> New Project
              </Link>
            )}
          </div>
        )}
      </div>

      {/* Application Received + Program Progress */}
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <p className="text-[10px] font-black uppercase tracking-[0.15em] text-muted-foreground mb-3">
            {showPostSubmissionGuidance
              ? (activeNonApprovedApp?.status === 'submitted' ? 'Application Received' : 'Application Status')
              : 'Your Application'}
          </p>
          {showPostSubmissionGuidance ? (
            <PostSubmissionGuidance app={activeNonApprovedApp!} />
          ) : (
            <ApplicationStatusCard
              allApplications={allApplications}
              appStats={appStats}
              windowStatus={windowStatus}
            />
          )}
        </div>
        {sidebar}
      </div>

      {/* Window notice — only shown when not in post-submission view */}
      {!showPostSubmissionGuidance && windowStatus?.open === false && (
        <div className="flex items-start gap-3 px-5 py-4 bg-amber-50 border border-amber-300 rounded-xl text-amber-800">
          <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5 text-amber-500" />
          <div>
            <p className="text-sm font-bold mb-1">Applications Not Currently Open</p>
            <p className="text-sm leading-relaxed">{windowStatus.reason || 'No application window is active.'}</p>
            <p className="text-xs text-amber-600 mt-1">Contact the coordinator for more information.</p>
          </div>
        </div>
      )}

      {/* Stats + projects (no duplicate Program Progress sidebar) */}
      {!showPostSubmissionGuidance && (
        <>
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: 'Total', val: appStats.total_applications || '0', icon: ClipboardCheck, color: 'text-blue-500', bg: 'bg-blue-500/10' },
              { label: 'Approved', val: appStats.approved || '0', icon: CheckCircle2, color: 'text-green-500', bg: 'bg-green-500/10' },
              { label: 'In Review', val: String(submitted + under_review), icon: Clock, color: 'text-amber-500', bg: 'bg-amber-500/10' },
            ].map((item, i) => (
              <div key={i} className="bg-card border border-border rounded-xl p-4 flex items-center gap-3">
                <div className={cn('p-2 rounded-lg shrink-0', item.bg)}>
                  <item.icon className={cn('w-4 h-4', item.color)} />
                </div>
                <div>
                  <p className="text-xl font-bold text-foreground leading-none">{item.val}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{item.label}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="bg-card border border-border rounded-2xl p-6">
              <h3 className="text-lg font-bold flex items-center gap-2 mb-6">
                <FlaskConical className="text-primary" size={20} /> My Projects
              </h3>
              {recentApps.length === 0 ? (
                <div className="text-center py-16 bg-secondary/20 rounded-xl border border-dashed border-border">
                  <FolderOpen className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
                  <p className="text-muted-foreground text-sm">Your projects will appear here once you apply.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {recentApps.map(app => {
                    const config = statusConfig[app.status] || statusConfig.submitted;
                    const AppIcon = config.icon;
                    const destination = (app.status === 'draft' || app.status === 'revision_requested') ? '/dashboard/innovator/apply' : '/dashboard/innovator?tab=startup';
                    return (
                      <Link key={app.id} to={destination}
                        className="group flex items-center gap-4 p-4 rounded-xl border border-border hover:border-primary/30 hover:bg-primary/5 transition-all cursor-pointer"
                      >
                        <div className={cn('w-12 h-12 rounded-xl flex items-center justify-center transition-transform group-hover:scale-110', config.color)}>
                          <AppIcon size={24} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-bold text-foreground truncate group-hover:text-primary transition-colors">{app.project_title || 'Untitled Innovation'}</h4>
                          <div className="flex items-center gap-3 mt-1">
                            <span className="text-xs text-muted-foreground flex items-center gap-1">
                              <Calendar size={12} /> {new Date(app.submission_date || app.created_at).toLocaleDateString()}
                            </span>
                            <span className={cn('text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-tight', config.color)}>
                              {config.label}
                            </span>
                          </div>
                        </div>
                        <ChevronRight className="text-muted-foreground group-hover:text-primary transition-transform group-hover:translate-x-1" size={20} />
                      </Link>
                    );
                  })}
                </div>
              )}
          </div>
        </>
      )}
    </div>
  );
}

// Maps pipeline stage number to a 0-based roadmap index
function getRoadmapIndex(stage: number): number {
  if (stage <= 1) return 0;        // Application phase
  if (stage <= 3) return 1;        // Prototyping / Competition
  if (stage <= 4) return 2;        // Incubation
  return 3;                        // Graduation
}

function getEffectiveStage(app: ApplicationSummary): number {
  if (app.pipeline_stage != null) return app.pipeline_stage;
  if (app.status === 'approved') return 1;
  return 0;
}

function buildMilestones(app: ApplicationSummary, stage: number) {
  const fmtDate = (d: string | undefined | null) =>
    d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : null;

  return [
    {
      label: 'Application Submitted',
      done: true,
      info: fmtDate(app.submission_date) ?? 'N/A',
    },
    {
      label: 'Application Approved',
      done: app.status === 'approved' || stage >= 1,
      info: app.status === 'approved' || stage >= 1 ? 'Approved' : 'Pending Review',
    },
    {
      label: 'Prototyping Phase',
      done: stage >= 3,
      info: stage >= 3 ? 'Completed' : stage === 2 ? 'In Progress' : 'Upcoming',
    },
    {
      label: 'Competition',
      done: ['competition_ready', 'competition_winner'].includes(app.pipeline_status ?? '') || stage > 3,
      info: stage > 3 || ['competition_winner'].includes(app.pipeline_status ?? '') ? 'Completed' : stage >= 3 ? 'In Progress' : 'Upcoming',
    },
    {
      label: 'Incubation Phase',
      done: stage >= 5,
      info: stage >= 5 ? 'Completed' : stage === 4 ? 'In Progress' : 'Upcoming',
    },
  ];
}

function StartupView({ applications }: { applications: ApplicationSummary[] }) {
  // All apps visible in the startup view (not draft, not rejected)
  const projectApps = applications.filter(a => !['draft', 'rejected'].includes(a.status));

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ApplicationDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Evaluation period state
  const [allPeriods, setAllPeriods] = useState<EvaluationPeriod[]>([]);
  const [activePeriod, setActivePeriod] = useState<EvaluationPeriod | null>(null);
  const [periodStatus, setPeriodStatus] = useState<PeriodStatus | null>(null);
  const [myAssessments, setMyAssessments] = useState<DetailedAssessment[]>([]);
  const [evalRefreshKey, setEvalRefreshKey] = useState(0);
  const [showAllFeedback, setShowAllFeedback] = useState(false);

  const draftApp = applications.find(a => a.status === 'draft');
  const revisionApp = applications.find(a => a.status === 'revision_requested');

  const selectedApp = selectedId
    ? (projectApps.find(a => a.id === selectedId) ?? projectApps[0])
    : projectApps[0];

  // Auto-load full detail whenever the selected project changes
  useEffect(() => {
    if (!selectedApp) return;
    setDetail(null);
    setLoadingDetail(true);
    applicationService.getApplication(selectedApp.id)
      .then(d => setDetail(d))
      .catch(() => null)
      .finally(() => setLoadingDetail(false));
  }, [selectedApp?.id]);

  // Load active evaluation period and innovator's detailed assessments
  useEffect(() => {
    let mounted = true;
    Promise.all([listPeriods('prototyping'), getMyAssessmentDetail(), getMyProgressReports()])
      .then(([periodsRes, assessmentsRes, reportsRes]) => {
        if (!mounted) return;
        const periods = periodsRes.data;
        const submittedIds = new Set(reportsRes.data.map(r => r.evaluation_period_id));
        const evaluatedIds = new Set(
          assessmentsRes.data
            .map(a => a.evaluation_period_id)
            .filter((id): id is string => id !== null)
        );
        setAllPeriods(periods);
        setActivePeriod(findActivePeriod(periods, submittedIds, evaluatedIds));
        setMyAssessments(assessmentsRes.data);
      })
      .catch(() => null);
    return () => { mounted = false; };
  }, [evalRefreshKey]);

  // Load milestone + progress report status for the active period
  useEffect(() => {
    if (!activePeriod) { setPeriodStatus(null); return; }
    getMyPeriodStatus(activePeriod.id)
      .then(r => setPeriodStatus(r.data))
      .catch(() => null);
  }, [activePeriod]);

  // ── Empty states ─────────────────────────────────────────────────────────────

  if (projectApps.length === 0 && !draftApp && !revisionApp) {
    return (
      <div className="bg-card border border-border rounded-2xl p-16 text-center shadow-sm">
        <div className="w-24 h-24 bg-primary/5 rounded-full flex items-center justify-center mx-auto mb-6">
          <Building2 className="w-12 h-12 text-primary/30" />
        </div>
        <h3 className="text-2xl font-bold text-foreground mb-3">No Active Startup</h3>
        <p className="text-muted-foreground mb-8 max-w-sm mx-auto">
          Startups are created once your innovation application is submitted and approved by the coordinator.
        </p>
        <Link to="/dashboard/innovator/apply" className="inline-flex items-center gap-2 px-8 py-4 bg-primary text-white rounded-xl font-bold shadow-lg shadow-primary/20 hover:scale-105 transition-all">
          <Upload size={20} /> Submit Project
        </Link>
      </div>
    );
  }

  if (projectApps.length === 0 && draftApp) {
    const stepsTotal = 6;
    const stepsDone = draftApp.last_completed_step || 1;
    const pct = Math.round((stepsDone / stepsTotal) * 100);
    return (
      <div className="space-y-6 animate-in fade-in duration-500">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-border pb-6">
          <div>
            <h2 className="text-3xl font-black text-foreground tracking-tight">My Startup</h2>
            <p className="text-muted-foreground mt-1">
              Working on: <span className="font-bold text-amber-600 underline underline-offset-4">{draftApp.project_title || 'Untitled Innovation'}</span>
            </p>
          </div>
          <div className="px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border shadow-sm bg-amber-100 text-amber-700 border-amber-200">In Progress</div>
        </div>
        <div className="bg-card border border-amber-200 rounded-2xl p-8 shadow-sm">
          <div className="flex items-start gap-4 mb-8">
            <div className="w-14 h-14 rounded-2xl bg-amber-500/10 flex items-center justify-center flex-shrink-0">
              <FileEdit className="text-amber-600" size={28} />
            </div>
            <div>
              <h3 className="text-xl font-bold text-foreground">Application In Progress</h3>
              <p className="text-muted-foreground text-sm mt-1">Your innovation application has been saved as a draft. Complete and submit it to move your startup forward.</p>
            </div>
          </div>
          <div className="mb-6">
            <div className="flex justify-between text-sm font-bold mb-2">
              <span className="text-foreground">Completion</span>
              <span className="text-amber-600">{pct}% — Step {stepsDone} of {stepsTotal}</span>
            </div>
            <div className="h-3 bg-secondary rounded-full overflow-hidden">
              <div className="h-full bg-amber-500 rounded-full transition-all duration-700" style={{ width: `${pct}%` }} />
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-8">
            {['Applicant Details', 'Innovation Summary', 'Project Objectives', 'Application Area', 'Timeline & Resources', 'Confirmation'].map((label, i) => (
              <div key={i} className={cn("flex items-center gap-2 p-3 rounded-xl border text-sm font-medium", i < stepsDone ? "bg-amber-50 border-amber-200 text-amber-700" : "bg-secondary/30 border-border text-muted-foreground")}>
                {i < stepsDone ? <CheckCircle2 size={16} className="text-amber-500 flex-shrink-0" /> : <Clock size={16} className="text-muted-foreground/40 flex-shrink-0" />}
                {label}
              </div>
            ))}
          </div>
          <Link to="/dashboard/innovator/apply" className="inline-flex items-center gap-2 px-8 py-4 bg-amber-500 text-white rounded-xl font-bold shadow-lg shadow-amber-500/20 hover:bg-amber-600 transition-all">
            <FileEdit size={20} /> Continue Application
          </Link>
        </div>
        <div className="bg-secondary/20 border border-dashed border-border rounded-2xl p-8 text-center">
          <Building2 className="w-10 h-10 text-muted-foreground/20 mx-auto mb-3" />
          <p className="text-sm text-muted-foreground font-medium">Your startup profile unlocks once the application is submitted and reviewed.</p>
        </div>
      </div>
    );
  }

  if (projectApps.length === 0 && revisionApp) {
    return (
      <div className="space-y-6 animate-in fade-in duration-500">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-border pb-6">
          <div>
            <h2 className="text-3xl font-black text-foreground tracking-tight">My Startup</h2>
            <p className="text-muted-foreground mt-1">
              Project: <span className="font-bold text-orange-600 underline underline-offset-4">{revisionApp.project_title || 'Untitled Innovation'}</span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border shadow-sm bg-orange-500/10 text-orange-500 border-orange-500/20">Revision Needed</div>
            {(revisionApp.resubmission_count ?? 0) >= 0 && (
              <div className={`px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border shadow-sm ${(revisionApp.resubmission_count ?? 0) >= 1 ? 'bg-destructive/10 text-destructive border-destructive/20' : 'bg-amber-500/10 text-amber-500 border-amber-500/20'}`}>
                {revisionApp.resubmission_count ?? 0}/2 Resubmissions Used
              </div>
            )}
          </div>
        </div>
        <div className="bg-card border border-border rounded-2xl p-8 shadow-sm">
          <div className="flex items-start gap-4 mb-6">
            <div className="w-14 h-14 rounded-2xl bg-orange-500/10 flex items-center justify-center flex-shrink-0">
              <AlertCircle className="text-orange-500" size={28} />
            </div>
            <div>
              <h3 className="text-xl font-bold text-foreground">Revision Requested</h3>
              <p className="text-muted-foreground text-sm mt-1">A reviewer has requested changes to your application. Review the feedback below and resubmit.</p>
            </div>
          </div>
          {loadingDetail && <div className="py-4 flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin" /> Loading feedback...</div>}
          {detail?.reviewer_notes && (
            <div className="mb-8 rounded-xl border border-orange-500/20 overflow-hidden">
              <div className="flex items-center gap-2 px-4 py-2.5 bg-orange-500/10 border-b border-orange-500/20">
                <AlertCircle className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                <p className="text-[10px] font-black uppercase tracking-widest text-orange-500">Reviewer Feedback</p>
              </div>
              <div className="p-5 bg-secondary/20">
                <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">{detail.reviewer_notes}</p>
              </div>
            </div>
          )}
          <Link to="/dashboard/innovator/apply" className="inline-flex items-center gap-2 px-8 py-4 bg-primary text-primary-foreground rounded-xl font-bold hover:bg-primary/90 transition-all">
            <FileEdit size={20} /> Revise & Resubmit
          </Link>
        </div>
      </div>
    );
  }

  // ── Full startup dashboard ────────────────────────────────────────────────────

  if (!selectedApp) return null;
  const app = selectedApp;
  const stage = getEffectiveStage(app);
  const roadmapActiveIdx = getRoadmapIndex(stage);
const milestones = buildMilestones(app, stage);
  const doneMilestones = milestones.filter(m => m.done).length;
  const milestonePct = Math.round((doneMilestones / milestones.length) * 100);
  const startupId = app.startup_id ?? null;

  const roadmapNodes = [
    { label: 'Application', desc: 'Submitted & Reviewed' },
    { label: 'Prototyping', desc: 'Phase 1 Development' },
    { label: 'Incubation', desc: 'Phase 2 Growth' },
    { label: 'Graduation', desc: 'Business Launch' },
  ];

  const statusCfg = statusConfig[app.status] ?? statusConfig.submitted;

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Header with project selector */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 border-b border-border pb-6">
        <div className="flex-1 min-w-0">
          <h2 className="text-3xl font-black text-foreground tracking-tight">
            {projectApps.length > 1 ? 'My Startups' : 'Startup Dashboard'}
          </h2>
          {projectApps.length > 1 ? (
            <div className="mt-3 space-y-2">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">Select a startup to manage</p>
              <div className="flex flex-wrap gap-2">
                {projectApps.map(a => {
                  const stageLabel: Record<string, string> = {
                    prototyping: 'Prototyping',
                    competition_ready: 'Competition',
                    competition_winner: 'Winner',
                    incubating: 'Incubation',
                    graduated: 'Graduated',
                  };
                  const stageBadge = a.pipeline_status ? (stageLabel[a.pipeline_status] ?? a.pipeline_status) : null;
                  const isSelected = a.id === app.id;
                  return (
                    <button
                      key={a.id}
                      onClick={() => setSelectedId(a.id)}
                      className={cn(
                        'flex flex-col items-start px-4 py-2.5 rounded-xl border transition-all text-left min-w-[140px]',
                        isSelected
                          ? 'bg-primary text-primary-foreground border-primary shadow-md'
                          : 'bg-card text-foreground border-border hover:border-primary/40 hover:bg-primary/5'
                      )}
                      title={a.project_title}
                    >
                      <span className="text-sm font-black truncate max-w-[180px]">
                        {a.startup_name || a.project_title || 'Untitled'}
                      </span>
                      {stageBadge && (
                        <span className={cn(
                          'mt-0.5 text-[10px] font-bold uppercase tracking-widest',
                          isSelected ? 'text-primary-foreground/70' : 'text-muted-foreground'
                        )}>
                          {stageBadge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <p className="text-muted-foreground mt-1">
              Managing: <span className="font-bold text-primary underline underline-offset-4">{app.startup_name || app.project_title}</span>
            </p>
          )}
        </div>
        <div className={cn('px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border shadow-sm shrink-0', statusCfg.color, 'border-current/20')}>
          {statusCfg.label}
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-8">
        {/* Left Column */}
        <div className="lg:col-span-8 space-y-8">

          {/* Roadmap — derived from pipeline_stage */}
          <div className="bg-card border border-border rounded-2xl p-8 shadow-sm overflow-hidden relative group">

            <h3 className="text-xl font-bold text-foreground mb-10 flex items-center gap-3">
              <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center">
                <FlaskConical className="text-primary" size={20} />
              </div>
              Innovation Roadmap
            </h3>
            <div className="grid grid-cols-4 gap-3">
              {roadmapNodes.map((node, i) => {
                const done = i < roadmapActiveIdx;
                const active = i === roadmapActiveIdx;
                return (
                  <div
                    key={node.label}
                    className={cn(
                      'rounded-xl border p-4 flex flex-col gap-2 transition-all',
                      done ? 'bg-primary/10 border-primary/30' :
                        active ? 'bg-card border-primary shadow-md ring-2 ring-primary/30' :
                          'bg-secondary/20 border-border'
                    )}
                  >
                    <div className={cn(
                      'w-8 h-8 rounded-lg flex items-center justify-center shrink-0',
                      done ? 'bg-primary text-white' :
                        active ? 'bg-primary/15 text-primary' :
                          'bg-secondary text-muted-foreground'
                    )}>
                      {done ? <CheckCircle2 size={16} /> : <span className="font-black text-sm">{i + 1}</span>}
                    </div>
                    <div>
                      <p className={cn('text-xs font-black uppercase tracking-widest', active || done ? 'text-foreground' : 'text-muted-foreground')}>
                        {node.label}
                      </p>
                      <p className="text-[10px] text-muted-foreground/60 font-bold mt-0.5">{node.desc}</p>
                    </div>
                    {active && (
                      <span className="mt-auto self-start text-[9px] font-black uppercase tracking-widest text-primary bg-primary/10 px-2 py-0.5 rounded-full">Current</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Startup Profile + Mentor */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Startup Profile */}
            <div className="bg-card border border-border rounded-2xl p-6 hover:shadow-md transition-shadow">
              <h4 className="font-bold text-foreground mb-5 flex items-center gap-2">
                <Building2 size={18} className="text-primary" /> Startup Profile
              </h4>
              {loadingDetail ? (
                <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
                  <Loader2 className="w-4 h-4 animate-spin" /> Loading profile…
                </div>
              ) : detail ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    <div className="p-3 rounded-xl bg-secondary/30 border border-border/50">
                      <p className="text-[9px] font-black uppercase tracking-widest text-muted-foreground mb-1">Department</p>
                      <p className="text-xs font-bold text-foreground leading-tight">{detail.department || '—'}</p>
                    </div>
                    <div className="p-3 rounded-xl bg-secondary/30 border border-border/50">
                      <p className="text-[9px] font-black uppercase tracking-widest text-muted-foreground mb-1">School / College</p>
                      <p className="text-xs font-bold text-foreground leading-tight">{detail.school_college || '—'}</p>
                    </div>
                    <div className="p-3 rounded-xl bg-secondary/30 border border-border/50 col-span-2">
                      <p className="text-[9px] font-black uppercase tracking-widest text-muted-foreground mb-1.5">Application Area</p>
                      <ApplicationAreasDisplay value={detail.application_area} />
                    </div>
                  </div>
                  {detail.background_justification && (
                    <div className="p-3 rounded-xl bg-secondary/20 border border-border/50">
                      <p className="text-[9px] font-black uppercase tracking-widest text-muted-foreground mb-1.5">Problem / Background</p>
                      <p className="text-xs text-muted-foreground leading-relaxed line-clamp-4">{detail.background_justification}</p>
                    </div>
                  )}
                  {detail.specific_objectives && (
                    <div className="p-3 rounded-xl bg-secondary/20 border border-border/50">
                      <p className="text-[9px] font-black uppercase tracking-widest text-muted-foreground mb-1.5">Specific Objectives</p>
                      <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3">{detail.specific_objectives}</p>
                    </div>
                  )}
                </div>
              ) : (
                <p className="py-6 text-center text-sm text-muted-foreground">Profile unavailable.</p>
              )}
            </div>

            {/* Assigned Mentor */}
            <div className="bg-card border border-border rounded-2xl p-6 hover:shadow-md transition-shadow">
              <h4 className="font-bold text-foreground mb-6 flex items-center gap-2">
                <GraduationCap size={18} className="text-primary" /> Assigned Mentor
              </h4>
              {app.assigned_mentor_name ? (
                <div className="flex items-center gap-4 p-4 bg-primary/5 rounded-2xl border border-primary/20">
                  <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center shrink-0">
                    <User className="text-primary" size={20} />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-foreground">{app.assigned_mentor_name}</p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">Assigned Reviewer</p>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-8 bg-secondary/20 rounded-2xl border border-dashed border-border">
                  <div className="w-12 h-12 bg-background rounded-full flex items-center justify-center mb-3">
                    <User className="text-muted-foreground/30" />
                  </div>
                  <p className="text-xs text-muted-foreground font-bold italic">Mentor assignment in progress</p>
                  <p className="text-[10px] text-muted-foreground/50 mt-1">Expected within 48 hours</p>
                </div>
              )}
            </div>
          </div>

          {/* Active Evaluation Period Banner */}
          {startupId && activePeriod && (
            <div className="bg-card border border-border rounded-2xl p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    {new Date() < new Date(activePeriod.start_date)
                      ? <span className="text-[10px] font-bold text-blue-700 bg-blue-100 border border-blue-200 px-2 py-0.5 rounded-full">Early Access</span>
                      : <span className="text-[10px] font-bold text-green-700 bg-green-100 border border-green-200 px-2 py-0.5 rounded-full">Period Open</span>
                    }
                    <span className="text-xs text-muted-foreground">Deadline: {new Date(activePeriod.end_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                  </div>
                  <h3 className="text-base font-black text-foreground">{activePeriod.label}</h3>
                  {activePeriod.rubric_name && (
                    <p className="text-xs text-muted-foreground mt-0.5">Evaluated against: <span className="font-medium text-foreground">{activePeriod.rubric_name}</span></p>
                  )}
                </div>
                {/* Step tracker */}
                <div className="hidden sm:flex items-center gap-1 text-[10px] font-bold shrink-0">
                  {['Report', 'Evaluation'].map((step, i) => {
                    const done = i === 0 ? !!periodStatus?.progress_report
                      : myAssessments.some(a => a.evaluation_period_id === activePeriod.id);
                    return (
                      <span key={step} className="flex items-center gap-1">
                        <span className={cn('px-2 py-0.5 rounded-full border', done ? 'bg-green-50 text-green-700 border-green-200' : 'bg-secondary text-muted-foreground border-border')}>
                          {i + 1}. {step}
                        </span>
                        {i < 1 && <ChevronRight size={10} className="text-muted-foreground" />}
                      </span>
                    );
                  })}
                </div>
              </div>

              {/* Step 1: Progress report */}
              {!periodStatus?.progress_report && (
                <div className="bg-secondary/10 border border-border rounded-2xl p-4 space-y-3">
                  <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Submit Progress Report</p>
                  <ProgressReportForm
                    periodId={activePeriod.id}
                    periodLabel={activePeriod.label}
                    onSubmitted={report => {
                      setPeriodStatus(prev => prev ? { ...prev, progress_report: report } : { milestone: null, progress_report: report });
                      setEvalRefreshKey(k => k + 1);
                    }}
                  />
                </div>
              )}

              {/* Progress report submitted confirmation */}
              {periodStatus?.progress_report && (
                <div className="flex items-center gap-2 bg-green-50 border border-green-200 rounded-xl px-4 py-3">
                  <CheckCircle2 size={14} className="text-green-600 shrink-0" />
                  <p className="text-xs text-green-700 font-medium">
                    Progress report submitted on {new Date(periodStatus.progress_report.submitted_at).toLocaleDateString()}. Awaiting mentor evaluation.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Evaluation Progress Chart */}
          {startupId && (
            <div className="bg-card border border-border rounded-2xl p-6">
              <h3 className="text-base font-black text-foreground mb-4">Evaluation Progress</h3>
              <RubricProgressChart startupId={startupId} />
            </div>
          )}

          {/* Detailed Assessment Feedback */}
          {myAssessments.length > 0 && (
            <div className="bg-card border border-border rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-black text-foreground">Mentor Feedback</h3>
                {myAssessments.length > 1 && (
                  <button
                    onClick={() => setShowAllFeedback(v => !v)}
                    className="text-xs font-bold text-primary hover:text-primary/80 transition"
                  >
                    {showAllFeedback ? `Show latest only` : `View all ${myAssessments.length}`}
                  </button>
                )}
              </div>
              <div className="space-y-4">
                {(showAllFeedback ? myAssessments : myAssessments.slice(0, 1)).map(a => (
                  <AssessmentDetailCard key={a.id} assessment={a} />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Milestones */}
        <div className="lg:col-span-4 space-y-8">
          <div className="bg-card border border-border rounded-2xl p-8 shadow-sm h-fit">
            <h3 className="text-xl font-bold mb-6 flex items-center justify-between">
              Milestones
              <span className="text-[10px] font-black bg-primary/10 text-primary px-2 py-1 rounded">{milestonePct}% Complete</span>
            </h3>
            <div className="space-y-4">
              {milestones.map((m, i) => (
                <div key={i} className={cn('flex items-center gap-4 p-3 rounded-xl transition-colors', m.done ? 'bg-green-500/5' : 'bg-secondary/20')}>
                  <div className={cn('w-8 h-8 rounded-lg flex items-center justify-center shrink-0', m.done ? 'bg-green-500 text-white' : 'bg-secondary text-muted-foreground')}>
                    {m.done ? <CheckCircle2 size={16} /> : <Clock size={16} />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={cn('text-sm font-bold truncate', m.done ? 'text-foreground' : 'text-muted-foreground')}>{m.label}</p>
                    <p className="text-[10px] text-muted-foreground/60 font-medium">{m.info}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
