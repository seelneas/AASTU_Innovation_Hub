import { useState, useEffect, useRef } from 'react';
import SignatureCanvas from 'react-signature-canvas';
import {
  MessageSquare, Plus, Trash2, CheckCircle2, PenLine, Eraser,
  Send, Loader2, AlertCircle, ChevronDown, RotateCcw, Download, Upload, FileText,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { IncubationDocument, ProposalComment } from '@/types';
import { useAuth } from '@/context/AuthContext';
import {
  submitProposalToAdvisor,
  saveAdvisorComments,
  signDocument,
  uploadProposalPdf,
  fetchPdfBlobUrl,
  getProposalTemplatePath,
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

// ── PDF blob URL hook ──────────────────────────────────────────────────────────
function usePdfBlobUrl(startupId: string, pdfFilePath: string | null | undefined) {
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!pdfFilePath) { setUrl(null); return; }
    let blobUrl = '';
    setLoading(true);
    fetchPdfBlobUrl(`/incubation/documents/${startupId}/proposal/pdf`)
      .then(u => { blobUrl = u; setUrl(u); })
      .catch(() => setUrl(null))
      .finally(() => setLoading(false));
    return () => { if (blobUrl) URL.revokeObjectURL(blobUrl); };
  }, [startupId, pdfFilePath]);

  return { url, loading };
}

// ── Download PDF button ────────────────────────────────────────────────────────
function DownloadProposalPdf({ startupId, fileName }: { startupId: string; fileName?: string | null }) {
  const [loading, setLoading] = useState(false);

  const handleDownload = async () => {
    setLoading(true);
    try {
      const blobUrl = await fetchPdfBlobUrl(`/incubation/documents/${startupId}/proposal/pdf`);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = fileName || 'AASTU_Detailed_Proposal.pdf';
      a.click();
      URL.revokeObjectURL(blobUrl);
    } catch { /* silent */ } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleDownload}
      disabled={loading}
      className="flex items-center gap-1.5 px-3 py-1.5 border border-border rounded-lg text-xs font-medium hover:bg-secondary transition disabled:opacity-40"
    >
      {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
      Download PDF
    </button>
  );
}

// ── PDF viewer panel ───────────────────────────────────────────────────────────
function PdfViewerPanel({ startupId, pdfFilePath, pdfOriginalName }: {
  startupId: string;
  pdfFilePath: string | null | undefined;
  pdfOriginalName?: string | null;
}) {
  const { url, loading } = usePdfBlobUrl(startupId, pdfFilePath);

  return (
    <div className="border border-border rounded-xl overflow-hidden">
      <div className="px-4 py-2.5 border-b border-border bg-secondary/20 flex items-center justify-between">
        <div className="flex items-center gap-2 min-w-0">
          <FileText className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide truncate">
            {pdfOriginalName || 'Proposal Document'}
          </p>
        </div>
        {pdfFilePath && <DownloadProposalPdf startupId={startupId} fileName={pdfOriginalName} />}
      </div>
      {loading ? (
        <div className="flex items-center justify-center h-48 text-muted-foreground gap-2 text-sm bg-secondary/10">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading PDF…
        </div>
      ) : url ? (
        <iframe src={url} title="Proposal PDF" className="w-full bg-white" style={{ height: 560 }} />
      ) : (
        <div className="flex items-center justify-center h-48 text-muted-foreground text-sm bg-secondary/10">
          PDF not available.
        </div>
      )}
    </div>
  );
}

