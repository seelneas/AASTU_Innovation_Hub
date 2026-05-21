import { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { applicationService } from '@/services/applicationService';
import type { ApplicationFormData, TeamMember } from '@/services/applicationService';
import {
  getWindowStatus,
  APPLICATION_AREAS,
  DEFAULT_STUDENT_FIELDS,
  DEFAULT_STAFF_FIELDS,
  type FieldConfig,
} from '@/services/windowService';
import {
  User, Lightbulb, Target, MapPin, Calendar, Users, Pencil,
  Upload, CheckCircle2, XCircle, ChevronRight, ChevronLeft, FileText,
  AlertCircle, Loader2, X, Paperclip, Send, Save, Plus, LogOut,
  GraduationCap, Briefcase,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  AASTU_COLLEGES,
  getDepartmentsForCollege,
  inferCollegeFromDepartment,
  isAastuCollege,
} from '@/lib/aastuAcademics';
import { ApplicationAreasDisplay } from '@/components/ApplicationAreasDisplay';
import {
  parseApplicationAreas,
  serializeApplicationAreas,
  formatApplicationAreasDisplay,
  hasApplicationAreas,
} from '@/lib/applicationAreas';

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
  applicant_type: '',
  full_name: '', school_college: '', department: '',
  phone_number: '', email_address: '', submission_date: new Date().toISOString().split('T')[0],
  year_of_study: '', project_title: '', short_summary: '', background_justification: '',
  general_objective: '', specific_objectives: '', application_area: '', methodology: '',
  expected_output: '', timeline_workplan: '', budget_materials: '',
  confirmation_checked: false, gantt_chart: null, budget_table: null,
  team_members: [],
};

