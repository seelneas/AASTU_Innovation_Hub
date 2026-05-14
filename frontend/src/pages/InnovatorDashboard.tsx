import { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Upload, ClipboardCheck, FlaskConical, Trophy, Building2,
  TrendingUp, GraduationCap, Bell, Calendar,
  FileText, ChevronRight, Clock, User, AlertCircle,
  CheckCircle2, XCircle, Loader2, FolderOpen,
  FileEdit, Send, Eye, Trash2, Download, Search, Filter, Plus,
  Package, BarChart2
} from 'lucide-react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';
import { useAuth } from '@/context/AuthContext';
import { applicationService } from '@/services/applicationService';
import type { DashboardStats, ApplicationSummary, ApplicationDetail } from '@/services/applicationService';
import { documentService } from '@/services/documentService';
import type { DocumentItem } from '@/services/documentService';
import { cn } from '@/lib/utils';
import { listEvents, registerForEvent, cancelRegistration, type EventItem } from '@/services/eventService';
import { getDocuments, getAwardLetter, fetchPdfBlobUrl } from '@/services/incubationDocService';
import { getGrants, createGrantRequest, submitEvidence } from '@/services/grantService';
import type { AwardLetter } from '@/types';
import { IncubationDocumentForm } from '@/components/IncubationDocumentForm';
import { DocStatusBadge } from '@/components/ScrollToSign';
import type { IncubationDocument, GrantSummary } from '@/types';
import { listRequests, createRequest, resubmitRequest, type ResourceRequest } from '@/services/resourceService';
import {
  getProgress, listPeriods, getMyPeriodStatus, getMyAssessmentDetail,
  type EvaluationPeriod, type PeriodStatus, type DetailedAssessment,
} from '@/services/evaluationService';
import { MilestoneInput } from '@/components/MilestoneInput';
import { ProgressReportForm } from '@/components/ProgressReportForm';
import { AssessmentDetailCard } from '@/components/AssessmentDetailCard';
import { InlineNotifications } from '@/components/InlineNotifications';
import { getWindowStatus, type WindowStatus } from '@/services/windowService';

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


