import { useState, useCallback } from 'react';
import SignatureCanvas from 'react-signature-canvas';
import { useRef } from 'react';
import {
  MessageSquare, Plus, Trash2, CheckCircle2, PenLine, Eraser,
  Send, Loader2, AlertCircle, ChevronDown, Save, RotateCcw, Eye, Edit3, Download,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { IncubationDocument, ProposalComment } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { ScrollToSign } from './ScrollToSign';
import { ProposalTemplate } from './DocumentTemplates';
import {
  saveDocument,
  submitProposalToAdvisor,
  saveAdvisorComments,
  signDocument,
} from '@/services/incubationDocService';
import api from '@/lib/api';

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

interface TeamMember { name: string; email: string; phone: string; role: string; }

// ── Proposal fill form ─────────────────────────────────────────────────────────
function ProposalFillForm({
  data,
  onChange,
}: {
  data: Record<string, unknown>;
  onChange: (k: string, v: unknown) => void;
}) {
  const members: TeamMember[] = Array.isArray(data.team_members)
    ? (data.team_members as TeamMember[])
    : [];

  const addMember = () =>
    onChange('team_members', [...members, { name: '', email: '', phone: '', role: '' }]);
  const removeMember = (i: number) =>
    onChange('team_members', members.filter((_, idx) => idx !== i));
  const updateMember = (i: number, key: keyof TeamMember, val: string) => {
    const rows = [...members];
    rows[i] = { ...rows[i], [key]: val };
    onChange('team_members', rows);
  };

  const textField = (key: string, label: string, hint?: string, rows = 4) => (
    <div key={key} className="space-y-1.5">
      <label className="block text-xs font-bold text-primary uppercase tracking-wide">{label}</label>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      <textarea
        value={String(data[key] || '')}
        onChange={e => onChange(key, e.target.value)}
        rows={rows}
        className="w-full px-3 py-2.5 border border-border rounded-xl text-sm bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition resize-y"
      />
    </div>
  );

  return (
    <div className="space-y-6">

      {/* Section 1: Team Members */}
      <div className="space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-primary uppercase tracking-wide">1. Lead Applicant &amp; Team Members</p>
            <p className="text-xs text-muted-foreground mt-0.5">Attach CV of each member (max 2 pages). Include supervisor name if students/alumni.</p>
          </div>
          <button
            onClick={addMember}
            className="flex items-center gap-1 text-xs text-primary font-medium hover:underline flex-shrink-0 mt-0.5"
          >
            <Plus className="w-3.5 h-3.5" /> Add Member
          </button>
        </div>

        {members.length === 0 && (
          <p className="text-xs text-muted-foreground italic py-2 px-3 border border-dashed border-border rounded-xl">
            No team members added yet. Click "Add Member" to start.
          </p>
        )}

        <div className="space-y-2">
          {members.map((m, i) => (
            <div key={i} className="p-3 border border-border rounded-xl bg-secondary/10 space-y-2">
              <div className="grid grid-cols-2 gap-2">
                {([
                  { key: 'name' as const, placeholder: 'Full Name' },
                  { key: 'email' as const, placeholder: 'Email Address' },
                  { key: 'phone' as const, placeholder: 'Phone Number' },
                  { key: 'role' as const, placeholder: 'Role in Team (e.g. Lead, Member)' },
                ] as { key: keyof TeamMember; placeholder: string }[]).map(f => (
                  <input
                    key={f.key}
                    type="text"
                    value={m[f.key]}
                    onChange={e => updateMember(i, f.key, e.target.value)}
                    placeholder={f.placeholder}
                    className="px-3 py-2 border border-border rounded-lg text-xs bg-background focus:border-primary focus:ring-1 focus:ring-primary/20 transition"
                  />
                ))}
              </div>
              <button
                onClick={() => removeMember(i)}
                className="flex items-center gap-1 text-xs text-red-400 hover:text-red-600 transition"
              >
                <Trash2 className="w-3.5 h-3.5" /> Remove
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Sections 2–20 */}
      {textField('project_title', '2. Name / Title of the Innovation Incubation Project', undefined, 2)}
      {textField('thematic_area', '3. Thematic Area of the Innovation Incubation Project', undefined, 2)}
      {textField('summary_background', '4. Summary Background Context', 'Max. 150 words', 4)}
      {textField('description_objectives', '5. Brief Description — Objectives, Core Functions, Main Components, Demand & Key Users', 'Max. 600 words', 6)}
      {textField('innovation_novelty', '6. What Makes This Innovation New and Innovative?', 'Max. 100 words', 3)}
      {textField('pilot_plan', '7. Where Will the Product / Service Be Piloted and Commercialized?', 'Max. 100 words', 3)}
      {textField('market_comparison', '8. Similar Products / Services in the Market?', 'Max. 100 words', 3)}
      {textField('feasibility', '9. Technical and Economic Feasibility', 'Max. 100 words', 3)}
      {textField('expected_results', '10. Expected Results', 'Max. 100 words', 3)}
      {textField('target_beneficiaries', '11. Target Beneficiaries', undefined, 3)}
      {textField('beneficiary_needs', '12. How Does the Product / Service Address Beneficiary Needs?', 'Max. 100 words', 3)}
      {textField('social_economic_outcomes', '13. Social, Economic and Development Outcomes', 'Max. 100 words', 3)}
      {textField('expected_outputs', '14. Expected Outputs and Long-Term Impact', 'Max. 200 words', 4)}
      {textField('success_measurement', '15. How Will You Measure Success?', undefined, 3)}
      {textField('challenges_mitigation', '16. Unanticipated Challenges and Mitigation Strategies', 'Max. 100 words', 3)}
      {textField('additional_info', '17. Additional Information', 'Max. 100 words (optional)', 3)}
      {textField('budget_estimate', '18. Budget Estimate Summary', 'Brief summary — see Budget List document for full breakdown.', 3)}
      {textField('schedule', '19. Schedule of Activities / Timetable', undefined, 4)}
      {textField('references', '20. References', 'Optional', 3)}

      {/* Section 21 — static declaration */}
      <div className="space-y-1.5">
        <p className="text-xs font-bold text-primary uppercase tracking-wide">21. Declaration of Applicants</p>
        <div className="border-l-4 border-primary/60 pl-3 py-2.5 bg-secondary/20 rounded-r-xl">
          <p className="text-xs text-muted-foreground italic leading-relaxed">
            We declare that the information presented in this form and accompanying documents is true and verifiable.
            We further understand that there is no legal recourse possible against the evaluation panel's decision,
            including in the event of non-selection or rejection; or, if an award is made but we do not complete
            the detailed work plan within the specified time-frame or it is considered of insufficient quality as
            determined by the University.
          </p>
        </div>
        <p className="text-xs text-muted-foreground">Your digital signature in the "Preview &amp; Sign" tab constitutes your declaration.</p>
      </div>
    </div>
  );
}

// ── Standalone signature pad ──────────────────────────────────────────────────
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
  proposalData,
  innovatorSignature,
  existingComments,
  onSent,
  onSign,
  advisorSigned,
  advisorSignature,
}: {
  startupId: string;
  proposalData: Record<string, unknown>;
  innovatorSignature: string | null;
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
            Scroll through the full proposal below to confirm your review, then sign to approve. Signing automatically submits it to the mentor.
          </p>
          <ScrollToSign
            documentContent={
              <ProposalTemplate
                data={proposalData}
                innovatorSignature={innovatorSignature}
                advisorSignature={null}
              />
            }
            signerLabel="Sign as Advisor"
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

// ── Download PDF button ────────────────────────────────────────────────────────
function DownloadProposalPdf({ startupId }: { startupId: string }) {
  const [loading, setLoading] = useState(false);

  const handleDownload = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/incubation/documents/${startupId}/proposal/pdf`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'AASTU_Detailed_Proposal.pdf';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // silent fail — user can try again
    } finally {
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

// ── Scrollable proposal preview panel ─────────────────────────────────────────
function ProposalPreviewPanel({ data, innovatorSignature, advisorSignature, startupId }: {
  data: Record<string, unknown>;
  innovatorSignature?: string | null;
  advisorSignature?: string | null;
  startupId: string;
}) {
  return (
    <div className="border border-border rounded-xl overflow-hidden bg-white">
      <div className="px-4 py-2.5 border-b border-border bg-secondary/20 flex items-center justify-between">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Proposal Document</p>
        <DownloadProposalPdf startupId={startupId} />
      </div>
      <div className="p-5 overflow-y-auto" style={{ maxHeight: 540 }}>
        <ProposalTemplate
          data={data}
          innovatorSignature={innovatorSignature}
          advisorSignature={advisorSignature}
        />
      </div>
    </div>
  );
}

// ── Root component ─────────────────────────────────────────────────────────────
interface Props { startupId: string; doc: IncubationDocument; onRefresh: () => void; }

export function PdfProposalViewer({ startupId, doc, onRefresh }: Props) {
  const { user } = useAuth();
  const [formData, setFormData] = useState<Record<string, unknown>>(
    doc.form_data && Object.keys(doc.form_data).length > 0 ? doc.form_data : {}
  );
  const [tab, setTab] = useState<'edit' | 'preview'>('edit');
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState('');

  const role = user?.role;
  const isInnovator = role === 'innovator';
  const isAdvisor   = role === 'advisor';

  const comments: ProposalComment[] = Array.isArray(doc.advisor_pdf_comments)
    ? doc.advisor_pdf_comments
    : [];
  const revCount = doc.mentor_revision_count ?? 0;

  const isSubmittedToAdvisor =
    doc.status === 'submitted_to_advisor' ||
    (doc.status === 'submitted' && doc.submitted_to === 'advisor');
  const isAdvisorApproved = doc.status === 'advisor_approved' || doc.status === 'advisor_signed';
  const isMentorApproved  = doc.status === 'mentor_approved'  || doc.status === 'approved';
  const mentorSentBack  = doc.status === 'revision_requested' && doc.mentor_revision_source === 'mentor';
  const advisorSentBack = doc.status === 'revision_requested' && doc.mentor_revision_source !== 'mentor';
  const isEditable = isInnovator && (doc.status === 'draft' || doc.status === 'revision_requested');

  const updateField = useCallback((k: string, v: unknown) => {
    setFormData(prev => ({ ...prev, [k]: v }));
  }, []);

  const handleSave = async () => {
    setSaving(true); setErr('');
    try {
      await saveDocument(startupId, 'detailed_proposal', formData);
      onRefresh();
    } catch (e: unknown) {
      setErr(
        (e as { response?: { data?: { error?: { message?: string } } } })
          ?.response?.data?.error?.message || 'Save failed.'
      );
    } finally { setSaving(false); }
  };

  const handleSubmitToAdvisor = async () => {
    // Auto-save before submitting
    try { await saveDocument(startupId, 'detailed_proposal', formData); } catch { /* ignore */ }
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
    // Save current form data first, then sign
    try { await saveDocument(startupId, 'detailed_proposal', formData); } catch { /* ignore */ }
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
            ? 'Proposal signed. Switch to "Preview & Sign" then submit to your advisor.'
            : 'Fill in all sections below, save your draft, then switch to "Preview & Sign" to read and sign before submitting.')
        : 'Waiting for the innovator to complete and submit.',
    },
    submitted_to_advisor: {
      bg: 'bg-blue-50 border-blue-200 text-blue-700',
      label: 'Submitted to Advisor',
      msg: isAdvisor
        ? 'Review the proposal document. Use "Request Revisions" to send comments back, or "Sign & Approve" to forward it to the mentor.'
        : 'Your signed proposal is awaiting advisor review.',
    },
    submitted: {
      bg: 'bg-blue-50 border-blue-200 text-blue-700',
      label: 'Submitted to Advisor',
      msg: isAdvisor
        ? 'Review the proposal document. Request revisions or sign to approve.'
        : 'Your signed proposal is awaiting advisor review.',
    },
    revision_requested: {
      bg: mentorSentBack ? 'bg-red-50 border-red-200 text-red-800' : 'bg-amber-50 border-amber-200 text-amber-800',
      label: mentorSentBack ? 'Returned by Mentor' : 'Revision Needed',
      msg: mentorSentBack
        ? (isInnovator
            ? 'Your mentor returned the proposal. Revise the sections, then sign and resubmit to your advisor.'
            : 'The mentor returned this proposal. Awaiting innovator revision.')
        : (isInnovator
            ? `Your advisor left ${comments.length} comment(s). Address the feedback, then resubmit.`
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

      {/* ── INNOVATOR: Edit / Preview & Sign flow ─────────────────────────────── */}
      {isEditable && (
        <div className="space-y-4">
          {/* Tab bar */}
          <div className="flex gap-1 bg-secondary/30 border border-border rounded-xl p-1">
            {([
              { key: 'edit' as const,    label: 'Edit Proposal',    icon: Edit3 },
              { key: 'preview' as const, label: 'Preview & Sign', icon: Eye },
            ]).map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={cn(
                  'flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold transition',
                  tab === key
                    ? 'bg-card shadow-sm text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <Icon className="w-4 h-4" /> {label}
              </button>
            ))}
          </div>

          {/* Edit tab */}
          {tab === 'edit' && (
            <div className="space-y-5">
              <ProposalFillForm data={formData} onChange={updateField} />
              {err && (
                <p className="text-xs text-red-500 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />{err}
                </p>
              )}
              <div className="flex items-center gap-3 pt-2 border-t border-border">
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="flex items-center gap-2 px-5 py-2.5 border border-border rounded-xl text-sm font-medium hover:bg-secondary transition disabled:opacity-40"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  Save Draft
                </button>
                <p className="text-xs text-muted-foreground">
                  Switch to "Preview &amp; Sign" when ready to sign and submit.
                </p>
              </div>
            </div>
          )}

          {/* Preview & Sign tab */}
          {tab === 'preview' && (
            <div className="space-y-4">
              {!doc.innovator_signed ? (
                <>
                  <p className="text-xs text-muted-foreground">
                    Review the complete proposal below. Scroll to the very bottom to unlock the signature pad.
                    Your signature confirms the content is accurate before it goes to your advisor.
                  </p>
                  {err && (
                    <p className="text-xs text-red-500 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5" />{err}
                    </p>
                  )}
                  <ScrollToSign
                    documentContent={
                      <ProposalTemplate
                        data={formData}
                        innovatorSignature={null}
                        advisorSignature={null}
                      />
                    }
                    signerLabel="Sign as Innovator"
                    onSign={handleInnovatorSign}
                  />
                </>
              ) : (
                <div className="space-y-4">
                  {/* Read-only preview with innovator sig */}
                  <div className="border border-border rounded-xl overflow-hidden bg-white">
                    <div className="px-4 py-2.5 border-b border-border bg-secondary/20 flex items-center justify-between">
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Proposal Preview</p>
                      <DownloadProposalPdf startupId={startupId} />
                    </div>
                    <div className="p-5 overflow-y-auto" style={{ maxHeight: 420 }}>
                      <ProposalTemplate
                        data={formData}
                        innovatorSignature={doc.innovator_signature_data}
                        advisorSignature={null}
                      />
                    </div>
                  </div>

                  {/* Signed confirmation */}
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
            </div>
          )}
        </div>
      )}

      {/* ── INNOVATOR: non-editable read-only view (submitted / approved) ─────── */}
      {isInnovator && !isEditable && (
        <ProposalPreviewPanel
          data={doc.form_data || {}}
          innovatorSignature={doc.innovator_signature_data}
          advisorSignature={isMentorApproved ? doc.advisor_signature_data : null}
          startupId={startupId}
        />
      )}

      {/* ── ADVISOR: Review flow (proposal submitted for their review) ───────── */}
      {isAdvisor && isSubmittedToAdvisor && (
        <div className="space-y-4">
          {/* Scrollable proposal view */}
          <ProposalPreviewPanel
            data={doc.form_data || {}}
            innovatorSignature={doc.innovator_signature_data}
            advisorSignature={null}
            startupId={startupId}
          />

          {/* Action panel */}
          <div className="border-t border-border pt-4">
            <h4 className="text-sm font-bold text-foreground mb-3">Your Review Action</h4>
            {err && (
              <p className="text-xs text-red-500 mb-3 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5" />{err}
              </p>
            )}
            <AdvisorCommentPanel
              startupId={startupId}
              proposalData={doc.form_data || {}}
              innovatorSignature={doc.innovator_signature_data}
              existingComments={comments}
              onSent={onRefresh}
              onSign={handleAdvisorSign}
              advisorSigned={doc.advisor_signed}
              advisorSignature={doc.advisor_signature_data}
            />
          </div>
        </div>
      )}

      {/* ── ADVISOR: Approved state ───────────────────────────────────────────── */}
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
          <ProposalPreviewPanel
            data={doc.form_data || {}}
            innovatorSignature={doc.innovator_signature_data}
            advisorSignature={doc.advisor_signature_data}
            startupId={startupId}
          />
        </div>
      )}

      {/* ── All roles: sent_to_mentor / mentor_approved — show with both sigs ── */}
      {!isInnovator && !isAdvisor && (doc.status === 'sent_to_mentor' || isMentorApproved) && (
        <ProposalPreviewPanel
          data={doc.form_data || {}}
          innovatorSignature={doc.innovator_signature_data}
          advisorSignature={doc.advisor_signature_data}
          startupId={startupId}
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
