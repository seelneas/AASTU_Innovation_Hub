import { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { applicationService } from '@/services/applicationService';
import type { ApplicationFormData } from '@/services/applicationService';
import { getWindowStatus } from '@/services/windowService';
import {
  User, GraduationCap, Lightbulb, Target, MapPin, Calendar,
  Upload, CheckCircle2, XCircle, ChevronRight, ChevronLeft, FileText,
  AlertCircle, Loader2, X, Paperclip, Send, Save
} from 'lucide-react';
import { cn } from '@/lib/utils';

const SECTIONS = [
  { id: 1, title: 'Applicant Details', icon: User, desc: 'Personal & Academic' },
  { id: 2, title: 'Innovation Summary', icon: Lightbulb, desc: 'Summary & Justification' },
  { id: 3, title: 'Project Objectives', icon: Target, desc: 'General & Specific' },
  { id: 4, title: 'Application Area', icon: MapPin, desc: 'Area & Methodology' },
  { id: 5, title: 'Timeline & Resources', icon: Calendar, desc: 'Plan & Budget' },
  { id: 6, title: 'Confirmation', icon: CheckCircle2, desc: 'Review & Submit' },
];
const YEAR_OPTIONS = ['1st', '2nd', '3rd', '4th', '5th/MSc/PhD'];
const INITIAL_FORM: ApplicationFormData = {
  full_name: '', university_name: '', school_college: '', department: '',
  phone_number: '', email_address: '', submission_date: new Date().toISOString().split('T')[0],
  year_of_study: '', project_title: '', short_summary: '', background_justification: '',
  general_objective: '', specific_objectives: '', application_area: '', methodology: '',
  expected_output: '', timeline_workplan: '', budget_materials: '',
  confirmation_checked: false, gantt_chart: null, budget_table: null,
};

function Label({ children, required }: { children: React.ReactNode; required?: boolean }) {
  return <label className="block text-sm font-medium text-foreground mb-1.5">{children} {required && <span className="text-red-400">*</span>}</label>;
}
function HelpText({ children }: { children: React.ReactNode }) {
  return <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{children}</p>;
}
function FieldError({ msg }: { msg?: string }) {
  if (!msg) return null;
  return <p className="text-xs text-red-400 mt-1 flex items-center gap-1"><AlertCircle className="w-3 h-3" />{msg}</p>;
}
const inputCls = 'w-full px-4 py-2.5 bg-card border border-border rounded-lg text-foreground text-sm placeholder:text-muted-foreground/60 focus:border-primary focus:ring-2 focus:ring-primary/30 transition-all';
const textareaCls = `${inputCls} min-h-[120px] resize-y`;

export function InnovationApplication() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [form, setForm] = useState<ApplicationFormData>({ ...INITIAL_FORM, full_name: user?.name || '', email_address: user?.email || '', department: user?.department || '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [isRevision, setIsRevision] = useState(false);
  const [reviewerNotes, setReviewerNotes] = useState<string | null>(null);
  const [draftLoading, setDraftLoading] = useState(true);
  const [lastSaved, setLastSaved] = useState<string | null>(null);
  const [savedBanner, setSavedBanner] = useState(false);
  const [windowClosed, setWindowClosed] = useState(false);
  const [windowReason, setWindowReason] = useState('');
  const [resubmissionCount, setResubmissionCount] = useState(0);
  const [autoRejected, setAutoRejected] = useState(false);
  const ganttRef = useRef<HTMLInputElement>(null);
  const budgetRef = useRef<HTMLInputElement>(null);

  // Load existing draft or pending revision on mount
  useEffect(() => {
    const loadExisting = async () => {
      try {
        // Revision takes priority over draft
        const [draft, revision] = await Promise.all([
          applicationService.getDraft(),
          applicationService.getPendingRevision(),
        ]);

        const source = revision || draft;

        if (revision) {
          setIsRevision(true);
          setReviewerNotes(revision.reviewer_notes || null);
          setResubmissionCount(revision.resubmission_count ?? 0);
        } else {
          // Only check window for fresh (non-revision) submissions
          try {
            const winRes = await getWindowStatus();
            if (!winRes.data.open) {
              setWindowClosed(true);
              setWindowReason(winRes.data.reason || 'The application window is not currently open.');
            }
          } catch { /* window API unavailable — allow submission */ }
        }

        if (!source) return;

        setDraftId(source.id);
        setStep(source.last_completed_step || 1);
        setForm({
          full_name: source.full_name || user?.name || '',
          university_name: source.university_name || '',
          school_college: source.school_college || '',
          department: source.department || user?.department || '',
          phone_number: source.phone_number || '',
          email_address: source.email_address || user?.email || '',
          submission_date: source.submission_date ? new Date(source.submission_date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
          year_of_study: source.year_of_study || '',
          project_title: source.project_title || '',
          short_summary: source.short_summary || '',
          background_justification: source.background_justification || '',
          general_objective: source.general_objective || '',
          specific_objectives: source.specific_objectives || '',
          application_area: source.application_area || '',
          methodology: source.methodology || '',
          expected_output: source.expected_output || '',
          timeline_workplan: source.timeline_workplan || '',
          budget_materials: source.budget_materials || '',
          confirmation_checked: false,
          gantt_chart: null, budget_table: null,
        });
        setLastSaved(source.updated_at);
      } catch (err) { console.error('Failed to load existing application:', err); }
      finally { setDraftLoading(false); }
    };
    loadExisting();
  }, [user]);

  const set = (field: keyof ApplicationFormData, value: any) => {
    setForm(p => ({ ...p, [field]: value }));
    if (errors[field]) setErrors(p => { const n = { ...p }; delete n[field]; return n; });
  };

  const validateStep = (s: number): boolean => {
    const e: Record<string, string> = {};
    const req = (f: keyof ApplicationFormData, label: string) => { const v = form[f]; if (!v || (typeof v === 'string' && !v.trim())) e[f] = `${label} is required`; };
    if (s === 1) { req('full_name', 'Full name'); req('university_name', 'University'); req('school_college', 'School/College'); req('department', 'Department'); req('phone_number', 'Phone'); req('email_address', 'Email'); req('year_of_study', 'Year of study'); req('project_title', 'Project title'); if (form.email_address && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email_address)) e.email_address = 'Invalid email'; }
    if (s === 2) { req('short_summary', 'Summary'); req('background_justification', 'Background'); }
    if (s === 3) { req('general_objective', 'General objective'); req('specific_objectives', 'Specific objectives'); }
    if (s === 4) { req('application_area', 'Application area'); req('methodology', 'Methodology'); req('expected_output', 'Expected output'); }
    if (s === 5) { req('timeline_workplan', 'Timeline'); req('budget_materials', 'Budget'); }
    if (s === 6 && !form.confirmation_checked) e.confirmation_checked = 'You must confirm';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const next = () => { if (validateStep(step) && step < 6) setStep(step + 1); };
  const prev = () => { if (step > 1) setStep(step - 1); };

  const handleSaveDraft = useCallback(async () => {
    setSaving(true);
    try {
      if (draftId) {
        await applicationService.updateDraft(draftId, form, step);
      } else {
        const res = await applicationService.saveDraft(form, step);
        setDraftId(res.data.id);
      }
      setLastSaved(new Date().toISOString());
      setSavedBanner(true);
      setTimeout(() => setSavedBanner(false), 3000);
    } catch (err: any) {
      const msg = err?.response?.data?.error?.message || 'Failed to save draft.';
      setErrors({ _global: msg });
    } finally { setSaving(false); }
  }, [draftId, form, step]);

  const handleSubmit = async () => {
    if (!validateStep(step)) return;
    setSubmitting(true);
    try {
      const result = await applicationService.submitApplication(form, draftId || undefined);
      if (result?.data?.rejected) {
        setAutoRejected(true);
      } else {
        setSuccess(true);
      }
    } catch (err: any) {
      const msg = err?.response?.data?.error?.message || 'Submission failed. Please try again.';
      setErrors({ _global: msg });
    } finally { setSubmitting(false); }
  };

  const handleFile = (field: 'gantt_chart' | 'budget_table', file: File | null) => {
    if (!file) return set(field, null);
    const allowed = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/msword', 'application/vnd.ms-excel'];
    if (!allowed.includes(file.type)) { setErrors(p => ({ ...p, [field]: 'Only PDF, DOCX, XLSX allowed' })); return; }
    if (file.size > 10 * 1024 * 1024) { setErrors(p => ({ ...p, [field]: 'Max file size is 10 MB' })); return; }
    set(field, file);
  };

  if (draftLoading) {
    return <div className="min-h-[60vh] flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  }

  if (success) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-card border border-border rounded-2xl p-10 text-center max-w-md w-full">
          <div className="w-16 h-16 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-4"><CheckCircle2 className="w-8 h-8 text-green-400" /></div>
          <h2 className="text-2xl font-bold text-foreground mb-2">Application Submitted!</h2>
          <p className="text-muted-foreground text-sm mb-6">Your innovation project application has been received. You will be notified once it has been reviewed.</p>
          <button onClick={() => navigate('/dashboard/innovator')} className="px-6 py-2.5 bg-primary text-primary-foreground rounded-lg font-medium hover:opacity-90 transition">Back to Dashboard</button>
        </motion.div>
      </div>
    );
  }

  if (autoRejected) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-card border border-border rounded-2xl p-10 text-center max-w-md w-full">
          <div className="w-16 h-16 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-4"><XCircle className="w-8 h-8 text-red-400" /></div>
          <h2 className="text-2xl font-bold text-foreground mb-2">Application Rejected</h2>
          <p className="text-muted-foreground text-sm mb-6">The maximum number of resubmissions has been reached. Your application has been permanently rejected. Please contact the coordinator if you have questions.</p>
          <button onClick={() => navigate('/dashboard/innovator')} className="px-6 py-2.5 bg-red-600 text-white rounded-lg font-medium hover:bg-red-700 transition">Back to Dashboard</button>
        </motion.div>
      </div>
    );
  }

  const FileChip = ({ file, onRemove }: { file: File; onRemove: () => void }) => (
    <div className="flex items-center gap-2 bg-primary/10 border border-primary/20 rounded-lg px-3 py-2 mt-2">
      <Paperclip className="w-4 h-4 text-primary flex-shrink-0" />
      <span className="text-sm text-foreground truncate flex-1">{file.name}</span>
      <span className="text-xs text-muted-foreground">{(file.size / 1024 / 1024).toFixed(1)} MB</span>
      <button onClick={onRemove} className="text-muted-foreground hover:text-red-400 transition"><X className="w-4 h-4" /></button>
    </div>
  );

  const renderSection = () => {
    const fade = { initial: { opacity: 0, x: 20 }, animate: { opacity: 1, x: 0 }, exit: { opacity: 0, x: -20 }, transition: { duration: 0.25 } };
    switch (step) {
      case 1: return (
        <motion.div key="s1" {...fade} className="space-y-5"><div className="grid md:grid-cols-2 gap-5">
          <div><Label required>Full Name</Label><input className={inputCls} value={form.full_name} onChange={e => set('full_name', e.target.value)} placeholder="Enter your legal name" /><FieldError msg={errors.full_name} /></div>
          <div><Label required>University Name</Label><input className={inputCls} value={form.university_name} onChange={e => set('university_name', e.target.value)} placeholder="e.g. Addis Ababa Science & Technology University" /><FieldError msg={errors.university_name} /></div>
          <div><Label required>School / College</Label><input className={inputCls} value={form.school_college} onChange={e => set('school_college', e.target.value)} placeholder="e.g. School of Engineering" /><FieldError msg={errors.school_college} /></div>
          <div><Label required>Department</Label><input className={inputCls} value={form.department} onChange={e => set('department', e.target.value)} placeholder="e.g. Software Engineering" /><FieldError msg={errors.department} /></div>
          <div><Label required>Phone Number</Label><input type="tel" className={inputCls} value={form.phone_number} onChange={e => set('phone_number', e.target.value)} placeholder="+251 9XX XXX XXX" /><FieldError msg={errors.phone_number} /></div>
          <div><Label required>Email Address</Label><input type="email" className={inputCls} value={form.email_address} onChange={e => set('email_address', e.target.value)} placeholder="you@example.com" /><FieldError msg={errors.email_address} /></div>
          <div><Label required>Submission Date</Label><input type="date" className={inputCls} value={form.submission_date} onChange={e => set('submission_date', e.target.value)} /><FieldError msg={errors.submission_date} /></div>
          <div><Label required>Year of Study</Label><select className={inputCls} value={form.year_of_study} onChange={e => set('year_of_study', e.target.value)}><option value="">Select year...</option>{YEAR_OPTIONS.map(y => <option key={y} value={y}>{y} Year</option>)}</select><FieldError msg={errors.year_of_study} /></div>
        </div><div><Label required>Project Title</Label><input className={inputCls} value={form.project_title} onChange={e => set('project_title', e.target.value)} placeholder="A clear, concise, innovation-focused title" /><HelpText>Choose a title that clearly reflects your innovation idea</HelpText><FieldError msg={errors.project_title} /></div></motion.div>
      );
      case 2: return (
        <motion.div key="s2" {...fade} className="space-y-5">
          <div><Label required>Short Summary of the Innovation Project</Label><textarea className={textareaCls} rows={6} value={form.short_summary} onChange={e => set('short_summary', e.target.value)} placeholder="Provide a ~0.5 page summary..." /><HelpText>Cover the subject importance, problem statement, objectives, approach, expected results</HelpText><FieldError msg={errors.short_summary} /></div>
          <div><Label required>Background and Justification</Label><textarea className={textareaCls} rows={6} value={form.background_justification} onChange={e => set('background_justification', e.target.value)} placeholder="Describe the problem area, context, need for innovation..." /><HelpText>Explain the problem area, context, need for innovation, and its relevance</HelpText><FieldError msg={errors.background_justification} /></div>
        </motion.div>
      );
      case 3: return (
        <motion.div key="s3" {...fade} className="space-y-5">
          <div><Label required>General Objective</Label><input className={inputCls} value={form.general_objective} onChange={e => set('general_objective', e.target.value)} placeholder="One sentence summarizing the project's overall intention" /><HelpText>One sentence summarizing the project title and overall intention</HelpText><FieldError msg={errors.general_objective} /></div>
          <div><Label required>Specific Objectives</Label><textarea className={textareaCls} rows={6} value={form.specific_objectives} onChange={e => set('specific_objectives', e.target.value)} placeholder="• Objective 1&#10;• Objective 2&#10;• Objective 3" /><HelpText>List 3–6 bullet points expressing what you aim to accomplish</HelpText><FieldError msg={errors.specific_objectives} /></div>
        </motion.div>
      );
      case 4: return (
        <motion.div key="s4" {...fade} className="space-y-5">
          <div><Label required>Description of the Application Area</Label><textarea className={textareaCls} rows={5} value={form.application_area} onChange={e => set('application_area', e.target.value)} placeholder="Where will this innovation be applied?..." /><FieldError msg={errors.application_area} /></div>
          <div><Label required>Methodology / Proposed Solution</Label><textarea className={textareaCls} rows={5} value={form.methodology} onChange={e => set('methodology', e.target.value)} placeholder="Describe your approach..." /><FieldError msg={errors.methodology} /></div>
          <div><Label required>Expected Output</Label><textarea className={textareaCls} rows={4} value={form.expected_output} onChange={e => set('expected_output', e.target.value)} placeholder="Describe the final product..." /><FieldError msg={errors.expected_output} /></div>
        </motion.div>
      );
      case 5: return (
        <motion.div key="s5" {...fade} className="space-y-5">
          <div><Label required>Timeline / Work Plan</Label><textarea className={textareaCls} rows={5} value={form.timeline_workplan} onChange={e => set('timeline_workplan', e.target.value)} placeholder="Outline major tasks and durations..." /><FieldError msg={errors.timeline_workplan} /></div>
          <div><Label>Gantt Chart Upload</Label><div className="border-2 border-dashed border-border rounded-lg p-5 text-center hover:border-primary/50 transition cursor-pointer" onClick={() => ganttRef.current?.click()}><Upload className="w-6 h-6 text-muted-foreground mx-auto mb-2" /><p className="text-sm text-muted-foreground">Click to upload Gantt Chart</p><p className="text-xs text-muted-foreground/60 mt-1">PDF, DOCX, XLSX — Max 10 MB</p></div><input ref={ganttRef} type="file" className="hidden" accept=".pdf,.docx,.xlsx,.doc,.xls" onChange={e => handleFile('gantt_chart', e.target.files?.[0] || null)} />{form.gantt_chart && <FileChip file={form.gantt_chart} onRemove={() => set('gantt_chart', null)} />}<FieldError msg={errors.gantt_chart} /></div>
          <div><Label required>Budget & Materials</Label><textarea className={textareaCls} rows={5} value={form.budget_materials} onChange={e => set('budget_materials', e.target.value)} placeholder="Detailed breakdown..." /><FieldError msg={errors.budget_materials} /></div>
          <div><Label>Budget Table Upload</Label><div className="border-2 border-dashed border-border rounded-lg p-5 text-center hover:border-primary/50 transition cursor-pointer" onClick={() => budgetRef.current?.click()}><Upload className="w-6 h-6 text-muted-foreground mx-auto mb-2" /><p className="text-sm text-muted-foreground">Click to upload Budget Table</p><p className="text-xs text-muted-foreground/60 mt-1">PDF, DOCX, XLSX — Max 10 MB</p></div><input ref={budgetRef} type="file" className="hidden" accept=".pdf,.docx,.xlsx,.doc,.xls" onChange={e => handleFile('budget_table', e.target.files?.[0] || null)} />{form.budget_table && <FileChip file={form.budget_table} onRemove={() => set('budget_table', null)} />}<FieldError msg={errors.budget_table} /></div>
        </motion.div>
      );
      case 6: return (
        <motion.div key="s6" {...fade} className="space-y-6">
          <div className="grid md:grid-cols-2 gap-4">{[{ label: 'Full Name', val: form.full_name },{ label: 'University', val: form.university_name },{ label: 'Department', val: form.department },{ label: 'Year', val: form.year_of_study },{ label: 'Email', val: form.email_address },{ label: 'Phone', val: form.phone_number }].map(({ label, val }) => (<div key={label} className="bg-secondary/50 rounded-lg p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="text-sm text-foreground font-medium truncate">{val || '—'}</p></div>))}</div>
          <div className="bg-secondary/50 rounded-lg p-3"><p className="text-xs text-muted-foreground">Project Title</p><p className="text-sm text-foreground font-medium">{form.project_title || '—'}</p></div>
          <div className="bg-secondary/50 rounded-lg p-3"><p className="text-xs text-muted-foreground mb-2">Attachments</p>{form.gantt_chart ? <p className="text-sm text-foreground flex items-center gap-2"><Paperclip className="w-3 h-3" /> {form.gantt_chart.name}</p> : <p className="text-sm text-muted-foreground/60">No Gantt Chart uploaded</p>}{form.budget_table ? <p className="text-sm text-foreground flex items-center gap-2 mt-1"><Paperclip className="w-3 h-3" /> {form.budget_table.name}</p> : <p className="text-sm text-muted-foreground/60 mt-1">No Budget Table uploaded</p>}</div>
          {isRevision && (
            <div className={cn(
              'flex items-center gap-3 px-4 py-3 rounded-lg border text-sm',
              resubmissionCount >= 2
                ? 'bg-red-50 border-red-200 text-red-700'
                : 'bg-amber-50 border-amber-200 text-amber-700'
            )}>
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>
                {resubmissionCount >= 2
                  ? 'Maximum resubmissions reached. Submitting will permanently reject this application.'
                  : <>Resubmission <strong>{resubmissionCount}</strong> of <strong>2</strong> used. {resubmissionCount >= 1 && 'This is your final resubmission opportunity.'}</>
                }
              </span>
            </div>
          )}
          <div className={cn('border rounded-lg p-4 transition', errors.confirmation_checked ? 'border-red-400 bg-red-400/5' : 'border-border')}><label className="flex items-start gap-3 cursor-pointer"><input type="checkbox" checked={form.confirmation_checked} onChange={e => set('confirmation_checked', e.target.checked)} className="mt-0.5 w-5 h-5 rounded border-border" /><span className="text-sm text-foreground leading-relaxed">I confirm that all information provided is accurate and that this innovation proposal is my original work. <span className="text-red-400">*</span></span></label><FieldError msg={errors.confirmation_checked} /></div>
          {errors._global && <div className="bg-red-400/10 border border-red-400/30 rounded-lg p-3 text-sm text-red-400 flex items-center gap-2"><AlertCircle className="w-4 h-4 flex-shrink-0" />{errors._global}</div>}
        </motion.div>
      );
      default: return null;
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className={cn("rounded-xl p-6 text-primary-foreground", isRevision ? "bg-gradient-to-r from-orange-500 to-orange-400" : "bg-gradient-to-r from-primary to-primary/70")}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3 mb-1"><FileText className="w-6 h-6" /><div><h1 className="text-2xl font-bold">{isRevision ? 'Revise & Resubmit Application' : 'Innovation Project Application'}</h1><p className="text-sm opacity-80">{isRevision ? 'Address the reviewer feedback below and resubmit your updated proposal.' : 'Complete all sections to submit your innovation proposal for review'}</p></div></div>
          {draftId && lastSaved && !isRevision && <div className="text-xs opacity-70 text-right"><p>Draft saved</p><p>{new Date(lastSaved).toLocaleTimeString()}</p></div>}
        </div>
      </div>

      {/* Window closed banner — blocks fresh submissions */}
      {windowClosed && !isRevision && (
        <div className="flex items-start gap-3 px-5 py-4 bg-red-50 border border-red-300 rounded-xl text-red-800">
          <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5 text-red-500" />
          <div>
            <p className="text-sm font-bold mb-1">Applications Closed</p>
            <p className="text-sm leading-relaxed">{windowReason}</p>
            <p className="text-xs text-red-600 mt-1">Contact the coordinator for more information.</p>
          </div>
        </div>
      )}

      {/* Reviewer feedback banner */}
      {isRevision && reviewerNotes && (
        <div className="flex items-start gap-3 px-5 py-4 bg-orange-50 border border-orange-300 rounded-xl text-orange-800">
          <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5 text-orange-500" />
          <div>
            <p className="text-sm font-bold mb-1">Reviewer Feedback</p>
            <p className="text-sm leading-relaxed whitespace-pre-wrap">{reviewerNotes}</p>
          </div>
        </div>
      )}

      {/* Stepper */}
      <div className="bg-card border border-border rounded-xl p-4 overflow-x-auto">
        <div className="flex items-center gap-1 min-w-[600px]">
          {SECTIONS.map((s, i) => {
            const Icon = s.icon; const done = step > s.id; const active = step === s.id;
            return (
              <div key={s.id} className="flex items-center flex-1">
                <button onClick={() => { if (done) setStep(s.id); }} className={cn('flex items-center gap-2 px-3 py-2 rounded-lg transition-all w-full', active ? 'bg-primary/15 text-primary' : done ? 'text-green-400 hover:bg-green-400/10 cursor-pointer' : 'text-muted-foreground')}>
                  <div className={cn('w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-bold border', active ? 'border-primary bg-primary text-primary-foreground' : done ? 'border-green-400 bg-green-400/20 text-green-400' : 'border-border')}>{done ? <CheckCircle2 className="w-4 h-4" /> : s.id}</div>
                  <div className="hidden lg:block text-left"><p className="text-xs font-semibold leading-tight">{s.title}</p></div>
                </button>
                {i < SECTIONS.length - 1 && <div className={cn('w-4 h-0.5 flex-shrink-0', done ? 'bg-green-400' : 'bg-border')} />}
              </div>
            );
          })}
        </div>
      </div>

      {/* Draft saved banner */}
      <AnimatePresence>
        {savedBanner && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25 }}
            className="flex items-center gap-3 px-5 py-3 bg-green-500/10 border border-green-500/30 rounded-xl text-green-700"
          >
            <CheckCircle2 className="w-5 h-5 flex-shrink-0 text-green-500" />
            <div>
              <p className="text-sm font-semibold">Draft saved successfully</p>
              <p className="text-xs text-green-600/80">Your progress has been saved. You can continue anytime from your dashboard.</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Form Body */}
      <div className="bg-card border border-border rounded-xl p-6">
        <div className="flex items-center gap-3 mb-6 pb-4 border-b border-border">
          {(() => { const Icon = SECTIONS[step - 1].icon; return <Icon className="w-5 h-5 text-primary" />; })()}
          <div><h2 className="text-lg font-semibold text-foreground">Section {step}: {SECTIONS[step - 1].title}</h2><p className="text-xs text-muted-foreground">{SECTIONS[step - 1].desc}</p></div>
        </div>
        <AnimatePresence mode="wait">{renderSection()}</AnimatePresence>
      </div>

      {/* Navigation */}
      <div className="flex items-center justify-between">
        <button onClick={prev} disabled={step === 1} className={cn('flex items-center gap-2 px-5 py-2.5 rounded-lg font-medium text-sm transition', step === 1 ? 'opacity-30 cursor-not-allowed text-muted-foreground' : 'bg-card border border-border text-foreground hover:bg-secondary')}><ChevronLeft className="w-4 h-4" /> Previous</button>
        <div className="flex items-center gap-3">
          {/* Save Draft Button */}
          <button onClick={handleSaveDraft} disabled={saving} className="flex items-center gap-2 px-5 py-2.5 bg-card border border-border text-foreground rounded-lg font-medium text-sm hover:bg-secondary transition disabled:opacity-50">
            {saving ? <><Loader2 className="w-4 h-4 animate-spin" /> Saving...</> : <><Save className="w-4 h-4" /> Save Draft</>}
          </button>
          {step < 6 ? (
            <button onClick={next} className="flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-lg font-medium text-sm hover:opacity-90 transition">Next <ChevronRight className="w-4 h-4" /></button>
          ) : (
            <button onClick={handleSubmit} disabled={submitting || (windowClosed && !isRevision) || !form.confirmation_checked} className={cn("flex items-center gap-2 px-6 py-2.5 text-white rounded-lg font-medium text-sm transition disabled:opacity-50 disabled:cursor-not-allowed", isRevision ? "bg-orange-500 hover:bg-orange-600" : "bg-green-600 hover:bg-green-700")}>
              {submitting ? <><Loader2 className="w-4 h-4 animate-spin" /> Submitting...</> : <><Send className="w-4 h-4" /> {isRevision ? 'Resubmit Application' : 'Submit Application'}</>}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