function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function timeAgo(dateStr: string): string {
  if (!dateStr) return 'Unknown';
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return 'Invalid date';
  const diff = Date.now() - date.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// ── Incubation View ───────────────────────────────────────────────────────────

const DOC_LABELS: Record<string, string> = {
  detailed_proposal: 'Detailed Proposal',
  agreement_letter: 'Agreement Letter',
  budget_list: 'Budget List',
};

function IncubationView({ startupId }: { startupId: string | null }) {
  const [docs, setDocs] = useState<IncubationDocument[]>([]);
  const [grantSummary, setGrantSummary] = useState<GrantSummary | null>(null);
  const [awardLetter, setAwardLetter] = useState<AwardLetter | null>(null);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [subTab, setSubTab] = useState<'documents' | 'grants'>('documents');
  const [showGrantForm, setShowGrantForm] = useState(false);
  const [grantForm, setGrantForm] = useState({ amount: '', purpose: '' });
  const [submittingGrant, setSubmittingGrant] = useState(false);
  const [grantError, setGrantError] = useState('');
  const [showEvidenceFor, setShowEvidenceFor] = useState<string | null>(null);
  const [evidenceForm, setEvidenceForm] = useState({ description: '', evidence_type: 'receipt' });
  const [submittingEvidence, setSubmittingEvidence] = useState(false);
  const [refreshingGrants, setRefreshingGrants] = useState(false);
  const [checkingAward, setCheckingAward] = useState(false);
  const [awardError, setAwardError] = useState<string | null>(null);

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

  const allDocsApproved = docs.length === 3 && docs.every(d => ['approved', 'mentor_approved'].includes(d.status));

  const handleGrantSubmit = async () => {
    if (!startupId || !grantForm.amount || !grantForm.purpose) return;
    const amt = parseFloat(grantForm.amount);
    if (isNaN(amt) || amt <= 0) {
      setGrantError('Amount must be a positive number.');
      return;
    }
    if (amt > 500000) {
      setGrantError('Amount cannot exceed the maximum grant of 500,000 ETB.');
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

  const handleSubTabChange = (tab: 'documents' | 'grants') => {
    setSubTab(tab);
    if (tab === 'grants' && startupId) {
      refreshGrants();
    }
  };

  const handleEvidenceSubmit = async () => {
    if (!showEvidenceFor || !evidenceForm.description) return;
    setSubmittingEvidence(true);
    try {
      await submitEvidence(showEvidenceFor, evidenceForm);
      setShowEvidenceFor(null);
      setEvidenceForm({ description: '', evidence_type: 'receipt' });
      await loadAll();
    } catch { /* silent */ }
    finally { setSubmittingEvidence(false); }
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
    pending:           'bg-amber-100 text-amber-700',
    pending_uil:       'bg-blue-100 text-blue-700',
    pending_vp:        'bg-purple-100 text-purple-700',
    awaiting_evidence: 'bg-green-100 text-green-700',
    evidence_pending:  'bg-teal-100 text-teal-700',
    evidence_approved: 'bg-green-100 text-green-800',
    approved:          'bg-green-100 text-green-700',
    rejected:          'bg-red-100 text-red-700',
  };

  const grantStatusLabel: Record<string, string> = {
    pending:           'Pending Review',
    pending_uil:       'Pending UIL Approval',
    pending_vp:        'Pending VP Approval',
    awaiting_evidence: 'Approved — Submit Evidence',
    evidence_pending:  'Evidence Under Review',
    evidence_approved: 'Evidence Approved',
    approved:          'Approved',
    rejected:          'Rejected',
  };

  const hasPendingGrant = grantSummary?.requests.some(r =>
    ['pending', 'pending_uil', 'pending_vp'].includes(r.status)
  ) ?? false;

  const hasEvidenceBlocked = grantSummary?.requests.some(r =>
    ['awaiting_evidence', 'evidence_pending'].includes(r.status)
  ) ?? false;

  const remaining = grantSummary?.grant_remaining ?? 500000;
  const canRequestGrant = allDocsApproved && !hasPendingGrant && !hasEvidenceBlocked && remaining > 0;

  return (
    <div className="space-y-4">
      {/* Sub-tabs */}
      <div className="flex gap-1 bg-secondary/30 border border-border rounded-xl p-1 w-fit">
        {([['documents', 'Documents'], ['grants', 'Grants']] as const).map(([key, label]) => (
          <button key={key} onClick={() => handleSubTabChange(key)}
            className={cn('px-4 py-1.5 rounded-lg text-sm font-semibold transition-colors',
              subTab === key ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'
            )}>
            {label}
          </button>
        ))}
      </div>

      {subTab === 'documents' && (
        <div className="space-y-4">
          {/* Doc status cards */}
          <div className="grid md:grid-cols-3 gap-4">
            {docs.map(doc => (
              <div key={doc.id} className="bg-card border border-border rounded-2xl p-4">
                <div className="flex items-center gap-3 mb-3">
                  <FileText className="w-5 h-5 text-primary flex-shrink-0" />
                  <p className="font-semibold text-sm text-foreground">{DOC_LABELS[doc.doc_type]}</p>
                </div>
                <DocStatusBadge status={doc.status} />
                {doc.mentor_comments && doc.status === 'revision_requested' && (
                  <p className="text-xs text-amber-600 mt-2 leading-relaxed">"{doc.mentor_comments}"</p>
                )}
                {doc.doc_type === 'detailed_proposal' && (
                  <div className="mt-2 space-y-1 text-xs text-muted-foreground">
                    <p>{doc.innovator_signed ? '✓ You signed' : '○ Your signature pending'}</p>
                    <p>{doc.advisor_signed ? '✓ Advisor signed' : '○ Advisor signature pending'}</p>
                  </div>
                )}
              </div>
            ))}
          </div>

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
          <IncubationDocumentForm startupId={startupId} documents={docs} onRefresh={loadAll} />
        </div>
      )}

      {subTab === 'grants' && (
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

          {/* Evidence modal */}
          {showEvidenceFor && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setShowEvidenceFor(null)} />
              <div className="relative z-10 w-full max-w-md bg-card border border-border rounded-2xl shadow-2xl p-6 space-y-4">
                <h4 className="font-bold text-foreground">Submit Evidence</h4>
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">Evidence Type</label>
                  <select value={evidenceForm.evidence_type} onChange={e => setEvidenceForm(p => ({ ...p, evidence_type: e.target.value }))}
                    className="w-full px-4 py-2.5 border border-border rounded-xl text-sm bg-background focus:border-primary transition">
                    {['receipt', 'bank_statement', 'photo', 'report', 'other'].map(t => (
                      <option key={t} value={t}>{t.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">Description</label>
                  <textarea value={evidenceForm.description} onChange={e => setEvidenceForm(p => ({ ...p, description: e.target.value }))} rows={3}
                    className="w-full px-4 py-2.5 border border-border rounded-xl text-sm bg-background resize-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
                    placeholder="Describe the evidence you are submitting..." />
                </div>
                <div className="flex gap-3">
                  <button onClick={() => setShowEvidenceFor(null)} className="flex-1 py-2.5 border border-border rounded-xl text-sm font-medium hover:bg-secondary transition">Cancel</button>
                  <button onClick={handleEvidenceSubmit} disabled={submittingEvidence || !evidenceForm.description}
                    className="flex-1 py-2.5 bg-primary text-primary-foreground rounded-xl text-sm font-bold hover:opacity-90 disabled:opacity-40 flex items-center justify-center gap-2 transition">
                    {submittingEvidence ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} Submit
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Events View ───────────────────────────────────────────────────────────────

function EventsView() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [registering, setRegistering] = useState<string | null>(null);
  const [registered, setRegistered] = useState<Set<string>>(new Set());

  useEffect(() => {
    listEvents()
      .then(r => setEvents(r.data))
      .catch(() => setError('Failed to load events.'))
      .finally(() => setLoading(false));
  }, []);

  const handleToggle = async (ev: EventItem) => {
    const isReg = registered.has(ev.id);
    setRegistering(ev.id);
    try {
      if (isReg) {
        await cancelRegistration(ev.id);
        setRegistered(prev => { const s = new Set(prev); s.delete(ev.id); return s; });
      } else {
        await registerForEvent(ev.id);
        setRegistered(prev => new Set([...prev, ev.id]));
      }
      setEvents(prev => prev.map(e =>
        e.id === ev.id ? { ...e, registration_count: e.registration_count + (isReg ? -1 : 1) } : e
      ));
    } catch {
      setError('Failed to update registration.');
    } finally {
      setRegistering(null);
    }
  };

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="animate-spin text-primary" size={28} /></div>;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-black text-foreground">Events & Trainings</h2>
        <p className="text-sm text-muted-foreground mt-0.5">Upcoming workshops and training sessions for innovators.</p>
      </div>

      {error && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-3">{error}</p>}

      {events.length === 0 ? (
        <div className="bg-card border border-dashed border-border rounded-2xl p-16 text-center">
          <Calendar className="w-12 h-12 text-muted-foreground/20 mx-auto mb-4" />
          <p className="font-bold text-foreground mb-1">No events scheduled</p>
          <p className="text-sm text-muted-foreground">Check back later for upcoming workshops and training sessions.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {events.map(ev => {
            const isReg = registered.has(ev.id);
            const isFull = ev.max_attendees !== null && ev.registration_count >= ev.max_attendees && !isReg;
            return (
              <div key={ev.id} className="bg-card border border-border rounded-2xl p-5 flex items-center gap-5">
                <div className={cn(
                  'w-14 h-14 rounded-xl flex flex-col items-center justify-center shrink-0',
                  ev.is_demo_day ? 'bg-amber-100' : 'bg-primary/10'
                )}>
                  <span className="text-[10px] font-black uppercase text-muted-foreground">
                    {new Date(ev.date).toLocaleString('default', { month: 'short' })}
                  </span>
                  <span className={cn('text-xl font-black', ev.is_demo_day ? 'text-amber-600' : 'text-primary')}>
                    {new Date(ev.date).getDate()}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-black text-foreground">{ev.title}</p>
                    <span className={cn(
                      'text-[10px] px-2 py-0.5 rounded-full font-black uppercase tracking-widest',
                      ev.is_demo_day ? 'bg-amber-100 text-amber-700' : 'bg-secondary text-secondary-foreground'
                    )}>{ev.event_type.replace('_', ' ')}</span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {new Date(ev.date).toLocaleString()} {ev.location ? `· ${ev.location}` : ''}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {ev.registration_count} registered{ev.max_attendees ? ` / ${ev.max_attendees}` : ''}
                  </p>
                </div>
                <button
                  onClick={() => handleToggle(ev)}
                  disabled={registering === ev.id || isFull}
                  className={cn(
                    'shrink-0 flex items-center gap-1.5 px-4 py-2 text-sm font-bold rounded-xl transition disabled:opacity-50',
                    isReg
                      ? 'bg-secondary text-secondary-foreground border border-border hover:bg-red-50 hover:text-red-600 hover:border-red-200'
                      : isFull
                        ? 'bg-secondary text-muted-foreground border border-border cursor-not-allowed'
                        : 'bg-primary text-primary-foreground hover:bg-primary/90'
                  )}
                >
                  {registering === ev.id
                    ? <Loader2 size={13} className="animate-spin" />
                    : null}
                  {isFull ? 'Full' : isReg ? 'Cancel' : 'Register'}
                </button>
              </div>
            );
          })}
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

function ResourcesView({ startupId }: { startupId: string | null }) {
  const [requests, setRequests] = useState<ResourceRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showNewForm, setShowNewForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const blankForm = { resource_type: 'materials' as ResourceRequest['resource_type'], title: '', description: '', quantity: '' };

  const load = useCallback(async () => {
    if (!startupId) { setLoading(false); return; }
    try {
      const res = await listRequests({ startup_id: startupId });
      setRequests(res.data);
    } catch {
      setError('Failed to load resource requests.');
    } finally {
      setLoading(false);
    }
  }, [startupId]);

  useEffect(() => { load(); }, [load]);

  const handleCreate = async (form: typeof blankForm) => {
    if (!startupId || !form.title.trim()) { setError('Title is required.'); return; }
    setSubmitting(true);
    setError('');
    try {
      await createRequest({ startup_id: startupId, ...form });
      setShowNewForm(false);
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

  if (!startupId) {
    return (
      <div className="bg-card border border-dashed border-border rounded-2xl p-16 text-center">
        <Package className="w-12 h-12 text-muted-foreground/20 mx-auto mb-4" />
        <p className="font-bold text-foreground mb-1">No active startup</p>
        <p className="text-sm text-muted-foreground">Resource requests are available once your application is approved and a startup is created.</p>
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

      {showNewForm && (
        <ResourceRequestForm
          title="New Resource Request"
          initial={blankForm}
          submitting={submitting}
          onSubmit={handleCreate}
          onCancel={() => setShowNewForm(false)}
        />
      )}

      {requests.length === 0 && !showNewForm ? (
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

export function InnovatorDashboard() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'overview';

  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [allApplications, setAllApplications] = useState<ApplicationSummary[]>([]);
  const [allDocuments, setAllDocuments] = useState<DocumentItem[]>([]);
  const [windowStatus, setWindowStatus] = useState<WindowStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    const fetchData = async () => {
      try {
        setLoading(true);
        const [statsData, appsData, docsData] = await Promise.all([
          applicationService.getDashboardStats(),
          applicationService.getMyApplications(),
          documentService.getMyDocuments()
        ]);

        if (mounted) {
          setStats(statsData);
          setAllApplications(appsData || []);
          setAllDocuments(docsData || []);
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

  // Resolve the startup ID from the approved application (if any)
  const startupId = allApplications.find(a => a.startup_id)?.startup_id ?? null;

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {activeTab === 'startup' && <StartupView applications={allApplications} user={user} />}
      {activeTab === 'documents' && <DocumentsView documents={allDocuments} applications={allApplications} />}
      {activeTab === 'overview' && <OverviewView stats={stats} user={user} windowStatus={windowStatus} />}
      {activeTab === 'events' && <EventsView />}
      {activeTab === 'resources' && <ResourcesView startupId={startupId} />}
      {activeTab === 'incubation' && <IncubationView startupId={startupId} />}

      {!['overview', 'startup', 'documents', 'events', 'resources', 'incubation'].includes(activeTab) && (
        <OverviewView stats={stats} user={user} windowStatus={windowStatus} />
      )}
    </div>
  );
}

function OverviewView({ stats, user, windowStatus }: { stats: DashboardStats | null; user: any; windowStatus: WindowStatus | null }) {
  if (!stats) return <div className="p-10 text-center text-muted-foreground">No stats available.</div>;

  const appStats = stats.applications?.stats || { total_applications: '0', approved: '0', submitted: '0', under_review: '0', drafts: '0' };
  const recentApps = stats.applications?.recent || [];
  const recentNotifs = stats.notifications?.recent || [];
  const unreadCount = stats.notifications?.unread_count || 0;
  const docStats = stats.documents?.stats || { total: '0' };

  const totalApps = parseInt(String(appStats.total_applications || 0));
  const hasDraft = parseInt(String(appStats.drafts || 0)) > 0;

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="bg-primary rounded-2xl p-8 text-primary-foreground shadow-lg shadow-primary/20 relative overflow-hidden group">
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -mr-32 -mt-32 transition-transform duration-700 group-hover:scale-110" />
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <h1 className="text-3xl font-bold mb-2">Hello, {user?.name?.split(' ')[0] || 'Innovator'}! 👋</h1>
            <p className="text-primary-foreground/80 max-w-md">
              {totalApps === 0
                ? "Ready to change the world? Start by submitting your innovation project application today."
                : `You're making great progress! You have ${totalApps} application${totalApps === 1 ? '' : 's'} in our system.`}
            </p>
          </div>
          <div className="flex gap-4">
            {hasDraft && (
              <Link to="/dashboard/innovator/apply" className="px-6 py-3 bg-white/20 backdrop-blur-md border border-white/30 rounded-xl font-bold hover:bg-white/30 transition flex items-center gap-2">
                <FileEdit size={18} /> Continue Draft
              </Link>
            )}
            {windowStatus?.open === false ? (
              <div className="px-6 py-3 bg-white/10 border border-white/20 rounded-xl font-bold opacity-50 cursor-not-allowed flex items-center gap-2 text-primary-foreground" title={windowStatus.reason || 'Applications are currently closed'}>
                <Plus size={18} /> New Project
              </div>
            ) : (
              <Link to="/dashboard/innovator/apply" className="px-6 py-3 bg-white text-primary rounded-xl font-bold hover:shadow-xl transition flex items-center gap-2">
                <Plus size={18} /> New Project
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Application window notice */}
      {windowStatus?.open === false && (
        <div className="flex items-start gap-3 px-5 py-4 bg-amber-50 border border-amber-300 rounded-xl text-amber-800">
          <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5 text-amber-500" />
          <div>
            <p className="text-sm font-bold mb-1">Applications Not Currently Open</p>
            <p className="text-sm leading-relaxed">{windowStatus.reason || 'No application window is active.'}</p>
            <p className="text-xs text-amber-600 mt-1">Contact the coordinator for more information.</p>
          </div>
        </div>
      )}

      {/* Stats Overview */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Applications', val: appStats.total_applications || '0', icon: ClipboardCheck, color: 'text-blue-500', bg: 'bg-blue-500/10' },
          { label: 'Approved', val: appStats.approved || '0', icon: CheckCircle2, color: 'text-green-500', bg: 'bg-green-500/10' },
          { label: 'In Review', val: String(parseInt(String(appStats.under_review || 0)) + parseInt(String(appStats.submitted || 0))), icon: Clock, color: 'text-amber-500', bg: 'bg-amber-500/10' },
          { label: 'Documents', val: docStats.total || '0', icon: FileText, color: 'text-purple-500', bg: 'bg-purple-500/10' },
        ].map((item, i) => (
          <div key={i} className="bg-card border border-border rounded-2xl p-6 hover:shadow-md transition">
            <div className="flex items-center justify-between mb-4">
              <div className={cn("p-3 rounded-xl", item.bg)}>
                <item.icon className={cn("w-6 h-6", item.color)} />
              </div>
              <span className="text-3xl font-bold text-foreground">{item.val}</span>
            </div>
            <p className="text-sm font-medium text-muted-foreground">{item.label}</p>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Main Feed: Applications */}
        <div className="lg:col-span-2 bg-card border border-border rounded-2xl p-6">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-bold flex items-center gap-2">
              <FlaskConical className="text-primary" size={20} /> My Projects
            </h3>
            <Link to="/dashboard/innovator/apply" className="text-sm text-primary font-bold hover:underline">View All</Link>
          </div>

          {recentApps.length === 0 ? (
            <div className="text-center py-16 bg-secondary/20 rounded-xl border border-dashed border-border">
              <FolderOpen className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
              <p className="text-muted-foreground">No active applications found.</p>
              <Link to="/dashboard/innovator/apply" className="text-primary font-bold mt-2 inline-block">Submit one now</Link>
            </div>
          ) : (
            <div className="space-y-4">
              {recentApps.map(app => {
                const config = statusConfig[app.status] || statusConfig.submitted;
                const Icon = config.icon;
                const destination = (app.status === 'draft' || app.status === 'revision_requested') ? '/dashboard/innovator/apply' : '/dashboard/innovator?tab=startup';

                return (
                  <Link
                    key={app.id}
                    to={destination}
                    className="group flex items-center gap-4 p-4 rounded-xl border border-border hover:border-primary/30 hover:bg-primary/5 transition-all cursor-pointer"
                  >
                    <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center transition-transform group-hover:scale-110", config.color)}>
                      <Icon size={24} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="font-bold text-foreground truncate group-hover:text-primary transition-colors">{app.project_title || 'Untitled Innovation'}</h4>
                      <div className="flex items-center gap-3 mt-1">
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <Calendar size={12} /> {new Date(app.submission_date || app.created_at).toLocaleDateString()}
                        </span>
                        <span className={cn("text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-tight", config.color)}>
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

        {/* Sidebar: Notifications */}
        <div className="space-y-6">
          <InlineNotifications />

          <div className="bg-card border border-border rounded-2xl p-6">
            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
              <Trophy className="text-primary" size={20} /> Next Goal
            </h3>
            <div className="p-4 bg-secondary/30 rounded-xl relative overflow-hidden">
              <div className="relative z-10">
                <p className="text-xs font-bold text-foreground">Incubation Prep</p>
                <p className="text-[11px] text-muted-foreground mt-1">Complete your technical specs to unlock the next phase.</p>
                <div className="mt-4 bg-background h-1.5 rounded-full overflow-hidden">
                  <div className="bg-primary h-full rounded-full" style={{ width: '45%' }} />
                </div>
              </div>
              <TrendingUp className="absolute bottom-[-10px] right-[-10px] w-20 h-20 text-primary/5" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Maps pipeline stage number to a 0-based roadmap index
function getRoadmapIndex(stage: number): number {
  if (stage <= 1) return 0;        // Application phase
  if (stage <= 3) return 1;        // Prototyping / Competition
  if (stage <= 5) return 2;        // Incubation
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
      label: 'Demo Day / Competition',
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

function StartupView({ applications, user }: { applications: ApplicationSummary[]; user: any }) {
  // All apps visible in the startup view (not draft, not rejected)
  const projectApps = applications.filter(a => !['draft', 'rejected'].includes(a.status));

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ApplicationDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [showFullDetail, setShowFullDetail] = useState(false);

  // Evaluation period state
  const [activePeriod, setActivePeriod] = useState<EvaluationPeriod | null>(null);
  const [periodStatus, setPeriodStatus] = useState<PeriodStatus | null>(null);
  const [myAssessments, setMyAssessments] = useState<DetailedAssessment[]>([]);
  const [showAllFeedback, setShowAllFeedback] = useState(false);

  const draftApp = applications.find(a => a.status === 'draft');
  const revisionApp = applications.find(a => a.status === 'revision_requested');

  const selectedApp = selectedId
    ? (projectApps.find(a => a.id === selectedId) ?? projectApps[0])
    : projectApps[0];

  // Reset detail whenever the selected project changes
  useEffect(() => {
    setDetail(null);
    setShowFullDetail(false);
    setLoadingDetail(false);
  }, [selectedApp?.id]);

  // Fetch full submission detail on demand
  useEffect(() => {
    if (!showFullDetail || !selectedApp || detail || loadingDetail) return;
    setLoadingDetail(true);
    applicationService.getApplication(selectedApp.id)
      .then(d => setDetail(d))
      .catch(() => null)
      .finally(() => setLoadingDetail(false));
  }, [showFullDetail, selectedApp, detail, loadingDetail]);

  // Load active evaluation period and innovator's detailed assessments
  useEffect(() => {
    let mounted = true;
    Promise.all([listPeriods('prototyping'), getMyAssessmentDetail()])
      .then(([periodsRes, assessmentsRes]) => {
        if (!mounted) return;
        const now = new Date();
        const open = periodsRes.data.find(p => new Date(p.start_date) <= now && now <= new Date(p.end_date)) ?? null;
        setActivePeriod(open);
        setMyAssessments(assessmentsRes.data);
      })
      .catch(() => null);
    return () => { mounted = false; };
  }, []);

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
            <div className="px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border shadow-sm bg-orange-100 text-orange-700 border-orange-200">Revision Needed</div>
            {(revisionApp.resubmission_count ?? 0) >= 0 && (
              <div className={`px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border shadow-sm ${(revisionApp.resubmission_count ?? 0) >= 1 ? 'bg-red-100 text-red-700 border-red-200' : 'bg-amber-100 text-amber-700 border-amber-200'}`}>
                {revisionApp.resubmission_count ?? 0}/2 Resubmissions Used
              </div>
            )}
          </div>
        </div>
        <div className="bg-card border border-orange-200 rounded-2xl p-8 shadow-sm">
          <div className="flex items-start gap-4 mb-6">
            <div className="w-14 h-14 rounded-2xl bg-orange-500/10 flex items-center justify-center flex-shrink-0">
              <AlertCircle className="text-orange-500" size={28} />
            </div>
            <div>
              <h3 className="text-xl font-bold text-foreground">Revision Requested</h3>
              <p className="text-muted-foreground text-sm mt-1">A reviewer has requested changes to your application. Review the feedback below and resubmit.</p>
            </div>
          </div>
          {detail === null && !loadingDetail && (
            <button onClick={() => setShowFullDetail(true)} className="mb-6 text-sm font-bold text-orange-600 hover:underline flex items-center gap-1">
              Load reviewer feedback <ChevronRight size={14} />
            </button>
          )}
          {loadingDetail && <div className="py-4 flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin" /> Loading feedback...</div>}
          {detail?.reviewer_notes && (
            <div className="mb-8 p-5 bg-orange-50 border border-orange-200 rounded-xl">
              <p className="text-[10px] font-black uppercase tracking-widest text-orange-600 mb-2">Reviewer Feedback</p>
              <p className="text-sm text-orange-900 leading-relaxed whitespace-pre-wrap">{detail.reviewer_notes}</p>
            </div>
          )}
          <Link to="/dashboard/innovator/apply" className="inline-flex items-center gap-2 px-8 py-4 bg-orange-500 text-white rounded-xl font-bold shadow-lg shadow-orange-500/20 hover:bg-orange-600 transition-all">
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
  const progressPct = Math.min(100, Math.round((stage / 6) * 100));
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
          <h2 className="text-3xl font-black text-foreground tracking-tight">Startup Dashboard</h2>
          {projectApps.length > 1 ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {projectApps.map(a => (
                <button
                  key={a.id}
                  onClick={() => setSelectedId(a.id)}
                  className={cn(
                    'px-3 py-1.5 rounded-lg text-sm font-bold border transition-all truncate max-w-[200px]',
                    a.id === app.id
                      ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                      : 'bg-card text-muted-foreground border-border hover:border-primary/40 hover:text-foreground'
                  )}
                  title={a.project_title}
                >
                  {a.project_title || 'Untitled Project'}
                </button>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground mt-1">
              Managing: <span className="font-bold text-primary underline underline-offset-4">{app.project_title}</span>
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
            <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:opacity-10 transition-opacity">
              <TrendingUp size={120} />
            </div>
            <h3 className="text-xl font-bold text-foreground mb-10 flex items-center gap-3">
              <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center">
                <FlaskConical className="text-primary" size={20} />
              </div>
              Innovation Roadmap
            </h3>
            <div className="px-4">
              <div className="relative">
                <div className="absolute top-6 left-0 right-0 h-1.5 bg-secondary rounded-full" />
                <div
                  className="absolute top-6 left-0 h-1.5 bg-primary rounded-full transition-all duration-1000 shadow-[0_0_15px_rgba(176,139,50,0.4)]"
                  style={{ width: `${progressPct}%` }}
                />
                <div className="relative flex justify-between">
                  {roadmapNodes.map((node, i) => {
                    const done = i < roadmapActiveIdx;
                    const active = i === roadmapActiveIdx;
                    return (
                      <div key={node.label} className="flex flex-col items-center text-center">
                        <div className={cn(
                          'w-12 h-12 rounded-2xl border-4 border-card flex items-center justify-center z-10 transition-all duration-300',
                          done ? 'bg-primary text-white shadow-lg' :
                            active ? 'bg-card border-primary text-primary animate-pulse' :
                              'bg-secondary text-muted-foreground'
                        )}>
                          {done ? <CheckCircle2 size={24} /> : <span className="font-black text-lg">{i + 1}</span>}
                        </div>
                        <div className="mt-4">
                          <p className={cn('text-xs font-black uppercase tracking-widest', active || done ? 'text-foreground' : 'text-muted-foreground')}>
                            {node.label}
                          </p>
                          <p className="text-[10px] text-muted-foreground/60 font-bold mt-0.5">{node.desc}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Team and Mentor */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="bg-card border border-border rounded-2xl p-6 hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between mb-6">
                <h4 className="font-bold text-foreground flex items-center gap-2">
                  <User size={18} className="text-primary" /> Core Team
                </h4>
              </div>
              <div className="space-y-4">
                <div className="flex items-center justify-between p-3 rounded-xl bg-secondary/30 border border-border/50">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center font-black text-primary">
                      {app.full_name?.charAt(0) || user?.name?.charAt(0) || 'I'}
                    </div>
                    <div>
                      <p className="text-sm font-bold text-foreground">{app.full_name || user?.name || 'Innovator'}</p>
                      <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-tight">Founder & Lead</p>
                    </div>
                  </div>
                  <div className="px-2 py-1 bg-primary/10 rounded text-[9px] font-bold text-primary uppercase">Owner</div>
                </div>
                <button className="w-full py-3 rounded-xl border border-dashed border-border text-[11px] font-bold text-muted-foreground hover:bg-secondary/50 hover:text-primary transition-all flex items-center justify-center gap-2">
                  <Plus size={14} /> Add Team Member
                </button>
              </div>
            </div>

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

          {/* Submission Details */}
          <div className="bg-card border border-border rounded-2xl p-8 shadow-sm">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold text-foreground flex items-center gap-3">
                <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center">
                  <FileText className="text-primary" size={20} />
                </div>
                Submission Details
              </h3>
              <button
                onClick={() => setShowFullDetail(v => !v)}
                className="text-sm font-black uppercase tracking-widest text-primary hover:underline flex items-center gap-2"
              >
                {showFullDetail ? 'Hide Details' : 'View Full Details'}
                <ChevronRight className={cn('transition-transform duration-300', showFullDetail && 'rotate-90')} size={16} />
              </button>
            </div>
            {showFullDetail && (
              <div className="animate-in slide-in-from-top-4 duration-500 overflow-hidden">
                {loadingDetail ? (
                  <div className="py-16 flex flex-col items-center justify-center">
                    <Loader2 className="w-10 h-10 animate-spin text-primary mb-4" />
                    <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Loading Submission Data...</p>
                  </div>
                ) : detail ? (
                  <div className="space-y-10 border-t border-border pt-8">
                    <div className="space-y-4">
                      <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-primary">Executive Summary</h4>
                      <div className="p-6 bg-secondary/10 rounded-2xl border border-border/50 italic text-sm text-foreground leading-relaxed">{detail.short_summary}</div>
                    </div>
                    <div className="grid md:grid-cols-2 gap-10">
                      <div className="space-y-4">
                        <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-primary">General Objective</h4>
                        <div className="p-5 bg-card border border-border rounded-xl shadow-sm font-bold text-sm">{detail.general_objective}</div>
                      </div>
                      <div className="space-y-4">
                        <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-primary">Application Area</h4>
                        <div className="p-5 bg-card border border-border rounded-xl shadow-sm font-bold text-sm">{detail.application_area}</div>
                      </div>
                    </div>
                    <div className="space-y-4">
                      <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-primary">Methodology</h4>
                      <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">{detail.methodology}</p>
                    </div>
                    <div className="space-y-4">
                      <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-primary">Expected Output</h4>
                      <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">{detail.expected_output}</p>
                    </div>
                  </div>
                ) : (
                  <div className="py-12 text-center text-red-400">
                    <AlertCircle className="w-8 h-8 mx-auto mb-2" />
                    <p className="text-sm font-bold">Failed to load details.</p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Active Evaluation Period Banner */}
          {startupId && activePeriod && (
            <div className="bg-card border border-border rounded-2xl p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[10px] font-bold text-green-700 bg-green-100 border border-green-200 px-2 py-0.5 rounded-full">Period Open</span>
                    <span className="text-xs text-muted-foreground">Deadline: {new Date(activePeriod.end_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                  </div>
                  <h3 className="text-base font-black text-foreground">{activePeriod.label}</h3>
                  {activePeriod.rubric_name && (
                    <p className="text-xs text-muted-foreground mt-0.5">Evaluated against: <span className="font-medium text-foreground">{activePeriod.rubric_name}</span></p>
                  )}
                </div>
                {/* Step tracker */}
                <div className="hidden sm:flex items-center gap-1 text-[10px] font-bold shrink-0">
                  {['Milestone', 'Report', 'Evaluation'].map((step, i) => {
                    const done = i === 0 ? !!periodStatus?.milestone
                      : i === 1 ? !!periodStatus?.progress_report
                        : myAssessments.some(a => a.evaluation_period_id === activePeriod.id);
                    return (
                      <span key={step} className="flex items-center gap-1">
                        <span className={cn('px-2 py-0.5 rounded-full border', done ? 'bg-green-50 text-green-700 border-green-200' : 'bg-secondary text-muted-foreground border-border')}>
                          {i + 1}. {step}
                        </span>
                        {i < 2 && <ChevronRight size={10} className="text-muted-foreground" />}
                      </span>
                    );
                  })}
                </div>
              </div>

              {/* Step 1: Milestone */}
              <MilestoneInput
                periodId={activePeriod.id}
                periodLabel={activePeriod.label}
                existing={periodStatus?.milestone ?? null}
                onSaved={milestone => setPeriodStatus(prev => prev ? { ...prev, milestone } : { milestone, progress_report: null })}
                disabled={!!periodStatus?.progress_report}
              />

              {/* Step 2: Progress report — shown after milestone saved or already exists */}
              {periodStatus?.milestone && !periodStatus?.progress_report && (
                <div className="bg-secondary/10 border border-border rounded-2xl p-4 space-y-3">
                  <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Step 2 — Submit Progress Report</p>
                  <ProgressReportForm
                    periodId={activePeriod.id}
                    periodLabel={activePeriod.label}
                    onSubmitted={report => setPeriodStatus(prev => prev ? { ...prev, progress_report: report } : { milestone: null, progress_report: report })}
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


function DocumentsView({ documents: initialDocs, applications }: { documents: DocumentItem[]; applications: ApplicationSummary[] }) {
  const [docs, setDocs] = useState<DocumentItem[]>(initialDocs);
  const [searchTerm, setSearchTerm] = useState('');
  const [deleting, setDeleting] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [docError, setDocError] = useState('');
  const fileInputRef = useCallback((node: HTMLInputElement | null) => { if (node) node.value = ''; }, []);

  const filteredDocs = docs.filter(d =>
    d.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    d.original_name.toLowerCase().includes(searchTerm.toLowerCase())
  );
  const drafts = applications.filter(a => a.status === 'draft');

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setDocError('');
    try {
      const newDoc = await documentService.uploadDocument(file, file.name);
      setDocs(prev => [newDoc, ...prev]);
    } catch {
      setDocError('Upload failed. Allowed types: PDF, DOCX, XLSX, PPTX, JPG, PNG (max 10 MB).');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Delete "${name}"? This cannot be undone.`)) return;
    setDeleting(id);
    setDocError('');
    try {
      await documentService.deleteDocument(id);
      setDocs(prev => prev.filter(d => d.id !== id));
    } catch {
      setDocError('Failed to delete document.');
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div className="space-y-8 animate-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h2 className="text-3xl font-bold text-foreground">File Repository</h2>
        <label className={cn(
          "px-6 py-3 bg-primary text-white rounded-xl font-bold flex items-center gap-2 hover:opacity-90 transition cursor-pointer",
          uploading && "opacity-60 pointer-events-none"
        )}>
          {uploading ? <Loader2 size={18} className="animate-spin" /> : <Plus size={18} />}
          {uploading ? 'Uploading…' : 'Upload File'}
          <input ref={fileInputRef} type="file" className="hidden" accept=".pdf,.docx,.xlsx,.pptx,.doc,.xls,.ppt,.jpg,.jpeg,.png" onChange={handleUpload} />
        </label>
      </div>

      {docError && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-3">{docError}</p>}

      <div className="grid lg:grid-cols-4 gap-8">
        {/* Left: Drafts */}
        <div className="lg:col-span-1 space-y-6">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-2 h-2 bg-amber-500 rounded-full animate-pulse" />
            <h3 className="text-xs font-black uppercase tracking-widest text-muted-foreground">In-Progress Drafts</h3>
          </div>
          {drafts.length === 0 ? (
            <div className="p-6 bg-secondary/10 border border-dashed border-border rounded-2xl text-center">
              <p className="text-[11px] text-muted-foreground">No drafts currently saved.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {drafts.map(draft => (
                <Link key={draft.id} to="/dashboard/innovator/apply" className="block p-4 bg-card border border-border rounded-xl hover:border-amber-500/50 hover:bg-amber-500/5 transition-all group shadow-sm">
                  <p className="text-sm font-bold text-foreground truncate group-hover:text-amber-600">{draft.project_title || 'Untitled'}</p>
                  <p className="text-[10px] text-muted-foreground mt-2 font-bold uppercase tracking-tight flex items-center justify-between">
                    Step {draft.last_completed_step}/6
                    <ChevronRight size={14} className="group-hover:translate-x-1 transition-transform" />
                  </p>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Right: Documents List */}
        <div className="lg:col-span-3 space-y-6">
          <div className="bg-card border border-border rounded-2xl p-4 flex items-center gap-4 shadow-sm">
            <Search className="text-muted-foreground" size={20} />
            <input
              type="text"
              placeholder="Filter by name or type…"
              className="bg-transparent border-none focus:ring-0 text-sm flex-1 font-medium"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
            />
            <Filter size={18} className="text-muted-foreground" />
          </div>

          <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-md">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-secondary/30 text-[11px] font-black uppercase tracking-widest text-muted-foreground border-b border-border">
                  <tr>
                    <th className="px-6 py-4">Filename</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4">Uploaded</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredDocs.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-6 py-16 text-center text-muted-foreground italic">
                        {docs.length === 0 ? 'No documents yet. Upload your first file above.' : 'No documents match your search.'}
                      </td>
                    </tr>
                  ) : (
                    filteredDocs.map(doc => (
                      <tr key={doc.id} className="hover:bg-secondary/10 transition group">
                        <td className="px-6 py-5">
                          <div className="flex items-center gap-4">
                            <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center text-primary font-black text-[10px]">
                              {doc.file_type || 'DOC'}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-foreground truncate">{doc.name}</p>
                              <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-tight">{formatFileSize(doc.file_size)}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-5">
                          <span className={cn(
                            "text-[10px] px-3 py-1 rounded-full font-black uppercase tracking-widest",
                            doc.status === 'approved' ? 'bg-green-500/10 text-green-600' :
                              doc.status === 'rejected' ? 'bg-red-500/10 text-red-600' : 'bg-amber-500/10 text-amber-600'
                          )}>
                            {doc.status}
                          </span>
                        </td>
                        <td className="px-6 py-5 text-xs text-muted-foreground font-medium">
                          {new Date(doc.uploaded_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                        </td>
                        <td className="px-6 py-5 text-right">
                          <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              className="p-2 hover:bg-primary/10 rounded-lg text-muted-foreground hover:text-primary transition"
                              title="Download"
                              onClick={() => documentService.downloadDocument(doc.id, doc.original_name)}
                            >
                              <Download size={18} />
                            </button>
                            <button
                              className="p-2 hover:bg-red-50 rounded-lg text-muted-foreground hover:text-red-500 transition disabled:opacity-40"
                              title="Delete"
                              disabled={deleting === doc.id}
                              onClick={() => handleDelete(doc.id, doc.name)}
                            >
                              {deleting === doc.id ? <Loader2 size={18} className="animate-spin" /> : <Trash2 size={18} />}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
