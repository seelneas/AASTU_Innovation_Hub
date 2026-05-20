import { useState, useRef, useEffect, useCallback } from 'react';
import SignatureCanvas from 'react-signature-canvas';
import {
  Download, Upload, FileText, MessageSquare, Plus, Trash2,
  CheckCircle2, PenLine, Eraser, Send, Loader2, AlertCircle,
  ChevronDown, Eye, EyeOff, RotateCcw,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { IncubationDocument, ProposalComment } from '@/types';
import { useAuth } from '@/context/AuthContext';
import api from '@/lib/api';
import {
  getProposalTemplatePath,
  uploadProposalPdf,
  submitProposalToAdvisor,
  saveAdvisorComments,
  signDocument,
} from '@/services/incubationDocService';

const MAX_REVISIONS = 15;

const PROPOSAL_SECTIONS = [
  '1. Lead Applicant & Team Members',
  '2. Name / Title of Project',
  '3. Thematic Area',
  '4. Summary Background Context',
  '5. Project Description & Objectives',
  '6. What Makes It New and Innovative',
  '7. Pilot & Commercialization Plan',
  '8. Similar Products in Market',
  '9. Technical & Economic Feasibility',
  '10. Expected Results',
  '11. Target Beneficiaries',
  '12. How It Addresses Beneficiary Needs',
  '13. Social, Economic & Development Outcomes',
  '14. Expected Outputs & Long-Term Impact',
  '15. Success Measurement',
  '16. Challenges & Mitigation',
  '17. Additional Information',
  '18. Budget Estimate Summary',
  '19. Schedule of Activities',
  '20. References',
  '21. Declaration of Applicants',
];

// ── Authenticated blob hook ───────────────────────────────────────────────────
function usePdfObjectUrl(apiPath: string | null) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState('');

  useEffect(() => {
    if (!apiPath) return;
    let revoked = false;
    setLoading(true);
    setFetchError('');

    api.get(apiPath, { responseType: 'blob' })
      .then(res => {
        if (revoked) return;
        const url = URL.createObjectURL(res.data);
        setObjectUrl(url);
      })
      .catch(() => { if (!revoked) setFetchError('Failed to load PDF.'); })
      .finally(() => { if (!revoked) setLoading(false); });

    return () => {
      revoked = true;
      setObjectUrl(prev => { if (prev) URL.revokeObjectURL(prev); return null; });
    };
  }, [apiPath]);

  return { objectUrl, loading, fetchError };
}

function triggerDownload(objectUrl: string, filename: string) {
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = filename;
  a.click();
}

// ── PDF viewer panel (toggle show/hide) ──────────────────────────────────────
function PdfPanel({ apiPath, filename, defaultVisible = false }: {
  apiPath: string; filename: string; defaultVisible?: boolean;
}) {
  const [visible, setVisible] = useState(defaultVisible);
  const { objectUrl, loading, fetchError } = usePdfObjectUrl(visible ? apiPath : null);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Uploaded Proposal</p>
        <div className="flex gap-2">
          <button
            onClick={() => setVisible(v => !v)}
            className="flex items-center gap-1.5 px-3 py-1.5 border border-border rounded-lg text-xs font-medium hover:bg-secondary transition"
          >
            {visible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            {visible ? 'Hide' : 'View'} PDF
          </button>
          {objectUrl && (
            <button
              onClick={() => triggerDownload(objectUrl, filename)}
              className="flex items-center gap-1.5 px-3 py-1.5 border border-border rounded-lg text-xs font-medium hover:bg-secondary transition"
            >
              <Download className="w-3.5 h-3.5" /> Download
            </button>
          )}
        </div>
      </div>

      {visible && (
        <div className="rounded-xl border border-border overflow-hidden bg-secondary/10">
          {loading && (
            <div className="flex items-center justify-center h-40 gap-2 text-muted-foreground text-sm">
              <Loader2 className="w-5 h-5 animate-spin" /> Loading PDF…
            </div>
          )}
          {fetchError && (
            <div className="flex items-center justify-center h-40 gap-2 text-red-500 text-sm">
              <AlertCircle className="w-4 h-4" /> {fetchError}
            </div>
          )}
          {objectUrl && (
            <iframe
              src={objectUrl}
              title="Proposal PDF"
              className="w-full"
              style={{ height: 560, border: 'none' }}
            />
          )}
        </div>
      )}
    </div>
  );
}