// ── PDF upload area ────────────────────────────────────────────────────────────
function PdfUploadArea({ startupId, onUploaded, hasExisting }: {
  startupId: string;
  onUploaded: () => void;
  hasExisting?: boolean;
}) {
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type !== 'application/pdf') { setErr('Please select a PDF file.'); return; }
    setUploading(true); setErr('');
    try {
      await uploadProposalPdf(startupId, file);
      onUploaded();
    } catch (ex: unknown) {
      setErr(
        (ex as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message
        || 'Upload failed. Please try again.'
      );
    } finally { setUploading(false); if (e.target) e.target.value = ''; }
  };

  return (
    <div className="border-2 border-dashed border-border rounded-xl p-8 text-center space-y-4 bg-secondary/10">
      <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto">
        <Upload className="w-6 h-6 text-primary" />
      </div>
      <div>
        <p className="font-semibold text-foreground text-sm">
          {hasExisting ? 'Replace Proposal PDF' : 'Upload your Proposal PDF'}
        </p>
        <p className="text-xs text-muted-foreground mt-1">
          {hasExisting
            ? 'Upload a revised PDF. This will replace the current file.'
            : 'Download the official AASTU template, complete it, then upload your filled proposal.'}
        </p>
      </div>
      <div className="flex flex-col sm:flex-row gap-3 justify-center">
        {!hasExisting && (
          <a
            href={getProposalTemplatePath()}
            download
            className="flex items-center gap-2 px-4 py-2 border border-border rounded-xl text-xs font-medium hover:bg-secondary transition"
          >
            <Download className="w-3.5 h-3.5" /> Download Template
          </a>
        )}
        <button
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          className="flex items-center gap-2 px-5 py-2 bg-primary text-primary-foreground rounded-xl text-xs font-bold hover:opacity-90 transition disabled:opacity-40"
        >
          {uploading
            ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Uploading…</>
            : <><Upload className="w-3.5 h-3.5" /> {hasExisting ? 'Replace PDF' : 'Choose PDF File'}</>
          }
        </button>
      </div>
      <input ref={fileRef} type="file" accept="application/pdf" className="hidden" onChange={handleFile} />
      {err && <p className="text-xs text-red-500">{err}</p>}
    </div>
  );
}