function Label({ children, required }: { children: React.ReactNode; required?: boolean }) {
  return <label className="block text-sm font-medium text-foreground mb-1.5">{children} {required && <span className="text-red-400">*</span>}</label>;
}
function HelpText({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-muted-foreground mt-2 leading-relaxed">{children}</p>;
}

function SectionIntro({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-muted/30 px-5 py-4 sm:px-6 sm:py-5 mb-2">
      <p className="text-sm font-semibold text-foreground mb-1">{title}</p>
      <p className="text-sm text-muted-foreground leading-relaxed">{children}</p>
    </div>
  );
}
function FieldError({ msg }: { msg?: string }) {
  if (!msg) return null;
  return <p className="text-xs text-red-400 mt-1 flex items-center gap-1"><AlertCircle className="w-3 h-3" />{msg}</p>;
}
const inputCls = 'w-full px-4 py-2.5 bg-card border border-border rounded-lg text-foreground text-sm placeholder:text-muted-foreground/60 focus:border-primary focus:ring-2 focus:ring-primary/30 transition-all';
const textareaCls = `${inputCls} min-h-[120px] resize-y`;

export function InnovationApplication() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [applicantType, setApplicantType] = useState<'student' | 'staff' | ''>('');
  const [formConfig, setFormConfig] = useState<{ student: FieldConfig[]; staff: FieldConfig[] }>({
    student: DEFAULT_STUDENT_FIELDS,
    staff: DEFAULT_STAFF_FIELDS,
  });
  const [customData, setCustomData] = useState<Record<string, string>>({});
  const [form, setForm] = useState<ApplicationFormData>({ ...INITIAL_FORM, full_name: user?.name || '', email_address: user?.email || '', department: user?.department || '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [autoSaving, setAutoSaving] = useState(false);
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
  const [blockedByStatus, setBlockedByStatus] = useState<string | null>(null);
  const [fileUploadState, setFileUploadState] = useState<{
    gantt_chart: { progress: number | null; uploading: boolean; done: boolean };
    budget_table: { progress: number | null; uploading: boolean; done: boolean };
  }>({
    gantt_chart: { progress: null, uploading: false, done: false },
    budget_table: { progress: null, uploading: false, done: false },
  });
  const ganttRef = useRef<HTMLInputElement>(null);
  const budgetRef = useRef<HTMLInputElement>(null);
  const formRef = useRef(form);
  const stepRef = useRef(step);
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const persistDraftRef = useRef<(opts?: { showBanner?: boolean }) => Promise<void>>(async () => {});

  useEffect(() => {
    formRef.current = form;
  }, [form]);

  useEffect(() => {
    stepRef.current = step;
  }, [step]);

  useEffect(() => {
    return () => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    };
  }, []);

  // Load existing draft or pending revision on mount
  useEffect(() => {
    const loadExisting = async () => {
      try {
        const [draft, revision, myApps] = await Promise.all([
          applicationService.getDraft(),
          applicationService.getPendingRevision(),
          applicationService.getMyApplications(),
        ]);

        const source = revision || draft;

        if (revision) {
          setIsRevision(true);
          setReviewerNotes(revision.reviewer_notes || null);
          setResubmissionCount(revision.resubmission_count ?? 0);
        } else {
          // Block if an active application already exists (not draft, not revision)
          const blockingApp = myApps.find(a =>
            ['submitted', 'under_review', 'approved'].includes(a.status)
          );
          if (blockingApp) {
            setBlockedByStatus(blockingApp.status);
            return;
          }

          // Only check window for fresh (non-revision) submissions
          try {
            const winRes = await getWindowStatus();
            if (!winRes.data.open) {
              setWindowClosed(true);
              setWindowReason(winRes.data.reason || 'The application window is not currently open.');
            } else {
              const stripUniversity = (fields: FieldConfig[]) =>
                fields.filter(f => f.key !== 'university_name');
              const stripStaffFields = (fields: FieldConfig[]) =>
                stripUniversity(fields).filter(f => !['year_of_study'].includes(f.key));
              setFormConfig({
                student: stripUniversity(winRes.data.student_form_config ?? DEFAULT_STUDENT_FIELDS),
                staff: stripStaffFields(winRes.data.staff_form_config ?? DEFAULT_STAFF_FIELDS),
              });
            }
          } catch { /* window API unavailable — allow submission */ }
        }

        if (!source) return;

        setDraftId(source.id);
        setStep(source.last_completed_step || 1);
        const savedApplicantType = (source as any).applicant_type as 'student' | 'staff' | '';
        if (savedApplicantType === 'student' || savedApplicantType === 'staff') {
          setApplicantType(savedApplicantType);
        }
        const loadedCollege =
          source.school_college ||
          (savedApplicantType === 'student' && source.department
            ? inferCollegeFromDepartment(source.department)
            : '');
        setForm({
          applicant_type: (source as any).applicant_type || '',
          full_name: source.full_name || user?.name || '',
          school_college: loadedCollege,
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

  const handleStudentCollegeChange = (college: string) => {
    set('school_college', college);
    const depts = getDepartmentsForCollege(college);
    if (form.department && !depts.includes(form.department)) {
      set('department', '');
    }
  };

  const renderStudentCollegeDepartment = () => {
    const college = form.school_college;
    const departments = getDepartmentsForCollege(college);
    const collegeLabel = getActiveFields().find(f => f.key === 'school_college')?.label ?? 'College';
    const deptLabel = getActiveFields().find(f => f.key === 'department')?.label ?? 'Department';

    return (
      <>
        {isEnabled('school_college') && (
          <div>
            <Label required={isRequired('school_college')}>{collegeLabel}</Label>
            <select
              className={inputCls}
              value={isAastuCollege(college) ? college : ''}
              onChange={e => handleStudentCollegeChange(e.target.value)}
            >
              <option value="">Select college…</option>
              {AASTU_COLLEGES.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <HelpText>Choose your college at AASTU. Your department list will update based on this selection.</HelpText>
            <FieldError msg={errors.school_college} />
          </div>
        )}
        {isEnabled('department') && (
          <div>
            <Label required={isRequired('department')}>{deptLabel}</Label>
            <select
              className={inputCls}
              value={departments.includes(form.department) ? form.department : ''}
              disabled={!isAastuCollege(college)}
              onChange={e => set('department', e.target.value)}
            >
              <option value="">{isAastuCollege(college) ? 'Select department…' : 'Select a college first'}</option>
              {departments.map(d => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
            <FieldError msg={errors.department} />
          </div>
        )}
      </>
    );
  };

  const getActiveFields = (): FieldConfig[] =>
    applicantType ? formConfig[applicantType] : formConfig.student;

  const isEnabled = (key: string): boolean => {
    const f = getActiveFields().find(fc => fc.key === key);
    return f ? f.enabled : true;
  };

  const isRequired = (key: string): boolean => {
    const f = getActiveFields().find(fc => fc.key === key);
    return f ? f.enabled && f.required : false;
  };

  const renderCustomFields = (section: number) => {
    const customs = getActiveFields().filter(f => f.is_custom && f.section === section && f.enabled);
    if (!customs.length) return null;
    return (
      <>
        {customs.map(f => (
          <div key={f.key}>
            <label className="block text-sm font-medium text-foreground mb-1.5">
              {f.label} {f.required && <span className="text-red-400">*</span>}
              <span className="ml-1.5 text-[9px] bg-blue-100 text-blue-600 px-1.5 py-0.5 rounded font-semibold uppercase">custom</span>
            </label>
            {f.type === 'textarea' ? (
              <textarea
                className={textareaCls}
                rows={4}
                value={customData[f.key] || ''}
                onChange={e => setCustomData(p => ({ ...p, [f.key]: e.target.value }))}
                placeholder={f.placeholder || ''}
              />
            ) : (
              <input
                type="text"
                className={inputCls}
                value={customData[f.key] || ''}
                onChange={e => setCustomData(p => ({ ...p, [f.key]: e.target.value }))}
                placeholder={f.placeholder || ''}
              />
            )}
          </div>
        ))}
      </>
    );
  };

  const validateStep = (s: number): boolean => {
    const e: Record<string, string> = {};
    const req = (key: keyof ApplicationFormData, label: string) => {
      if (!isRequired(key)) return;
      const v = form[key];
      if (!v || (typeof v === 'string' && !v.trim())) e[key] = `${label} is required`;
    };
    if (s === 1) {
      req('full_name', 'Full name');
      if (applicantType === 'student') {
        req('school_college', 'College');
        req('department', 'Department');
        if (isRequired('department') && form.school_college && form.department) {
          const depts = getDepartmentsForCollege(form.school_college);
          if (!depts.includes(form.department)) {
            e.department = 'Select a valid department for your college';
          }
        }
      } else if (applicantType === 'staff') {
        req('school_college', 'School / College');
        req('department', 'Department');
      }
      req('phone_number', 'Phone');
      req('email_address', 'Email');
      if (applicantType === 'student') req('year_of_study', 'Year of study');
      req('project_title', 'Project title');
      if (form.email_address && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email_address)) e.email_address = 'Invalid email';
    }
    if (s === 2) { req('short_summary', 'Summary'); req('background_justification', 'Background'); }
    if (s === 3) { req('general_objective', 'General objective'); req('specific_objectives', 'Specific objectives'); }
    if (s === 4) {
      if (isRequired('application_area') && !hasApplicationAreas(form.application_area)) {
        e.application_area = 'Select at least one application area';
      }
      req('methodology', 'Methodology');
      req('expected_output', 'Expected output');
    }
    if (s === 5) { req('timeline_workplan', 'Timeline'); req('budget_materials', 'Budget'); }
    if (s === 6 && !form.confirmation_checked) e.confirmation_checked = 'You must confirm';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const persistDraft = useCallback(async (opts?: { showBanner?: boolean }) => {
    if (blockedByStatus) return;
    if (windowClosed && !isRevision) return;
    if (!applicantType && !isRevision) return;

    const payload = formRef.current;
    const currentStep = stepRef.current;

    if (opts?.showBanner) {
      setSaving(true);
    } else {
      setAutoSaving(true);
    }

    try {
      if (draftId) {
        await applicationService.updateDraft(draftId, payload, currentStep);
      } else {
        const res = await applicationService.saveDraft(payload, currentStep);
        setDraftId(res.data.id);
      }
      setLastSaved(new Date().toISOString());
      if (opts?.showBanner) {
        setSavedBanner(true);
        setTimeout(() => setSavedBanner(false), 3000);
      }
    } catch (err: any) {
      if (opts?.showBanner) {
        const msg = err?.response?.data?.error?.message || 'Failed to save draft.';
        setErrors({ _global: msg });
      }
    } finally {
      setSaving(false);
      setAutoSaving(false);
    }
  }, [draftId, blockedByStatus, windowClosed, isRevision, applicantType]);

  useEffect(() => {
    persistDraftRef.current = persistDraft;
  }, [persistDraft]);

  const flushAutoSave = useCallback(() => {
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    void persistDraftRef.current({ showBanner: false });
  }, []);

  const handleFieldBlur = useCallback(() => {
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = setTimeout(() => flushAutoSave(), 400);
  }, [flushAutoSave]);

  const next = async () => {
    if (!validateStep(step)) return;
    await persistDraft({ showBanner: false });
    if (step < 6) setStep(step + 1);
  };
  const prev = () => { if (step > 1) setStep(step - 1); };

  const handleSaveDraft = () => persistDraft({ showBanner: true });

  const selectedApplicationAreas = parseApplicationAreas(form.application_area);

  const toggleApplicationArea = (area: string) => {
    setForm((p) => {
      const current = parseApplicationAreas(p.application_area);
      const nextAreas = current.includes(area)
        ? current.filter((a) => a !== area)
        : [...current, area];
      const updated = { ...p, application_area: serializeApplicationAreas(nextAreas) };
      formRef.current = updated;
      return updated;
    });
    if (errors.application_area) {
      setErrors((prev) => {
        const n = { ...prev };
        delete n.application_area;
        return n;
      });
    }
    queueMicrotask(() => void persistDraftRef.current({ showBanner: false }));
  };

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

  const handleFile = async (field: 'gantt_chart' | 'budget_table', file: File | null) => {
    if (!file) {
      set(field, null);
      setFileUploadState(p => ({ ...p, [field]: { progress: null, uploading: false, done: false } }));
      return;
    }
    const allowed = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/msword', 'application/vnd.ms-excel'];
    if (!allowed.includes(file.type)) { setErrors(p => ({ ...p, [field]: 'Only PDF, DOCX, XLSX allowed' })); return; }
    if (file.size > 10 * 1024 * 1024) { setErrors(p => ({ ...p, [field]: 'Max file size is 10 MB' })); return; }
    set(field, file);
    setFileUploadState(p => ({ ...p, [field]: { progress: 0, uploading: true, done: false } }));
    const onProgress = (pct: number) =>
      setFileUploadState(p => ({ ...p, [field]: { ...p[field], progress: pct } }));
    try {
      const formWithFile = { ...form, [field]: file };
      if (draftId) {
        await applicationService.updateDraft(draftId, formWithFile, step, onProgress);
      } else {
        const res = await applicationService.saveDraft(formWithFile, step, onProgress);
        setDraftId(res.data.id);
      }
      setLastSaved(new Date().toISOString());
      setFileUploadState(p => ({ ...p, [field]: { progress: 100, uploading: false, done: true } }));
    } catch {
      setFileUploadState(p => ({ ...p, [field]: { progress: null, uploading: false, done: false } }));
    }
  };

  const addTeamMember = () =>
    setForm(p => ({ ...p, team_members: [...(p.team_members || []), { name: '', role: '' }] }));

  const updateTeamMember = (idx: number, field: keyof TeamMember, value: string) =>
    setForm(p => {
      const members = [...(p.team_members || [])];
      members[idx] = { ...members[idx], [field]: value };
      return { ...p, team_members: members };
    });

  const removeTeamMember = (idx: number) =>
    setForm(p => ({ ...p, team_members: (p.team_members || []).filter((_, i) => i !== idx) }));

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

  if (blockedByStatus) {
    const BLOCKED_CFG: Record<string, { title: string; desc: string; cta: string; ctaPath: string; colorClass: string }> = {
      submitted: {
        title: 'Application Already Submitted',
        desc: 'Your proposal is waiting to be assigned to a mentor. You cannot start a new application while this one is active.',
        cta: 'Back to Dashboard', ctaPath: '/dashboard/innovator',
        colorClass: 'bg-blue-500/20 text-blue-400',
      },
      under_review: {
        title: 'Application Under Review',
        desc: 'A mentor is currently evaluating your proposal. Once a decision is made you will be notified.',
        cta: 'Back to Dashboard', ctaPath: '/dashboard/innovator',
        colorClass: 'bg-amber-500/20 text-amber-400',
      },
      approved: {
        title: 'Application Approved',
        desc: 'Congratulations! Your proposal was accepted and your startup profile has been created. You are now in the Prototyping phase.',
        cta: 'View Startup Profile', ctaPath: '/dashboard/innovator?tab=startup',
        colorClass: 'bg-green-500/20 text-green-400',
      },
    };
    const cfg = BLOCKED_CFG[blockedByStatus] ?? BLOCKED_CFG.submitted;
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
          className="bg-card border border-border rounded-2xl p-10 text-center max-w-md w-full shadow-sm">
          <div className={cn('w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-5', cfg.colorClass)}>
            <AlertCircle className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold text-foreground mb-3">{cfg.title}</h2>
          <p className="text-muted-foreground text-sm mb-8 leading-relaxed">{cfg.desc}</p>
          <button onClick={() => navigate(cfg.ctaPath)}
            className="px-6 py-2.5 bg-primary text-primary-foreground rounded-lg font-medium hover:opacity-90 transition">
            {cfg.cta}
          </button>
        </motion.div>
      </div>
    );
  }

  const renderSection = () => {
    const fade = { initial: { opacity: 0, x: 20 }, animate: { opacity: 1, x: 0 }, exit: { opacity: 0, x: -20 }, transition: { duration: 0.25 } };
    switch (step) {
      case 1: return (
        <motion.div key="s1" {...fade} className="space-y-8">
          <SectionIntro title="About this section">
            Provide your identity and project identity so coordinators and mentors can reach you and understand who is
            leading the innovation. Fields marked with * are required for your applicant type.
          </SectionIntro>
          <div className="grid md:grid-cols-2 gap-6">
          {isEnabled('full_name') && <div><Label required={isRequired('full_name')}>Full Name</Label><input className={inputCls} value={form.full_name} onChange={e => set('full_name', e.target.value)} placeholder="Enter your legal name" /><FieldError msg={errors.full_name} /></div>}
          {applicantType === 'student'
            ? renderStudentCollegeDepartment()
            : (
              <>
                {isEnabled('school_college') && (
                  <div>
                    <Label required={isRequired('school_college')}>School / College</Label>
                    <input className={inputCls} value={form.school_college} onChange={e => set('school_college', e.target.value)} placeholder="e.g. School of Engineering" />
                    <FieldError msg={errors.school_college} />
                  </div>
                )}
                {isEnabled('department') && (
                  <div>
                    <Label required={isRequired('department')}>Department</Label>
                    <input className={inputCls} value={form.department} onChange={e => set('department', e.target.value)} placeholder="e.g. Software Engineering" />
                    <FieldError msg={errors.department} />
                  </div>
                )}
              </>
            )}
          {isEnabled('phone_number') && <div><Label required={isRequired('phone_number')}>Phone Number</Label><input type="tel" className={inputCls} value={form.phone_number} onChange={e => set('phone_number', e.target.value)} placeholder="+251 9XX XXX XXX" /><FieldError msg={errors.phone_number} /></div>}
          {isEnabled('email_address') && <div><Label required={isRequired('email_address')}>Email Address</Label><input type="email" className={inputCls} value={form.email_address} onChange={e => set('email_address', e.target.value)} placeholder="you@example.com" /><FieldError msg={errors.email_address} /></div>}
          {isEnabled('submission_date') && <div><Label required={isRequired('submission_date')}>Submission Date</Label><input type="date" className={inputCls} value={form.submission_date} onChange={e => set('submission_date', e.target.value)} /><FieldError msg={errors.submission_date} /></div>}
          {applicantType === 'student' && isEnabled('year_of_study') && <div><Label required={isRequired('year_of_study')}>Year of Study</Label><select className={inputCls} value={form.year_of_study} onChange={e => set('year_of_study', e.target.value)}><option value="">Select year...</option>{YEAR_OPTIONS.map(y => <option key={y} value={y}>{y} Year</option>)}</select><FieldError msg={errors.year_of_study} /></div>}
        </div>
          {isEnabled('project_title') && <div><Label required={isRequired('project_title')}>Project Title</Label><input className={inputCls} value={form.project_title} onChange={e => set('project_title', e.target.value)} placeholder="A clear, concise, innovation-focused title" /><HelpText>Choose a title that clearly reflects your innovation idea</HelpText><FieldError msg={errors.project_title} /></div>}

          {/* Team Members */}
          {isEnabled('team_members') && <div>
            <Label>Team Members <span className="text-muted-foreground font-normal text-xs">(optional)</span></Label>
            <HelpText>Add co-innovators who are part of this project. Include their name and role.</HelpText>
            <div className="mt-3 space-y-2">
              {(form.team_members || []).map((member, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input className={cn(inputCls, 'flex-1')} placeholder="Full name" value={member.name} onChange={e => updateTeamMember(idx, 'name', e.target.value)} />
                  <input className={cn(inputCls, 'flex-1')} placeholder="Role (e.g. Designer, Developer)" value={member.role} onChange={e => updateTeamMember(idx, 'role', e.target.value)} />
                  <button type="button" onClick={() => removeTeamMember(idx)} className="p-2 text-muted-foreground hover:text-red-400 hover:bg-red-400/10 rounded-lg transition flex-shrink-0"><X className="w-4 h-4" /></button>
                </div>
              ))}
              <button type="button" onClick={addTeamMember} className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-primary border border-primary/30 rounded-lg hover:bg-primary/5 transition"><Plus className="w-4 h-4" /> Add Team Member</button>
            </div>
          </div>}
          {renderCustomFields(1)}
        </motion.div>
      );
      case 2: return (
        <motion.div key="s2" {...fade} className="space-y-5">
          {isEnabled('short_summary') && <div><Label required={isRequired('short_summary')}>Short Summary of the Innovation Project</Label><textarea className={textareaCls} rows={6} value={form.short_summary} onChange={e => set('short_summary', e.target.value)} placeholder="Provide a short summary..." /><HelpText>Cover the subject importance, problem statement, objectives, approach, expected results</HelpText><FieldError msg={errors.short_summary} /></div>}
          {isEnabled('background_justification') && <div><Label required={isRequired('background_justification')}>Background and Justification</Label><textarea className={textareaCls} rows={6} value={form.background_justification} onChange={e => set('background_justification', e.target.value)} placeholder="Describe the problem area, context, need for innovation..." /><HelpText>Explain the problem area, context, need for innovation, and its relevance</HelpText><FieldError msg={errors.background_justification} /></div>}
          {renderCustomFields(2)}
        </motion.div>
      );
      case 3: return (
        <motion.div key="s3" {...fade} className="space-y-5">
          {isEnabled('general_objective') && <div><Label required={isRequired('general_objective')}>General Objective</Label><input className={inputCls} value={form.general_objective} onChange={e => set('general_objective', e.target.value)} placeholder="One sentence summarizing the project's overall intention" /><HelpText>One sentence summarizing the project title and overall intention</HelpText><FieldError msg={errors.general_objective} /></div>}
          {isEnabled('specific_objectives') && <div><Label required={isRequired('specific_objectives')}>Specific Objectives</Label><textarea className={textareaCls} rows={6} value={form.specific_objectives} onChange={e => set('specific_objectives', e.target.value)} placeholder="• Objective 1&#10;• Objective 2&#10;• Objective 3" /><HelpText>List 3–6 bullet points expressing what you aim to accomplish</HelpText><FieldError msg={errors.specific_objectives} /></div>}
          {renderCustomFields(3)}
        </motion.div>
      );
      case 4: return (
        <motion.div key="s4" {...fade} className="space-y-5">
          {isEnabled('application_area') && <div>
            <Label required={isRequired('application_area')}>Application Area</Label>
            <HelpText>Select all areas that apply to your project (one or more). This helps assign suitable mentors.</HelpText>
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(getActiveFields().find(f => f.key === 'application_area')?.options ?? APPLICATION_AREAS).map(area => {
                const checked = selectedApplicationAreas.includes(area);
                return (
                  <label
                    key={area}
                    className={cn(
                      'flex items-start gap-2.5 px-3 py-2.5 rounded-lg border cursor-pointer transition-all text-sm font-medium min-h-[2.75rem]',
                      checked
                        ? 'bg-primary/10 border-primary text-primary'
                        : 'bg-card border-border text-foreground hover:border-primary/50 hover:bg-primary/5'
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleApplicationArea(area)}
                      className="accent-primary rounded mt-0.5 shrink-0"
                    />
                    <span className="leading-snug">{area}</span>
                  </label>
                );
              })}
            </div>
            {selectedApplicationAreas.length > 0 && (
              <div className="mt-3 p-3 rounded-lg bg-secondary/40 border border-border">
                <p className="text-xs font-medium text-muted-foreground mb-2">Selected ({selectedApplicationAreas.length})</p>
                <ApplicationAreasDisplay value={form.application_area} />
              </div>
            )}
            <FieldError msg={errors.application_area} />
          </div>}
          {isEnabled('methodology') && <div><Label required={isRequired('methodology')}>Methodology / Proposed Solution</Label><textarea className={textareaCls} rows={5} value={form.methodology} onChange={e => set('methodology', e.target.value)} placeholder="Describe your approach..." /><FieldError msg={errors.methodology} /></div>}
          {isEnabled('expected_output') && <div><Label required={isRequired('expected_output')}>Expected Output</Label><textarea className={textareaCls} rows={4} value={form.expected_output} onChange={e => set('expected_output', e.target.value)} placeholder="Describe the final product..." /><FieldError msg={errors.expected_output} /></div>}
          {renderCustomFields(4)}
        </motion.div>
      );
      case 5: return (
        <motion.div key="s5" {...fade} className="space-y-5">
          {isEnabled('timeline_workplan') && <div><Label required={isRequired('timeline_workplan')}>Timeline / Work Plan</Label><textarea className={textareaCls} rows={5} value={form.timeline_workplan} onChange={e => set('timeline_workplan', e.target.value)} placeholder="Outline major tasks and durations..." /><FieldError msg={errors.timeline_workplan} /></div>}

          {/* Gantt Chart Upload */}
          {isEnabled('gantt_chart') && <div>
            <Label required={isRequired('gantt_chart')}>Gantt Chart Upload</Label>
            <div
              className={cn('border-2 border-dashed rounded-lg transition', fileUploadState.gantt_chart.uploading ? 'border-primary/40 bg-primary/5 cursor-not-allowed' : form.gantt_chart ? 'border-primary/30 bg-primary/5' : 'border-border hover:border-primary/50 cursor-pointer')}
              onClick={() => !form.gantt_chart && !fileUploadState.gantt_chart.uploading && ganttRef.current?.click()}
            >
              {form.gantt_chart ? (
                <div className="p-4 space-y-3">
                  <div className="flex items-center gap-3">
                    <Paperclip className="w-4 h-4 text-primary flex-shrink-0" />
                    <span className="text-sm text-foreground truncate flex-1">{form.gantt_chart.name}</span>
                    <span className="text-xs text-muted-foreground">{(form.gantt_chart.size / 1024 / 1024).toFixed(1)} MB</span>
                    {!fileUploadState.gantt_chart.uploading && (
                      <button type="button" onClick={e => { e.stopPropagation(); handleFile('gantt_chart', null); }} className="text-muted-foreground hover:text-red-400 transition"><X className="w-4 h-4" /></button>
                    )}
                  </div>
                  {fileUploadState.gantt_chart.uploading && (
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-muted-foreground flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin" /> Uploading...</span>
                        <span className="text-primary font-bold">{fileUploadState.gantt_chart.progress ?? 0}%</span>
                      </div>
                      <div className="h-1.5 bg-background rounded-full overflow-hidden">
                        <div className="h-full bg-primary rounded-full transition-all duration-300" style={{ width: `${fileUploadState.gantt_chart.progress ?? 0}%` }} />
                      </div>
                    </div>
                  )}
                  {fileUploadState.gantt_chart.done && (
                    <p className="text-xs text-green-500 flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> Uploaded successfully</p>
                  )}
                </div>
              ) : (
                <div className="p-5 text-center">
                  <Upload className="w-6 h-6 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">Click to upload Gantt Chart</p>
                  <p className="text-xs text-muted-foreground/60 mt-1">PDF, DOCX, XLSX — Max 10 MB</p>
                </div>
              )}
            </div>
            <input ref={ganttRef} type="file" className="hidden" accept=".pdf,.docx,.xlsx,.doc,.xls" onChange={e => handleFile('gantt_chart', e.target.files?.[0] || null)} />
            <FieldError msg={errors.gantt_chart} />
          </div>}

          {isEnabled('budget_materials') && <div><Label required={isRequired('budget_materials')}>Budget & Materials</Label><textarea className={textareaCls} rows={5} value={form.budget_materials} onChange={e => set('budget_materials', e.target.value)} placeholder="Detailed breakdown..." /><FieldError msg={errors.budget_materials} /></div>}

          {/* Budget Table Upload */}
          {isEnabled('budget_table') && <div>
            <Label required={isRequired('budget_table')}>Budget Table Upload</Label>
            <div
              className={cn('border-2 border-dashed rounded-lg transition', fileUploadState.budget_table.uploading ? 'border-primary/40 bg-primary/5 cursor-not-allowed' : form.budget_table ? 'border-primary/30 bg-primary/5' : 'border-border hover:border-primary/50 cursor-pointer')}
              onClick={() => !form.budget_table && !fileUploadState.budget_table.uploading && budgetRef.current?.click()}
            >
              {form.budget_table ? (
                <div className="p-4 space-y-3">
                  <div className="flex items-center gap-3">
                    <Paperclip className="w-4 h-4 text-primary flex-shrink-0" />
                    <span className="text-sm text-foreground truncate flex-1">{form.budget_table.name}</span>
                    <span className="text-xs text-muted-foreground">{(form.budget_table.size / 1024 / 1024).toFixed(1)} MB</span>
                    {!fileUploadState.budget_table.uploading && (
                      <button type="button" onClick={e => { e.stopPropagation(); handleFile('budget_table', null); }} className="text-muted-foreground hover:text-red-400 transition"><X className="w-4 h-4" /></button>
                    )}
                  </div>
                  {fileUploadState.budget_table.uploading && (
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-muted-foreground flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin" /> Uploading...</span>
                        <span className="text-primary font-bold">{fileUploadState.budget_table.progress ?? 0}%</span>
                      </div>
                      <div className="h-1.5 bg-background rounded-full overflow-hidden">
                        <div className="h-full bg-primary rounded-full transition-all duration-300" style={{ width: `${fileUploadState.budget_table.progress ?? 0}%` }} />
                      </div>
                    </div>
                  )}
                  {fileUploadState.budget_table.done && (
                    <p className="text-xs text-green-500 flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> Uploaded successfully</p>
                  )}
                </div>
              ) : (
                <div className="p-5 text-center">
                  <Upload className="w-6 h-6 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">Click to upload Budget Table</p>
                  <p className="text-xs text-muted-foreground/60 mt-1">PDF, DOCX, XLSX — Max 10 MB</p>
                </div>
              )}
            </div>
            <input ref={budgetRef} type="file" className="hidden" accept=".pdf,.docx,.xlsx,.doc,.xls" onChange={e => handleFile('budget_table', e.target.files?.[0] || null)} />
            <FieldError msg={errors.budget_table} />
          </div>}
          {renderCustomFields(5)}
        </motion.div>
      );
      case 6: {
        const rf = (label: string, val: string | null | undefined) => (
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-0.5">{label}</p>
            <p className="text-sm text-foreground whitespace-pre-wrap">{val?.trim() || <span className="text-muted-foreground/50 italic">Not provided</span>}</p>
          </div>
        );
        const block = (title: string, Icon: React.ElementType, targetStep: number, children: React.ReactNode) => (
          <div className="border border-border rounded-xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2.5 bg-secondary/40 border-b border-border">
              <div className="flex items-center gap-2">
                <Icon className="w-4 h-4 text-primary" />
                <span className="text-sm font-semibold text-foreground">{title}</span>
              </div>
              <button type="button" onClick={() => setStep(targetStep)} className="flex items-center gap-1 text-xs text-primary hover:underline">
                <Pencil className="w-3 h-3" /> Edit
              </button>
            </div>
            <div className="p-4 space-y-4">{children}</div>
          </div>
        );
        return (
          <motion.div key="s6" {...fade} className="space-y-4">
            {block('Applicant Details', User, 1, <>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {rf('Applicant Type', applicantType === 'student' ? 'Student' : 'Staff')}
                {rf('Full Name', form.full_name)}
                {applicantType === 'student' && rf('School / College', form.school_college)}
                {applicantType === 'student' && rf('Department', form.department)}
                {applicantType === 'staff' && rf('School / College', form.school_college)}
                {applicantType === 'staff' && rf('Department', form.department)}
                {rf('Phone', form.phone_number)}
                {rf('Email', form.email_address)}
                {rf('Submission Date', form.submission_date)}
                {applicantType === 'student' && rf('Year of Study', form.year_of_study)}
              </div>
              {rf('Project Title', form.project_title)}
              {(form.team_members || []).length > 0 && (
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-2">Team Members</p>
                  <div className="flex flex-wrap gap-2">
                    {(form.team_members || []).map((m, i) => (
                      <div key={i} className="flex items-center gap-1.5 px-3 py-1.5 bg-primary/5 border border-primary/20 rounded-lg">
                        <Users className="w-3.5 h-3.5 text-primary flex-shrink-0" />
                        <span className="text-sm font-medium text-foreground">{m.name || '—'}</span>
                        {m.role && <span className="text-xs text-muted-foreground">· {m.role}</span>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>)}

            {block('Innovation Summary', Lightbulb, 2, <>
              {rf('Short Summary', form.short_summary)}
              {rf('Background & Justification', form.background_justification)}
            </>)}

            {block('Project Objectives', Target, 3, <>
              {rf('General Objective', form.general_objective)}
              {rf('Specific Objectives', form.specific_objectives)}
            </>)}

            {block('Application Area', MapPin, 4, <>
              {rf('Application Area', formatApplicationAreasDisplay(form.application_area))}
              {rf('Methodology / Proposed Solution', form.methodology)}
              {rf('Expected Output', form.expected_output)}
            </>)}

            {block('Timeline & Resources', Calendar, 5, <>
              {rf('Timeline / Work Plan', form.timeline_workplan)}
              {rf('Budget & Materials', form.budget_materials)}
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-2">Attachments</p>
                <div className="space-y-1.5">
                  {form.gantt_chart
                    ? <p className="text-sm text-foreground flex items-center gap-2"><Paperclip className="w-3.5 h-3.5 text-primary" /> {form.gantt_chart.name}</p>
                    : <p className="text-sm text-muted-foreground/50 italic">No Gantt Chart uploaded</p>}
                  {form.budget_table
                    ? <p className="text-sm text-foreground flex items-center gap-2"><Paperclip className="w-3.5 h-3.5 text-primary" /> {form.budget_table.name}</p>
                    : <p className="text-sm text-muted-foreground/50 italic">No Budget Table uploaded</p>}
                </div>
              </div>
            </>)}

            {isRevision && (
              <div className={cn('flex items-center gap-3 px-4 py-3 rounded-lg border text-sm', resubmissionCount >= 2 ? 'bg-red-50 border-red-200 text-red-700' : 'bg-amber-50 border-amber-200 text-amber-700')}>
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{resubmissionCount >= 2 ? 'Maximum resubmissions reached. Submitting will permanently reject this application.' : <>Resubmission <strong>{resubmissionCount}</strong> of <strong>2</strong> used. {resubmissionCount >= 1 && 'This is your final resubmission opportunity.'}</>}</span>
              </div>
            )}

            <div className={cn('border rounded-xl p-4 transition', errors.confirmation_checked ? 'border-red-400 bg-red-400/5' : 'border-border')}>
              <label className="flex items-start gap-3 cursor-pointer">
                <input type="checkbox" checked={form.confirmation_checked} onChange={e => set('confirmation_checked', e.target.checked)} className="mt-0.5 w-5 h-5 rounded border-border" />
                <span className="text-sm text-foreground leading-relaxed">I confirm that all information provided is accurate and that this innovation proposal is my original work. <span className="text-red-400">*</span></span>
              </label>
              <FieldError msg={errors.confirmation_checked} />
            </div>
            {errors._global && <div className="bg-red-400/10 border border-red-400/30 rounded-lg p-3 text-sm text-red-400 flex items-center gap-2"><AlertCircle className="w-4 h-4 flex-shrink-0" />{errors._global}</div>}
          </motion.div>
        );
      }
      default: return null;
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Minimal top bar — matches InnovatorWelcome */}
      <header className="w-full h-16 bg-card border-b border-border flex items-center justify-between px-6 shrink-0">
        <span className="font-bold text-lg text-primary">AASTU IIC</span>
        <div className="flex items-center gap-3">
          <span className="text-sm text-muted-foreground hidden sm:block">{user?.name}</span>
          <button
            onClick={() => navigate('/dashboard/innovator')}
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-foreground bg-secondary hover:bg-secondary/80 rounded-lg transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
            Dashboard
          </button>
          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
            title="Logout"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      <main className="flex-1 px-6 sm:px-10 lg:px-16 py-8 sm:py-10">
        <div className="max-w-3xl lg:max-w-4xl mx-auto space-y-8">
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

          {/* Applicant type selector — shown before the form when type not yet chosen */}
          {!applicantType && !isRevision && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="min-h-[calc(100vh-8rem)] flex flex-col justify-center py-8 sm:py-12"
            >
              <div className="rounded-3xl bg-muted/25 px-6 py-10 sm:px-12 sm:py-14 space-y-10">
                <div className="text-center space-y-4 max-w-2xl mx-auto">
                  <p className="text-primary text-xs font-semibold uppercase tracking-[0.2em]">Step 0</p>
                  <h2 className="text-2xl sm:text-3xl font-bold text-foreground">Who are you applying as?</h2>
                  <p className="text-muted-foreground text-sm sm:text-base leading-relaxed">
                    Choose the profile that matches you. The application form will show the right fields for students or
                    university staff, and mentors will review your submission using this context.
                  </p>
                </div>
                <div className="grid sm:grid-cols-2 gap-6 sm:gap-8 max-w-2xl mx-auto w-full">
                  {([
                    {
                      type: 'student' as const,
                      Icon: GraduationCap,
                      label: 'Student',
                      desc: 'You are enrolled in an undergraduate or postgraduate programme at AASTU and submitting your own innovation idea.',
                    },
                    {
                      type: 'staff' as const,
                      Icon: Briefcase,
                      label: 'School Staff',
                      desc: 'You are faculty, a researcher, or university staff leading or supervising an innovation project.',
                    },
                  ] as const).map(({ type, Icon, label, desc }) => (
                    <button
                      key={type}
                      onClick={() => {
                        setApplicantType(type);
                        set('applicant_type', type);
                        if (type === 'staff') set('year_of_study', '');
                      }}
                      className="flex flex-col items-start gap-4 p-6 sm:p-8 rounded-2xl bg-card/80 ring-1 ring-border/70 hover:ring-primary/50 hover:bg-primary/5 transition-all group text-left"
                    >
                      <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                        <Icon className="w-7 h-7 text-primary" />
                      </div>
                      <div>
                        <p className="font-bold text-foreground text-lg">{label}</p>
                        <p className="text-sm text-muted-foreground mt-2 leading-relaxed">{desc}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {/* Stepper + form — shown only after type is chosen (or for revisions) */}
          {(applicantType || isRevision) && <>
            <div className="bg-card border border-border rounded-xl p-4 overflow-x-auto">
              <div className="flex items-center gap-1 min-w-[600px]">
                {SECTIONS.map((s, i) => {
                  const done = step > s.id; const active = step === s.id;
                  return (
                    <div key={s.id} className="flex items-center flex-1">
                      <button onClick={() => { if (done || isRevision) setStep(s.id); }} className={cn('flex items-center gap-2 px-3 py-2 rounded-lg transition-all w-full', active ? 'bg-primary/15 text-primary' : done ? 'text-green-400 hover:bg-green-400/10 cursor-pointer' : isRevision ? 'text-primary/70 hover:bg-primary/10 cursor-pointer' : 'text-muted-foreground')}>
                        <div className={cn('w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-bold border', active ? 'border-primary bg-primary text-primary-foreground' : done ? 'border-green-400 bg-green-400/20 text-green-400' : isRevision ? 'border-primary/40 bg-primary/10 text-primary/70' : 'border-border')}>{done ? <CheckCircle2 className="w-4 h-4" /> : s.id}</div>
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
            <div className="bg-card/80 rounded-2xl p-6 sm:p-8 lg:p-10 ring-1 ring-border/60">
              <div className="flex items-center gap-3 mb-8 pb-5 border-b border-border/60">
                {(() => { const SectionIcon = SECTIONS[step - 1].icon; return <SectionIcon className="w-5 h-5 text-primary" />; })()}
                <div><h2 className="text-lg font-semibold text-foreground">Section {step}: {SECTIONS[step - 1].title}</h2><p className="text-xs text-muted-foreground">{SECTIONS[step - 1].desc}</p></div>
              </div>
              <div
                onBlur={(e) => {
                  const next = e.relatedTarget as Node | null;
                  if (next && e.currentTarget.contains(next)) return;
                  handleFieldBlur();
                }}
              >
                <AnimatePresence mode="wait">{renderSection()}</AnimatePresence>
              </div>
            </div>

            {/* Navigation */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <button onClick={prev} disabled={step === 1} className={cn('flex items-center gap-2 px-5 py-2.5 rounded-lg font-medium text-sm transition', step === 1 ? 'opacity-30 cursor-not-allowed text-muted-foreground' : 'bg-card border border-border text-foreground hover:bg-secondary')}><ChevronLeft className="w-4 h-4" /> Previous</button>
              <div className="flex flex-wrap items-center gap-3 sm:justify-end">
                <div className="flex items-center gap-2 min-w-[140px] text-xs text-muted-foreground mr-auto sm:mr-0">
                  {autoSaving && (
                    <span className="flex items-center gap-1.5">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                      Auto-saving…
                    </span>
                  )}
                  {!autoSaving && lastSaved && (
                    <span className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-green-500" />
                      Saved {new Date(lastSaved).toLocaleTimeString()}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  disabled={saving || autoSaving}
                  className="flex items-center gap-2 px-5 py-2.5 bg-card border border-border text-foreground rounded-lg font-medium text-sm hover:bg-secondary transition disabled:opacity-50"
                >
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
          </>}
        </div>
      </main>
    </div>
  );
}