// ── Standalone signature pad (no embedded iframe) ────────────────────────────
// The PDF is already visible above via PdfPanel. This component just runs a
// timer (to confirm the user has had time to read it) then shows the canvas.
function SignaturePad({ label, onSign, existingSignature, disabled }: {
  label: string;
  onSign: (dataUrl: string) => void;
  existingSignature?: string | null;
  disabled?: boolean;
}) {
  const sigRef = useRef<SignatureCanvas>(null);
  const [timeLeft, setTimeLeft] = useState(15);
  const [unlocked, setUnlocked] = useState(false);
  const [showPad, setShowPad] = useState(false);

  useEffect(() => {
    if (unlocked) return;
    const iv = setInterval(() => {
      setTimeLeft(t => {
        if (t <= 1) { setUnlocked(true); clearInterval(iv); return 0; }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(iv);
  }, [unlocked]);

  const handleConfirm = () => {
    if (!sigRef.current || sigRef.current.isEmpty()) return;
    onSign(sigRef.current.toDataURL('image/png'));
    setShowPad(false);
  };

  if (existingSignature) {
    return (
      <div className="flex items-center gap-3 p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 rounded-xl">
        <CheckCircle2 className="w-5 h-5 text-green-600 flex-shrink-0" />
        <div>
          <p className="text-sm font-semibold text-green-700">{label} — Signed</p>
          <img src={existingSignature} alt="signature" className="mt-2 h-12 object-contain border border-green-200 rounded bg-white" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3 border border-border rounded-xl p-4 bg-card">
      {/* Timer bar */}
      {!unlocked && (
        <div className="flex items-center gap-3">
          <div className="flex-1 h-1.5 bg-secondary rounded-full overflow-hidden">
            <div
              className="h-full bg-primary rounded-full transition-all duration-1000"
              style={{ width: `${((15 - timeLeft) / 15) * 100}%` }}
            />
          </div>
          <span className="text-xs font-mono text-primary font-semibold w-8 text-right">{timeLeft}s</span>
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        {unlocked
          ? 'Review complete — you may now sign the document.'
          : 'Please review the proposal PDF above before signing.'}
      </p>

      {unlocked && !showPad && (
        <button
          onClick={() => setShowPad(true)}
          disabled={disabled}
          className="flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground text-sm font-bold rounded-xl hover:opacity-90 transition disabled:opacity-40"
        >
          <PenLine className="w-4 h-4" /> {label}
        </button>
      )}

      {showPad && (
        <div className="space-y-3">
          <p className="text-sm font-medium text-foreground">Draw your signature:</p>
          <div className="border border-border rounded-lg overflow-hidden bg-white">
            <SignatureCanvas
              ref={sigRef}
              penColor="#1e3a5f"
              canvasProps={{ width: 520, height: 130, className: 'w-full touch-none' }}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => sigRef.current?.clear()}
              className="flex items-center gap-1.5 px-4 py-2 border border-border rounded-xl text-sm hover:bg-secondary transition"
            >
              <Eraser className="w-3.5 h-3.5" /> Clear
            </button>
            <button
              onClick={handleConfirm}
              className="flex items-center gap-1.5 px-5 py-2 bg-primary text-primary-foreground rounded-xl text-sm font-bold hover:opacity-90 transition"
            >
              <CheckCircle2 className="w-4 h-4" /> Confirm Signature
            </button>
            <button
              onClick={() => setShowPad(false)}
              className="ml-auto px-4 py-2 text-sm text-muted-foreground hover:text-foreground transition"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Advisor comment panel ─────────────────────────────────────────────────────
function AdvisorCommentPanel({ startupId, existingComments, onSent, onSign, advisorSigned, advisorSignature }: {
  startupId: string;
  existingComments: ProposalComment[];
  onSent: () => void;
  onSign: (dataUrl: string) => void;
  advisorSigned: boolean;
  advisorSignature: string | null;
}) {
  const [mode, setMode] = useState<'comment' | 'sign'>('comment');
  const [drafts, setDrafts] = useState<{ section: string; text: string }[]>(
    existingComments.length > 0
      ? existingComments.map(c => ({ section: c.section, text: c.text }))
      : [{ section: PROPOSAL_SECTIONS[0], text: '' }]
  );
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  const updateRow = (i: number, key: 'section' | 'text', val: string) =>
    setDrafts(d => d.map((r, idx) => idx === i ? { ...r, [key]: val } : r));

  const handleSend = async () => {
    const valid = drafts.filter(d => d.text.trim());
    if (!valid.length) { setErr('Add at least one comment.'); return; }
    setSaving(true); setErr('');
    try {
      await saveAdvisorComments(startupId, valid);
      onSent();
    } catch (e: unknown) {
      setErr((e as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message || 'Failed.');
    } finally { setSaving(false); }
  };

  if (advisorSigned) {
    return (
      <div className="flex items-center gap-3 p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 rounded-xl">
        <CheckCircle2 className="w-5 h-5 text-green-600 flex-shrink-0" />
        <div>
          <p className="text-sm font-semibold text-green-700">Approved — submitted to mentor</p>
          {advisorSignature && <img src={advisorSignature} alt="signature" className="mt-2 h-12 object-contain border border-green-200 rounded bg-white" />}
          <p className="text-xs text-green-600 mt-1">The proposal has been automatically forwarded to the mentor for review.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Mode tabs */}
      <div className="flex gap-1 bg-secondary/30 border border-border rounded-xl p-1">
        {([
          { key: 'comment', label: 'Add Comments', icon: MessageSquare },
          { key: 'sign',    label: 'Sign Instead',  icon: PenLine },
        ] as const).map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setMode(key)}
            className={cn(
              'flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold transition',
              mode === key ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <Icon className="w-4 h-4" /> {label}
          </button>
        ))}
      </div>

      {mode === 'comment' && (
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Select the section each comment refers to. Sending returns the proposal to the innovator for revision.
          </p>
          {drafts.map((row, i) => (
            <div key={i} className="border border-border rounded-xl p-3 space-y-2 bg-secondary/10">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <select
                    value={row.section}
                    onChange={e => updateRow(i, 'section', e.target.value)}
                    className="w-full px-3 py-2 pr-8 border border-border rounded-lg text-xs bg-background focus:border-primary transition appearance-none"
                  >
                    {PROPOSAL_SECTIONS.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                  <ChevronDown className="absolute right-2 top-2.5 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
                </div>
                {drafts.length > 1 && (
                  <button onClick={() => setDrafts(d => d.filter((_, idx) => idx !== i))} className="text-red-400 hover:text-red-600 flex-shrink-0">
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
              <textarea
                value={row.text}
                onChange={e => updateRow(i, 'text', e.target.value)}
                rows={3}
                placeholder="Describe what needs to be revised..."
                className="w-full px-3 py-2 border border-border rounded-lg text-sm bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition resize-none"
              />
            </div>
          ))}

          <button
            onClick={() => setDrafts(d => [...d, { section: PROPOSAL_SECTIONS[0], text: '' }])}
            className="flex items-center gap-1.5 text-xs text-primary font-medium hover:underline"
          >
            <Plus className="w-3.5 h-3.5" /> Add Another Comment
          </button>

          {err && <p className="text-xs text-red-500 flex items-center gap-1"><AlertCircle className="w-3.5 h-3.5" />{err}</p>}

          <button
            onClick={handleSend}
            disabled={saving}
            className="flex items-center gap-2 px-5 py-2.5 bg-amber-500 text-white text-sm font-bold rounded-xl hover:bg-amber-600 transition disabled:opacity-40 w-full justify-center"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            Send Back with Comments
          </button>
        </div>
      )}

      {mode === 'sign' && (
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Signing confirms you approve the proposal. It will be automatically submitted to the mentor — no further action needed from the innovator.
          </p>
          <SignaturePad label="Sign as Advisor" onSign={onSign} />
        </div>
      )}
    </div>
  );
}

// ── Comment display (advisor → innovator) ────────────────────────────────────
function AdvisorCommentDisplay({ comments }: { comments: ProposalComment[] }) {
  if (!comments.length) return null;
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <MessageSquare className="w-4 h-4 text-amber-500" />
        <h4 className="text-sm font-semibold text-foreground">Advisor Comments ({comments.length})</h4>
      </div>
      {comments.map(c => (
        <div key={c.id} className="border border-amber-200 bg-amber-50 dark:bg-amber-900/20 dark:border-amber-800 rounded-xl p-3 space-y-1">
          <p className="text-xs font-bold text-amber-700 dark:text-amber-400">{c.section}</p>
          <p className="text-sm text-foreground leading-relaxed">{c.text}</p>
        </div>
      ))}
    </div>
  );
}

// ── Revision counter badge ────────────────────────────────────────────────────
function RevisionBadge({ used }: { used: number }) {
  const left = MAX_REVISIONS - used;
  const pct = (used / MAX_REVISIONS) * 100;
  const color = left <= 3 ? 'text-red-600 border-red-200 bg-red-50' : left <= 7 ? 'text-amber-700 border-amber-200 bg-amber-50' : 'text-blue-700 border-blue-200 bg-blue-50';
  return (
    <div className={cn('flex items-center gap-3 px-4 py-2.5 border rounded-xl text-xs font-medium', color)}>
      <RotateCcw className="w-3.5 h-3.5 flex-shrink-0" />
      <div className="flex-1">
        <span>Mentor resubmissions: {used} / {MAX_REVISIONS} used &nbsp;·&nbsp; {left} remaining</span>
        <div className="mt-1.5 h-1 bg-current/20 rounded-full overflow-hidden">
          <div className="h-full bg-current rounded-full transition-all" style={{ width: `${pct}%` }} />
        </div>
      </div>
    </div>
  );
}

// ── Root component ────────────────────────────────────────────────────────────
interface Props { startupId: string; doc: IncubationDocument; onRefresh: () => void; }

export function PdfProposalViewer({ startupId, doc, onRefresh }: Props) {
  const { user } = useAuth();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState('');

  const role = user?.role;
  const isInnovator = role === 'innovator';
  const isAdvisor  = role === 'advisor';

  const hasPdf    = !!doc.pdf_file_path;
  const filename  = doc.pdf_original_name || 'proposal.pdf';
  const apiPath   = hasPdf ? `/incubation/documents/${startupId}/proposal/pdf` : null;
  const comments: ProposalComment[] = Array.isArray(doc.advisor_pdf_comments) ? doc.advisor_pdf_comments : [];
  const revCount  = doc.mentor_revision_count ?? 0;

  // Derived state helpers (support both legacy and new status values)
  const isSubmittedToAdvisor = doc.status === 'submitted_to_advisor'
    || (doc.status === 'submitted' && doc.submitted_to === 'advisor');
  const isAdvisorApproved = doc.status === 'advisor_approved' || doc.status === 'advisor_signed';
  const isMentorApproved  = doc.status === 'mentor_approved'  || doc.status === 'approved';

  // Who sent back the last revision?
  const mentorSentBack  = doc.status === 'revision_requested' && doc.mentor_revision_source === 'mentor';
  const advisorSentBack = doc.status === 'revision_requested' && doc.mentor_revision_source !== 'mentor';

  const handleUpload = useCallback(async (file: File) => {
    if (file.type !== 'application/pdf') { setErr('Only PDF files accepted.'); return; }
    if (file.size > 20 * 1024 * 1024)  { setErr('File must be under 20 MB.');  return; }
    setUploading(true); setErr('');
    try { await uploadProposalPdf(startupId, file); onRefresh(); }
    catch (e: unknown) { setErr((e as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message || 'Upload failed.'); }
    finally { setUploading(false); }
  }, [startupId, onRefresh]);

  const handleSubmitToAdvisor = async () => {
    setSubmitting(true); setErr('');
    try { await submitProposalToAdvisor(startupId); onRefresh(); }
    catch (e: unknown) { setErr((e as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message || 'Failed to submit.'); }
    finally { setSubmitting(false); }
  };

  const handleAdvisorSign = async (dataUrl: string) => {
    setErr('');
    try { await signDocument(startupId, 'detailed_proposal', dataUrl); onRefresh(); }
    catch (e: unknown) { setErr((e as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message || 'Failed to sign.'); }
  };

  const handleInnovatorSign = async (dataUrl: string) => {
    setErr('');
    try { await signDocument(startupId, 'detailed_proposal', dataUrl); onRefresh(); }
    catch (e: unknown) { setErr((e as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message || 'Failed to sign.'); }
  };


  // ── Status banner ──────────────────────────────────────────────────────────
  const bannerKey = isSubmittedToAdvisor ? 'submitted_to_advisor'
    : isAdvisorApproved ? 'advisor_approved'
    : isMentorApproved  ? 'mentor_approved'
    : doc.status;

  const banners: Record<string, { bg: string; label: string; msg: string }> = {
    draft: {
      bg: 'bg-gray-100 border-gray-200 text-gray-700',
      label: 'Draft',
      msg: isInnovator
        ? (hasPdf
            ? (doc.innovator_signed
                ? 'Proposal signed. Click below to submit to your advisor for review.'
                : 'PDF uploaded. Sign the proposal below before submitting to your advisor.')
            : 'Download the template, complete it offline, upload your PDF, then sign and submit.')
        : 'Waiting for the innovator to upload, sign, and submit.',
    },
    submitted_to_advisor: {
      bg: 'bg-blue-50 border-blue-200 text-blue-700',
      label: 'Submitted to Advisor',
      msg: isAdvisor ? 'Review the proposal. Add section comments to request revisions, or sign to approve and automatically send to the mentor.' : 'Your signed proposal is awaiting advisor review.',
    },
    // legacy alias
    submitted: {
      bg: 'bg-blue-50 border-blue-200 text-blue-700',
      label: 'Submitted to Advisor',
      msg: isAdvisor ? 'Review the proposal. Add section comments to request revisions, or sign to approve and automatically send to the mentor.' : 'Your signed proposal is awaiting advisor review.',
    },
    revision_requested: {
      bg: mentorSentBack ? 'bg-red-50 border-red-200 text-red-800' : 'bg-amber-50 border-amber-200 text-amber-800',
      label: mentorSentBack ? 'Returned by Mentor' : 'Revision Needed',
      msg: mentorSentBack
        ? (isInnovator
            ? 'Your mentor returned the proposal. Revise your PDF, re-upload, sign it, then resubmit to your advisor.'
            : 'The mentor returned this proposal. Once the innovator revises and resubmits to you, please review and sign.')
        : (isInnovator
            ? `Your advisor left ${comments.length} comment(s). Your original sign-off is preserved — upload a revised PDF and resubmit.`
            : 'Comments sent. Waiting for the innovator to revise and resubmit.'),
    },
    advisor_approved: {
      bg: 'bg-indigo-50 border-indigo-200 text-indigo-800',
      label: 'Advisor Approved',
      msg: isInnovator ? 'Your advisor approved the proposal.' : 'You have signed and approved the proposal.',
    },
    sent_to_mentor: {
      bg: 'bg-purple-50 border-purple-200 text-purple-800',
      label: 'Sent to Mentor',
      msg: 'The advisor approved the proposal. It is now awaiting mentor review.',
    },
    mentor_approved: {
      bg: 'bg-green-50 border-green-200 text-green-700',
      label: 'Mentor Approved',
      msg: 'The Detailed Proposal has been approved by the mentor.',
    },
    rejected: {
      bg: 'bg-red-50 border-red-200 text-red-800',
      label: 'Rejected',
      msg: 'The Detailed Proposal was rejected by the mentor.',
    },
  };
  const b = banners[bannerKey] || banners.draft;

  return (
    <div className="space-y-5">

      {/* Status banner */}
      <div className={cn('flex items-start gap-3 px-4 py-3 border rounded-xl text-sm', b.bg)}>
        <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
        <div><p className="font-bold">{b.label}</p><p className="text-xs mt-0.5 opacity-80">{b.msg}</p></div>
      </div>

      {/* Mentor feedback banner (visible to both parties) */}
      {mentorSentBack && doc.mentor_comments && (
        <div className="flex items-start gap-3 px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-800">
          <MessageSquare className="w-4 h-4 flex-shrink-0 mt-0.5 text-red-500" />
          <div>
            <p className="font-bold text-xs mb-1">Mentor Feedback</p>
            <p className="text-sm leading-relaxed">{doc.mentor_comments}</p>
          </div>
        </div>
      )}

      {/* Resubmission counter — shown when at least one mentor revision has happened */}
      {revCount > 0 && <RevisionBadge used={revCount} />}

      {/* Template download (public route — plain <a> works) */}
      <div className="flex items-center gap-3 p-3 bg-secondary/30 border border-border rounded-xl">
        <FileText className="w-5 h-5 text-primary flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-foreground">AASTU Proposal Template</p>
          <p className="text-xs text-muted-foreground">Download, fill offline, then upload your completed PDF.</p>
        </div>
        <a
          href={getProposalTemplatePath()}
          download="AASTU_Proposal_Template.pdf"
          className="flex items-center gap-1.5 px-4 py-2 border border-border rounded-xl text-sm font-medium hover:bg-secondary transition flex-shrink-0"
        >
          <Download className="w-4 h-4" /> Download Template
        </a>
      </div>

      {/* Upload zone — innovator only, when editable */}
      {isInnovator && (doc.status === 'draft' || doc.status === 'revision_requested') && (
        <div className="space-y-2">
          <div
            onClick={() => fileRef.current?.click()}
            className="border-2 border-dashed border-border rounded-xl p-6 text-center hover:border-primary/50 transition cursor-pointer"
          >
            {uploading
              ? <Loader2 className="w-6 h-6 animate-spin text-primary mx-auto mb-2" />
              : <Upload className="w-6 h-6 text-muted-foreground mx-auto mb-2" />
            }
            <p className="text-sm text-muted-foreground">
              {hasPdf ? 'Click to replace the uploaded PDF' : 'Click to upload your completed proposal PDF'}
            </p>
            <p className="text-xs text-muted-foreground/60 mt-1">PDF only — max 20 MB</p>
            {hasPdf && (
              <p className="text-xs text-green-600 mt-2 font-medium flex items-center justify-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> {filename} (v{doc.pdf_version}) uploaded
              </p>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="application/pdf"
            className="hidden"
            onChange={e => { const f = e.target.files?.[0]; if (f) handleUpload(f); e.target.value = ''; }}
          />
          {err && <p className="text-xs text-red-500 flex items-center gap-1"><AlertCircle className="w-3.5 h-3.5" />{err}</p>}
        </div>
      )}

      {/* Authenticated PDF viewer */}
      {hasPdf && apiPath && (
        <PdfPanel apiPath={apiPath} filename={filename} defaultVisible={isAdvisor} />
      )}

      {/* Advisor comments — shown to innovator when advisor sent back */}
      {isInnovator && advisorSentBack && comments.length > 0 && (
        <AdvisorCommentDisplay comments={comments} />
      )}

      {/* ── Innovator actions ─────────────────────────────────────────────── */}

      {/* Innovator: sign before submitting to advisor (draft, PDF uploaded, not yet signed) */}
      {isInnovator && (doc.status === 'draft' || (doc.status === 'revision_requested' && mentorSentBack)) && hasPdf && !doc.innovator_signed && (
        <div className="border-t border-border pt-4 space-y-3">
          <h4 className="text-sm font-bold text-foreground">Sign Before Submitting</h4>
          <p className="text-xs text-muted-foreground">
            Review the proposal PDF above, then sign below. Your signature is required before the proposal can be sent to your advisor.
          </p>
          {err && <p className="text-xs text-red-500 flex items-center gap-1"><AlertCircle className="w-3.5 h-3.5" />{err}</p>}
          <SignaturePad label="Sign as Innovator" onSign={handleInnovatorSign} />
        </div>
      )}

      {/* Innovator: signed — show confirmation + submit button */}
      {isInnovator && (doc.status === 'draft' || (doc.status === 'revision_requested' && mentorSentBack)) && hasPdf && doc.innovator_signed && (
        <div className="border-t border-border pt-4 space-y-3">
          <div className="flex items-center gap-3 p-3 bg-green-50 border border-green-200 rounded-xl">
            <CheckCircle2 className="w-5 h-5 text-green-600 flex-shrink-0" />
            <div>
              <p className="text-sm font-semibold text-green-700">Proposal Signed</p>
              <p className="text-xs text-green-600 mt-0.5">Your sign-off is recorded. Submit to your advisor for review.</p>
              {doc.innovator_signature_data && (
                <img src={doc.innovator_signature_data} alt="your signature" className="mt-2 h-10 object-contain border border-green-200 rounded bg-white" />
              )}
            </div>
          </div>
          {err && <p className="text-xs text-red-500 mb-2 flex items-center gap-1"><AlertCircle className="w-3.5 h-3.5" />{err}</p>}
          <button onClick={handleSubmitToAdvisor} disabled={submitting}
            className="flex items-center gap-2 px-6 py-2.5 bg-primary text-primary-foreground rounded-xl text-sm font-bold hover:opacity-90 transition disabled:opacity-40">
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            Submit to Advisor for Review
          </button>
        </div>
      )}

      {/* Advisor requested revision: original sign-off preserved, upload new PDF and resubmit */}
      {isInnovator && doc.status === 'revision_requested' && !mentorSentBack && hasPdf && (
        <div className="pt-2 border-t border-border space-y-3">
          {/* Show preserved original signature */}
          {doc.innovator_signed && doc.innovator_signature_data && (
            <div className="flex items-center gap-3 p-3 bg-blue-50 border border-blue-200 rounded-xl">
              <CheckCircle2 className="w-4 h-4 text-blue-600 flex-shrink-0" />
              <div>
                <p className="text-xs font-semibold text-blue-700">Original Sign-off Preserved</p>
                <p className="text-xs text-blue-600 mt-0.5">Your initial signature is on record and will not be altered.</p>
                <img src={doc.innovator_signature_data} alt="preserved signature" className="mt-2 h-9 object-contain border border-blue-200 rounded bg-white" />
              </div>
            </div>
          )}
          {/* If signature was reset by an older flow, show re-sign step */}
          {!doc.innovator_signed && (
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">Address the advisor comments, re-upload your revised PDF, then sign and resubmit.</p>
              {err && <p className="text-xs text-red-500 flex items-center gap-1"><AlertCircle className="w-3.5 h-3.5" />{err}</p>}
              <SignaturePad label="Sign Revised Proposal" onSign={handleInnovatorSign} />
            </div>
          )}
          {doc.innovator_signed && (
            <>
              <p className="text-xs text-muted-foreground">
                Upload your revised PDF above, then resubmit to your advisor.
              </p>
              {err && <p className="text-xs text-red-500 flex items-center gap-1"><AlertCircle className="w-3.5 h-3.5" />{err}</p>}
              <button onClick={handleSubmitToAdvisor} disabled={submitting}
                className="flex items-center gap-2 px-6 py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-sm font-bold transition disabled:opacity-40">
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                Resubmit to Advisor
              </button>
            </>
          )}
        </div>
      )}

      {/* ── Advisor actions ───────────────────────────────────────────────── */}

      {/* Advisor review panel (submitted to advisor) */}
      {isAdvisor && isSubmittedToAdvisor && hasPdf && (
        <div className="border-t border-border pt-4 space-y-4">
          <h4 className="text-sm font-bold text-foreground">Your Review Action</h4>
          {err && <p className="text-xs text-red-500 flex items-center gap-1"><AlertCircle className="w-3.5 h-3.5" />{err}</p>}
          <AdvisorCommentPanel
            startupId={startupId}
            existingComments={comments}
            onSent={onRefresh}
            onSign={handleAdvisorSign}
            advisorSigned={doc.advisor_signed}
            advisorSignature={doc.advisor_signature_data}
          />
        </div>
      )}

      {/* Advisor: legacy advisor_approved state (shouldn't occur in new flow, kept for backwards compat) */}
      {isAdvisor && isAdvisorApproved && (
        <div className="flex items-center gap-3 p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 rounded-xl">
          <CheckCircle2 className="w-5 h-5 text-green-600 flex-shrink-0" />
          <div>
            <p className="text-sm font-semibold text-green-700">Proposal approved</p>
            {doc.advisor_signature_data && (
              <img src={doc.advisor_signature_data} alt="advisor signature" className="mt-2 h-12 object-contain border border-green-200 rounded bg-white" />
            )}
          </div>
        </div>
      )}

      {/* ── Mentor Approved: show both signatures ───────────────────────── */}
      {isMentorApproved && (
        <div className="grid md:grid-cols-2 gap-4 pt-2 border-t border-border">
          {[
            { label: 'ADVISOR SIGNATURE',   data: doc.advisor_signature_data },
            { label: 'INNOVATOR SIGNATURE', data: doc.innovator_signature_data },
          ].filter(s => s.data).map(({ label, data }) => (
            <div key={label}>
              <p className="text-xs font-semibold text-muted-foreground mb-1">{label}</p>
              <img src={data!} alt={label} className="h-14 object-contain border border-border rounded bg-white p-1" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