// ── Standalone signature pad ───────────────────────────────────────────────────
function SignaturePad({ label, onSign, existingSignature, disabled }: {
  label: string;
  onSign: (dataUrl: string) => void;
  existingSignature?: string | null;
  disabled?: boolean;
}) {
  const sigRef = useRef<SignatureCanvas>(null);
  const [showPad, setShowPad] = useState(false);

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
      {!showPad ? (
        <button
          onClick={() => setShowPad(true)}
          disabled={disabled}
          className="flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground text-sm font-bold rounded-xl hover:opacity-90 transition disabled:opacity-40"
        >
          <PenLine className="w-4 h-4" /> {label}
        </button>
      ) : (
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
              onClick={() => {
                if (!sigRef.current || sigRef.current.isEmpty()) return;
                onSign(sigRef.current.toDataURL('image/png'));
                setShowPad(false);
              }}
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

// ── Advisor comment panel ──────────────────────────────────────────────────────
function AdvisorCommentPanel({
  startupId,
  existingComments,
  onSent,
  onSign,
  advisorSigned,
  advisorSignature,
}: {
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
    setDrafts(d => d.map((r, idx) => (idx === i ? { ...r, [key]: val } : r)));

  const handleSend = async () => {
    const valid = drafts.filter(d => d.text.trim());
    if (!valid.length) { setErr('Add at least one comment.'); return; }
    setSaving(true); setErr('');
    try {
      await saveAdvisorComments(startupId, valid);
      onSent();
    } catch (e: unknown) {
      setErr(
        (e as { response?: { data?: { error?: { message?: string } } } })
          ?.response?.data?.error?.message || 'Failed.'
      );
    } finally { setSaving(false); }
  };

  if (advisorSigned) {
    return (
      <div className="flex items-center gap-3 p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 rounded-xl">
        <CheckCircle2 className="w-5 h-5 text-green-600 flex-shrink-0" />
        <div>
          <p className="text-sm font-semibold text-green-700">Approved — submitted to mentor</p>
          {advisorSignature && (
            <img src={advisorSignature} alt="signature" className="mt-2 h-12 object-contain border border-green-200 rounded bg-white" />
          )}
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
          { key: 'comment' as const, label: 'Request Revisions', icon: MessageSquare },
          { key: 'sign' as const,    label: 'Sign & Approve',    icon: PenLine },
        ]).map(({ key, label, icon: Icon }) => (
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
                  <button
                    onClick={() => setDrafts(d => d.filter((_, idx) => idx !== i))}
                    className="text-red-400 hover:text-red-600 flex-shrink-0"
                  >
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

          {err && (
            <p className="text-xs text-red-500 flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5" />{err}
            </p>
          )}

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
            Review the proposal PDF above, then sign below to approve. Your signature will be embedded
            in the document and it will be automatically submitted to the mentor.
          </p>
          <SignaturePad
            label="Sign as Advisor"
            onSign={onSign}
          />
        </div>
      )}
    </div>
  );
}

// ── Advisor comment display (innovator view) ───────────────────────────────────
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

// ── Revision counter badge ─────────────────────────────────────────────────────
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

// ── Root component ─────────────────────────────────────────────────────────────
interface Props { startupId: string; doc: IncubationDocument; onRefresh: () => void; }

export function PdfProposalViewer({ startupId, doc, onRefresh }: Props) {
  const { user } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState('');
  const [showReupload, setShowReupload] = useState(false);

  const role = user?.role;
  const isInnovator = role === 'innovator';
  const isAdvisor   = role === 'advisor';

  const comments: ProposalComment[] = Array.isArray(doc.advisor_pdf_comments)
    ? doc.advisor_pdf_comments
    : [];
  const revCount = doc.mentor_revision_count ?? 0;

  const hasPdf = !!doc.pdf_file_path;
  const isSubmittedToAdvisor =
    doc.status === 'submitted_to_advisor' ||
    (doc.status === 'submitted' && doc.submitted_to === 'advisor');
  const isAdvisorApproved = doc.status === 'advisor_approved' || doc.status === 'advisor_signed';
  const isMentorApproved  = doc.status === 'mentor_approved'  || doc.status === 'approved';
  const mentorSentBack  = doc.status === 'revision_requested' && doc.mentor_revision_source === 'mentor';
  const advisorSentBack = doc.status === 'revision_requested' && doc.mentor_revision_source !== 'mentor';
  const isEditable = isInnovator && (doc.status === 'draft' || doc.status === 'revision_requested');

  const handleSubmitToAdvisor = async () => {
    setSubmitting(true); setErr('');
    try {
      await submitProposalToAdvisor(startupId);
      onRefresh();
    } catch (e: unknown) {
      setErr(
        (e as { response?: { data?: { error?: { message?: string } } } })
          ?.response?.data?.error?.message || 'Failed to submit.'
      );
    } finally { setSubmitting(false); }
  };

  const handleAdvisorSign = async (dataUrl: string) => {
    setErr('');
    try {
      await signDocument(startupId, 'detailed_proposal', dataUrl);
      onRefresh();
    } catch (e: unknown) {
      setErr(
        (e as { response?: { data?: { error?: { message?: string } } } })
          ?.response?.data?.error?.message || 'Failed to sign.'
      );
    }
  };

  const handleInnovatorSign = async (dataUrl: string) => {
    setErr('');
    try {
      await signDocument(startupId, 'detailed_proposal', dataUrl);
      onRefresh();
    } catch (e: unknown) {
      setErr(
        (e as { response?: { data?: { error?: { message?: string } } } })
          ?.response?.data?.error?.message || 'Failed to sign.'
      );
    }
  };

  // ── Status banner ────────────────────────────────────────────────────────────
  const bannerKey = isSubmittedToAdvisor ? 'submitted_to_advisor'
    : isAdvisorApproved ? 'advisor_approved'
    : isMentorApproved  ? 'mentor_approved'
    : doc.status;

  const banners: Record<string, { bg: string; label: string; msg: string }> = {
    draft: {
      bg: 'bg-gray-100 border-gray-200 text-gray-700',
      label: 'Draft',
      msg: isInnovator
        ? (doc.innovator_signed
            ? 'Proposal signed. Click "Submit to Advisor for Review" when ready.'
            : hasPdf
              ? 'PDF uploaded. Sign the proposal below to proceed.'
              : 'Download the AASTU template, fill it in, then upload your PDF.')
        : 'Waiting for the innovator to upload and sign the proposal.',
    },
    submitted_to_advisor: {
      bg: 'bg-blue-50 border-blue-200 text-blue-700',
      label: 'Submitted to Advisor',
      msg: isAdvisor
        ? 'Review the uploaded proposal PDF. Use "Request Revisions" to send comments back, or "Sign & Approve" to forward it to the mentor.'
        : 'Your signed proposal is awaiting advisor review.',
    },
    submitted: {
      bg: 'bg-blue-50 border-blue-200 text-blue-700',
      label: 'Submitted to Advisor',
      msg: isAdvisor
        ? 'Review the uploaded proposal PDF. Request revisions or sign to approve.'
        : 'Your signed proposal is awaiting advisor review.',
    },
    revision_requested: {
      bg: mentorSentBack ? 'bg-red-50 border-red-200 text-red-800' : 'bg-amber-50 border-amber-200 text-amber-800',
      label: mentorSentBack ? 'Returned by Mentor' : 'Revision Needed',
      msg: mentorSentBack
        ? (isInnovator
            ? 'Your mentor returned the proposal. Upload a revised PDF, then sign and resubmit to your advisor.'
            : 'The mentor returned this proposal. Awaiting innovator revision.')
        : (isInnovator
            ? `Your advisor left ${comments.length} comment(s). Address the feedback, upload a revised PDF, then resubmit.`
            : 'Comments sent. Waiting for the innovator to revise and resubmit.'),
    },
    advisor_approved: {
      bg: 'bg-indigo-50 border-indigo-200 text-indigo-800',
      label: 'Advisor Approved',
      msg: isInnovator ? 'Your advisor approved the proposal. It has been sent to the mentor.' : 'You have signed and approved the proposal.',
    },
    sent_to_mentor: {
      bg: 'bg-purple-50 border-purple-200 text-purple-800',
      label: 'Sent to Mentor',
      msg: 'The advisor approved the proposal. Awaiting mentor review.',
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
        <div>
          <p className="font-bold">{b.label}</p>
          <p className="text-xs mt-0.5 opacity-80">{b.msg}</p>
        </div>
      </div>

      {/* Mentor feedback */}
      {mentorSentBack && doc.mentor_comments && (
        <div className="flex items-start gap-3 px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-800">
          <MessageSquare className="w-4 h-4 flex-shrink-0 mt-0.5 text-red-500" />
          <div>
            <p className="font-bold text-xs mb-1">Mentor Feedback</p>
            <p className="text-sm leading-relaxed">{doc.mentor_comments}</p>
          </div>
        </div>
      )}

      {/* Revision counter */}
      {revCount > 0 && <RevisionBadge used={revCount} />}

      {/* Advisor comments shown to innovator when revision requested */}
      {isInnovator && advisorSentBack && comments.length > 0 && (
        <AdvisorCommentDisplay comments={comments} />
      )}

      {/* ── INNOVATOR: editable state ─────────────────────────────────────────── */}
      {isEditable && (
        <div className="space-y-4">
          {/* No PDF yet — show upload area */}
          {!hasPdf && (
            <PdfUploadArea
              startupId={startupId}
              onUploaded={onRefresh}
              hasExisting={false}
            />
          )}

          {/* PDF uploaded */}
          {hasPdf && (
            <>
              <PdfViewerPanel
                startupId={startupId}
                pdfFilePath={doc.pdf_file_path}
                pdfOriginalName={doc.pdf_original_name}
              />

              {/* Re-upload option */}
              {!doc.innovator_signed && (
                <div className="flex items-center justify-end">
                  <button
                    onClick={() => setShowReupload(v => !v)}
                    className="text-xs text-muted-foreground hover:text-foreground transition underline"
                  >
                    {showReupload ? 'Cancel' : 'Replace PDF'}
                  </button>
                </div>
              )}
              {showReupload && (
                <PdfUploadArea
                  startupId={startupId}
                  onUploaded={() => { setShowReupload(false); onRefresh(); }}
                  hasExisting
                />
              )}

              {/* Sign section */}
              {!doc.innovator_signed && !showReupload && (
                <div className="space-y-3 pt-2 border-t border-border">
                  <p className="text-xs text-muted-foreground">
                    Review the PDF above, then sign below to confirm the content is accurate before submitting to your advisor.
                  </p>
                  {err && (
                    <p className="text-xs text-red-500 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5" />{err}
                    </p>
                  )}
                  <SignaturePad
                    label="Sign as Innovator"
                    onSign={handleInnovatorSign}
                  />
                </div>
              )}

              {/* Signed — ready to submit */}
              {doc.innovator_signed && (
                <div className="space-y-3 pt-2 border-t border-border">
                  <div className="flex items-center gap-3 p-3 bg-green-50 border border-green-200 rounded-xl">
                    <CheckCircle2 className="w-5 h-5 text-green-600 flex-shrink-0" />
                    <div>
                      <p className="text-sm font-semibold text-green-700">Proposal Signed</p>
                      <p className="text-xs text-green-600 mt-0.5">Ready to submit to your advisor.</p>
                      {doc.innovator_signature_data && (
                        <img
                          src={doc.innovator_signature_data}
                          alt="your signature"
                          className="mt-2 h-10 object-contain border border-green-200 rounded bg-white"
                        />
                      )}
                    </div>
                  </div>

                  {err && (
                    <p className="text-xs text-red-500 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5" />{err}
                    </p>
                  )}

                  <button
                    onClick={handleSubmitToAdvisor}
                    disabled={submitting}
                    className={cn(
                      'flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold transition disabled:opacity-40',
                      advisorSentBack
                        ? 'bg-amber-500 hover:bg-amber-600 text-white'
                        : 'bg-primary text-primary-foreground hover:opacity-90'
                    )}
                  >
                    {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    {advisorSentBack ? 'Resubmit to Advisor' : 'Submit to Advisor for Review'}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* ── INNOVATOR: non-editable read-only view ─────────────────────────────── */}
      {isInnovator && !isEditable && (
        <PdfViewerPanel
          startupId={startupId}
          pdfFilePath={doc.pdf_file_path}
          pdfOriginalName={doc.pdf_original_name}
        />
      )}

      {/* ── ADVISOR: Review flow ──────────────────────────────────────────────── */}
      {isAdvisor && isSubmittedToAdvisor && (
        <div className="space-y-4">
          <PdfViewerPanel
            startupId={startupId}
            pdfFilePath={doc.pdf_file_path}
            pdfOriginalName={doc.pdf_original_name}
          />

          <div className="border-t border-border pt-4">
            <h4 className="text-sm font-bold text-foreground mb-3">Your Review Action</h4>
            {err && (
              <p className="text-xs text-red-500 mb-3 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />{err}
              </p>
            )}
            <AdvisorCommentPanel
              startupId={startupId}
              existingComments={comments}
              onSent={onRefresh}
              onSign={handleAdvisorSign}
              advisorSigned={doc.advisor_signed}
              advisorSignature={doc.advisor_signature_data}
            />
          </div>
        </div>
      )}

      {/* ── ADVISOR: Approved / sent to mentor / mentor approved ─────────────── */}
      {isAdvisor && (isAdvisorApproved || doc.status === 'sent_to_mentor' || isMentorApproved) && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 rounded-xl">
            <CheckCircle2 className="w-5 h-5 text-green-600 flex-shrink-0" />
            <div>
              <p className="text-sm font-semibold text-green-700">Proposal Approved — Submitted to Mentor</p>
              {doc.advisor_signature_data && (
                <img
                  src={doc.advisor_signature_data}
                  alt="advisor signature"
                  className="mt-2 h-12 object-contain border border-green-200 rounded bg-white"
                />
              )}
            </div>
          </div>
          <PdfViewerPanel
            startupId={startupId}
            pdfFilePath={doc.pdf_file_path}
            pdfOriginalName={doc.pdf_original_name}
          />
        </div>
      )}

      {/* ── All other roles: sent_to_mentor / mentor_approved ─────────────────── */}
      {!isInnovator && !isAdvisor && (doc.status === 'sent_to_mentor' || isMentorApproved) && (
        <PdfViewerPanel
          startupId={startupId}
          pdfFilePath={doc.pdf_file_path}
          pdfOriginalName={doc.pdf_original_name}
        />
      )}

      {/* ── Mentor Approved: signature summary ───────────────────────────────── */}
      {isMentorApproved && (
        <div className="grid md:grid-cols-2 gap-4 pt-2 border-t border-border">
          {[
            { label: 'ADVISOR SIGNATURE',   data: doc.advisor_signature_data },
            { label: 'INNOVATOR SIGNATURE', data: doc.innovator_signature_data },
          ].filter(s => s.data).map(({ label, data }) => (
            <div key={label}>
              <p className="text-xs font-semibold text-muted-foreground mb-1">{label}</p>
              <img
                src={data!}
                alt={label}
                className="h-14 object-contain border border-border rounded bg-white p-1"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
