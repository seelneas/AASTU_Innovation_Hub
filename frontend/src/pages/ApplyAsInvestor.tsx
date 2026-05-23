import { useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import LandingNavbar from '@/components/LandingNavbar';
import Footer from '@/sections/Footer';
import {
  Building2, User, FileText, CheckCircle2,
  ChevronLeft, ChevronRight, Upload, X, Loader2, AlertCircle
} from 'lucide-react';
import { submitInvestorApplication } from '@/services/investorService';
import { cn } from '@/lib/utils';

const STEPS = [
  { id: 1, title: 'Company Info',    icon: Building2,    desc: 'Basic company details' },
  { id: 2, title: 'Representative',  icon: User,         desc: 'Contact person details' },
  { id: 3, title: 'Documents',       icon: FileText,     desc: 'Upload required documents' },
  { id: 4, title: 'Declaration',     icon: CheckCircle2, desc: 'Review & submit' },
];

const COMPANY_TYPES = ['LLC', 'PLC', 'NGO', 'Government', 'International', 'Other'];
const FOCUS_AREAS = ['Technology', 'Agriculture', 'Healthcare', 'Energy', 'Education', 'Manufacturing', 'Other'];

interface FormData {
  company_name: string;
  company_type: string;
  investment_focus: string[];
  description: string;
  country: string;
  city: string;
  address: string;
  website_url: string;
  rep_full_name: string;
  rep_title: string;
  rep_email: string;
  rep_phone: string;
}

const inputCls = 'w-full px-3 py-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 transition';
const labelCls = 'block text-sm font-medium text-foreground mb-1';

export function ApplyAsInvestor() {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState<FormData>({
    company_name: '', company_type: '', investment_focus: [],
    description: '', country: '', city: '', address: '', website_url: '',
    rep_full_name: '', rep_title: '', rep_email: '', rep_phone: '',
  });
  const [files, setFiles] = useState<Record<string, File | null>>({
    business_registration: null,
    tin_certificate: null,
    letter_of_intent: null,
    company_profile: null,
    representative_id: null,
  });
  const [declarations, setDeclarations] = useState({ accuracy: false, terms: false });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const fileRefs = {
    business_registration: useRef<HTMLInputElement>(null),
    tin_certificate:       useRef<HTMLInputElement>(null),
    letter_of_intent:      useRef<HTMLInputElement>(null),
    company_profile:       useRef<HTMLInputElement>(null),
    representative_id:     useRef<HTMLInputElement>(null),
  };

  const set = (field: keyof FormData, value: string) =>
    setForm(prev => ({ ...prev, [field]: value }));

  const toggleFocus = (area: string) =>
    setForm(prev => ({
      ...prev,
      investment_focus: prev.investment_focus.includes(area)
        ? prev.investment_focus.filter(a => a !== area)
        : [...prev.investment_focus, area],
    }));

  const setFile = (field: string, file: File | null) =>
    setFiles(prev => ({ ...prev, [field]: file }));

  const validateStep = () => {
    const errs: Record<string, string> = {};
    if (step === 1) {
      if (!form.company_name.trim()) errs.company_name = 'Company name is required.';
      if (!form.company_type) errs.company_type = 'Company type is required.';
    }
    if (step === 2) {
      if (!form.rep_full_name.trim()) errs.rep_full_name = 'Full name is required.';
      if (!form.rep_email.trim()) errs.rep_email = 'Email is required.';
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.rep_email)) errs.rep_email = 'Enter a valid email address.';
    }
    if (step === 3) {
      if (!files.business_registration) errs.business_registration = 'Business registration is required.';
      if (!files.tin_certificate) errs.tin_certificate = 'TIN certificate is required.';
      if (!files.letter_of_intent) errs.letter_of_intent = 'Letter of intent is required.';
    }
    if (step === 4) {
      if (!declarations.accuracy) errs.accuracy = 'You must confirm the information is accurate.';
      if (!declarations.terms) errs.terms = 'You must agree to the terms.';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const next = () => { if (validateStep()) setStep(s => s + 1); };
  const back = () => { setErrors({}); setStep(s => s - 1); };

  const handleSubmit = async () => {
    if (!validateStep()) return;
    setSubmitting(true);
    setSubmitError('');
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => {
        if (Array.isArray(v)) fd.append(k, JSON.stringify(v));
        else fd.append(k, v);
      });
      Object.entries(files).forEach(([k, f]) => { if (f) fd.append(k, f); });
      await submitInvestorApplication(fd);
      setSubmitted(true);
    } catch (err: any) {
      setSubmitError(err?.response?.data?.error?.message || 'Submission failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const FileUploadField = ({
    field, label, required, accept,
  }: { field: string; label: string; required?: boolean; accept?: string }) => (
    <div>
      <label className={labelCls}>{label}{required && <span className="text-red-500 ml-0.5">*</span>}</label>
      <div
        onClick={() => fileRefs[field as keyof typeof fileRefs]?.current?.click()}
        className={cn(
          'flex items-center gap-2 px-3 py-2.5 border border-dashed rounded-xl cursor-pointer hover:bg-secondary/40 transition text-sm',
          errors[field] ? 'border-red-400' : 'border-border',
          files[field] ? 'bg-primary/10 border-primary/40' : 'bg-background'
        )}
      >
        {files[field] ? (
          <>
            <CheckCircle2 className="w-4 h-4 text-primary flex-shrink-0" />
            <span className="flex-1 truncate text-xs text-primary">{files[field]!.name}</span>
            <button type="button" onClick={e => { e.stopPropagation(); setFile(field, null); }}
              className="text-muted-foreground hover:text-foreground">
              <X className="w-3.5 h-3.5" />
            </button>
          </>
        ) : (
          <>
            <Upload className="w-4 h-4 text-muted-foreground flex-shrink-0" />
            <span className="text-muted-foreground text-xs">Click to upload {label.toLowerCase()}</span>
          </>
        )}
      </div>
      <input ref={fileRefs[field as keyof typeof fileRefs]} type="file" className="hidden"
        accept={accept || '.pdf,.docx,.doc,.jpg,.jpeg,.png,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword,image/jpeg,image/png'}
        onChange={e => setFile(field, e.target.files?.[0] || null)} />
      {errors[field] && <p className="text-xs text-red-500 mt-1">{errors[field]}</p>}
    </div>
  );

  if (submitted) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <LandingNavbar />
        <div className="pt-[72px] flex items-center justify-center p-4 min-h-[calc(100vh-72px)]">
        <div className="max-w-md w-full text-center space-y-6 bg-card border border-border rounded-2xl p-8">
          <div className="w-16 h-16 rounded-full bg-primary/15 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8 text-primary" />
          </div>
          <div>
            <h2 className="text-xl font-bold">Application Submitted</h2>
            <p className="text-sm text-muted-foreground mt-2">
              Your investor application has been received. Our team will review your documents
              and notify you at <strong>{form.rep_email}</strong> once a decision is made.
            </p>
          </div>
          <Link to="/login" className="inline-block px-6 py-2.5 bg-primary text-primary-foreground rounded-xl text-sm font-medium hover:opacity-90 transition">
            Back to Login
          </Link>
        </div>
        </div>
        <Footer hideCta />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <LandingNavbar />

      <section className="pt-[72px] bg-muted/30 border-b border-border">
        <div className="max-w-2xl mx-auto px-4 py-10 text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-primary mb-2">Investor application</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Apply to invest</h1>
          <p className="text-sm text-muted-foreground mt-2 max-w-md mx-auto">
            Become a verified investment partner with AASTU Innovation Hub.
          </p>
          <p className="text-xs text-muted-foreground mt-3">
            <Link to="/investors" className="text-primary hover:underline">← Back to For Investors</Link>
            {' · '}
            <Link to="/login" className="hover:underline">Already have an account? Log in</Link>
          </p>
        </div>
      </section>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 bg-background">
        <div className="flex flex-col lg:flex-row gap-8 lg:gap-10 items-start">
          {/* Vertical progress — left */}
          <nav
            className="w-full lg:w-52 shrink-0 lg:sticky lg:top-[88px]"
            aria-label="Application progress"
          >
            <ol className="flex flex-row lg:flex-col gap-0 lg:gap-0 overflow-x-auto lg:overflow-visible pb-2 lg:pb-0">
              {STEPS.map((s, i) => {
                const Icon = s.icon;
                const done = step > s.id;
                const active = step === s.id;
                return (
                  <li key={s.id} className="flex lg:flex-row items-stretch min-w-[140px] lg:min-w-0 flex-1 lg:flex-none">
                    <div className="flex lg:flex-col items-center lg:items-start gap-3 lg:gap-0 w-full px-2 lg:px-0">
                      <div className="flex lg:flex-row items-center gap-3 w-full">
                        <div
                          className={cn(
                            'w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 border-2 transition',
                            done
                              ? 'bg-primary border-primary text-primary-foreground'
                              : active
                                ? 'bg-primary border-primary text-primary-foreground shadow-md'
                                : 'bg-card border-border text-muted-foreground'
                          )}
                        >
                          {done ? <CheckCircle2 className="w-5 h-5" /> : <Icon className="w-4 h-4" />}
                        </div>
                        <div className="min-w-0 flex-1 text-left">
                          <p
                            className={cn(
                              'text-sm font-semibold leading-tight',
                              active ? 'text-foreground' : done ? 'text-primary' : 'text-muted-foreground'
                            )}
                          >
                            {s.title}
                          </p>
                          <p className="text-xs text-muted-foreground mt-0.5 leading-snug hidden sm:block lg:block">
                            {s.desc}
                          </p>
                        </div>
                      </div>
                      {i < STEPS.length - 1 && (
                        <div
                          className={cn(
                            'hidden lg:block w-0.5 h-8 ml-[1.15rem] my-1 rounded-full',
                            done ? 'bg-primary' : 'bg-border'
                          )}
                          aria-hidden
                        />
                      )}
                    </div>
                    {i < STEPS.length - 1 && (
                      <div
                        className={cn(
                          'lg:hidden w-8 h-0.5 self-center mx-1 rounded-full shrink-0',
                          done ? 'bg-primary' : 'bg-border'
                        )}
                        aria-hidden
                      />
                    )}
                  </li>
                );
              })}
            </ol>
          </nav>

          {/* Form — right */}
          <div className="flex-1 min-w-0 w-full space-y-5">
        <div className="bg-card border border-border rounded-2xl p-6 space-y-5">
          <div>
            <h2 className="font-semibold text-base">{STEPS[step - 1].title}</h2>
            <p className="text-xs text-muted-foreground">{STEPS[step - 1].desc}</p>
          </div>

          {/* Step 1: Company Info */}
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <label className={labelCls}>Company Name <span className="text-red-500">*</span></label>
                <input value={form.company_name} onChange={e => set('company_name', e.target.value)}
                  placeholder="e.g. GreenVest PLC" className={cn(inputCls, errors.company_name && 'border-red-400')} />
                {errors.company_name && <p className="text-xs text-red-500 mt-1">{errors.company_name}</p>}
              </div>
              <div>
                <label className={labelCls}>Company Type <span className="text-red-500">*</span></label>
                <select value={form.company_type} onChange={e => set('company_type', e.target.value)}
                  className={cn(inputCls, errors.company_type && 'border-red-400')}>
                  <option value="">Select company type…</option>
                  {COMPANY_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
                {errors.company_type && <p className="text-xs text-red-500 mt-1">{errors.company_type}</p>}
              </div>
              <div>
                <label className={labelCls}>Investment Focus Areas</label>
                <div className="flex flex-wrap gap-2 mt-1">
                  {FOCUS_AREAS.map(area => (
                    <button key={area} type="button" onClick={() => toggleFocus(area)}
                      className={cn(
                        'px-3 py-1.5 rounded-full text-xs font-medium border transition',
                        form.investment_focus.includes(area)
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'bg-background border-border hover:border-primary/50'
                      )}>
                      {area}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className={labelCls}>Company Description</label>
                <textarea value={form.description} onChange={e => set('description', e.target.value)}
                  rows={3} placeholder="Brief overview of your company and investment goals…"
                  className={cn(inputCls, 'resize-none')} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Country</label>
                  <input value={form.country} onChange={e => set('country', e.target.value)}
                    placeholder="Ethiopia" className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>City</label>
                  <input value={form.city} onChange={e => set('city', e.target.value)}
                    placeholder="Addis Ababa" className={inputCls} />
                </div>
              </div>
              <div>
                <label className={labelCls}>Address</label>
                <input value={form.address} onChange={e => set('address', e.target.value)}
                  placeholder="Street, area…" className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Website URL</label>
                <input value={form.website_url} onChange={e => set('website_url', e.target.value)}
                  placeholder="https://yourcompany.com" className={inputCls} />
              </div>
            </div>
          )}

          {/* Step 2: Representative */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="p-3 bg-primary/10 border border-primary/25 rounded-xl text-xs text-foreground">
                The representative's email address will be used as the login credential upon approval.
              </div>
              <div>
                <label className={labelCls}>Full Name <span className="text-red-500">*</span></label>
                <input value={form.rep_full_name} onChange={e => set('rep_full_name', e.target.value)}
                  placeholder="e.g. Meseret Alemu" className={cn(inputCls, errors.rep_full_name && 'border-red-400')} />
                {errors.rep_full_name && <p className="text-xs text-red-500 mt-1">{errors.rep_full_name}</p>}
              </div>
              <div>
                <label className={labelCls}>Title / Position</label>
                <input value={form.rep_title} onChange={e => set('rep_title', e.target.value)}
                  placeholder="e.g. Chief Investment Officer" className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Email Address <span className="text-red-500">*</span></label>
                <input type="email" value={form.rep_email} onChange={e => set('rep_email', e.target.value)}
                  placeholder="representative@company.com" className={cn(inputCls, errors.rep_email && 'border-red-400')} />
                {errors.rep_email && <p className="text-xs text-red-500 mt-1">{errors.rep_email}</p>}
              </div>
              <div>
                <label className={labelCls}>Phone Number</label>
                <input value={form.rep_phone} onChange={e => set('rep_phone', e.target.value)}
                  placeholder="+251 9xx xxx xxx" className={inputCls} />
              </div>
            </div>
          )}

          {/* Step 3: Documents */}
          {step === 3 && (
            <div className="space-y-4">
              <div className="p-3 bg-muted border border-border rounded-xl text-xs text-muted-foreground">
                Required documents are marked with <span className="text-red-500">*</span>. Accepted formats: PDF, DOCX, PNG, JPG (max 10 MB each).
              </div>
              <FileUploadField field="business_registration" label="Business Registration Certificate" required accept=".pdf,.docx,.doc,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword" />
              <FileUploadField field="tin_certificate" label="TIN Certificate" required accept=".pdf,.docx,.doc,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword" />
              <FileUploadField field="letter_of_intent" label="Letter of Intent to Invest" required accept=".pdf,.docx,.doc,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword" />
              <FileUploadField field="company_profile" label="Company Profile / Brochure" accept=".pdf,.docx,.doc,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword" />
              <FileUploadField field="representative_id" label="Representative's National ID / Passport" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" />
            </div>
          )}

          {/* Step 4: Declaration */}
          {step === 4 && (
            <div className="space-y-5">
              <div className="bg-secondary/40 rounded-xl p-4 space-y-2 text-sm">
                <h3 className="font-semibold text-xs uppercase tracking-wide text-muted-foreground">Summary</h3>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                  <div className="text-muted-foreground">Company</div><div className="font-medium">{form.company_name}</div>
                  <div className="text-muted-foreground">Type</div><div className="font-medium">{form.company_type}</div>
                  <div className="text-muted-foreground">Location</div><div className="font-medium">{[form.city, form.country].filter(Boolean).join(', ') || '—'}</div>
                  <div className="text-muted-foreground">Representative</div><div className="font-medium">{form.rep_full_name}</div>
                  <div className="text-muted-foreground">Login Email</div><div className="font-medium">{form.rep_email}</div>
                  <div className="text-muted-foreground">Focus Areas</div><div className="font-medium">{form.investment_focus.join(', ') || '—'}</div>
                </div>
                <div className="pt-1">
                  <p className="text-xs text-muted-foreground">Documents uploaded:</p>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {Object.entries(files).filter(([, f]) => f).map(([k]) => (
                      <span key={k} className="px-2 py-0.5 bg-primary/15 text-primary rounded-full text-[10px] font-medium capitalize">
                        {k.replace(/_/g, ' ')}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <label className={cn('flex items-start gap-3 cursor-pointer', errors.accuracy && 'text-red-500')}>
                  <input type="checkbox" checked={declarations.accuracy}
                    onChange={e => setDeclarations(p => ({ ...p, accuracy: e.target.checked }))}
                    className="mt-0.5 rounded" />
                  <span className="text-sm">I confirm that all information provided in this application is true, accurate, and complete to the best of my knowledge.</span>
                </label>
                {errors.accuracy && <p className="text-xs text-red-500">{errors.accuracy}</p>}

                <label className={cn('flex items-start gap-3 cursor-pointer', errors.terms && 'text-red-500')}>
                  <input type="checkbox" checked={declarations.terms}
                    onChange={e => setDeclarations(p => ({ ...p, terms: e.target.checked }))}
                    className="mt-0.5 rounded" />
                  <span className="text-sm">
                    I agree to AASTU Innovation Hub&apos;s{' '}
                    <Link to="/legal/terms-of-service" className="text-primary underline hover:opacity-90">
                      Terms of Service
                    </Link>{' '}
                    and{' '}
                    <Link to="/legal/profit-share-agreement" className="text-primary underline hover:opacity-90">
                      Profit Share Agreement
                    </Link>
                    , and understand that my application is subject to verification.
                  </span>
                </label>
                {errors.terms && <p className="text-xs text-red-500">{errors.terms}</p>}
              </div>

              {submitError && (
                <div className="flex items-center gap-2 p-3 bg-destructive/10 border border-destructive/30 rounded-xl text-xs text-destructive">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  {submitError}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between pt-1">
          <button onClick={back} disabled={step === 1}
            className="flex items-center gap-1 px-4 py-2.5 text-sm border border-border rounded-xl hover:bg-secondary transition disabled:opacity-40">
            <ChevronLeft className="w-4 h-4" /> Back
          </button>
          {step < 4 ? (
            <button onClick={next}
              className="flex items-center gap-1 px-5 py-2.5 text-sm bg-primary text-primary-foreground rounded-xl hover:opacity-90 transition">
              Next <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button onClick={handleSubmit} disabled={submitting}
              className="flex items-center gap-2 px-5 py-2.5 text-sm bg-primary text-primary-foreground rounded-xl hover:opacity-90 transition disabled:opacity-60">
              {submitting ? <><Loader2 className="w-4 h-4 animate-spin" /> Submitting…</> : 'Submit Application'}
            </button>
          )}
        </div>
          </div>
        </div>
      </div>
      <Footer hideCta />
    </div>
  );
}
