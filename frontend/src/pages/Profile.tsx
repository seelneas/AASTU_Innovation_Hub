import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  User, Mail, Phone, Building2, GraduationCap, ShieldCheck, CheckCircle2, AlertCircle,
  Loader2, Save, Plus, X, LinkedinIcon, Briefcase,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { userService } from '@/services/userService';
import { applicationService } from '@/services/applicationService';
import { getMyAdvisorProfile, updateMyAdvisorProfile } from '@/services/advisorService';
import type { AdvisorProfile as AdvisorProfileType } from '@/types';
import {
  AASTU_COLLEGES,
  getDepartmentsForCollege,
  inferCollegeFromDepartment,
  isAastuCollege,
} from '@/lib/aastuAcademics';
import { cn } from '@/lib/utils';

const ROLE_LABELS: Record<string, string> = {
  innovator: 'Student / Innovator',
  mentor: 'Mentor',
  coordinator: 'Coordinator',
  advisor: 'Advisor',
  uil: 'UIL Officer',
  vp: 'Vice President',
  president: 'President',
  investor: 'Investor',
};

const inputCls =
  'w-full px-4 py-2.5 border border-border rounded-lg text-sm transition-colors bg-card focus:outline-none focus:ring-2 focus:ring-primary';

export function Profile() {
  const { user, refreshUser } = useAuth();
  const isInnovator = user?.role === 'innovator';
  const isAdvisor = user?.role === 'advisor';
  const [applicantType, setApplicantType] = useState<'student' | 'staff' | null>(null);
  const isStudentInnovator = applicantType !== 'staff';
  const [editMode, setEditMode] = useState(false);
  const [form, setForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    college: user?.college || '',
    department: user?.department || '',
  });
  const [saving, setSaving] = useState(false);
  const [loadingApp, setLoadingApp] = useState(isInnovator);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Advisor-specific state
  const [advisorProfile, setAdvisorProfile] = useState<Partial<AdvisorProfileType>>({
    bio: '',
    expertise_areas: [],
    linkedin_url: '',
    institution: '',
    years_experience: 0,
    is_available: true,
  });
  const [loadingAdvisor, setLoadingAdvisor] = useState(isAdvisor);
  const [savingAdvisor, setSavingAdvisor] = useState(false);
  const [savedAdvisor, setSavedAdvisor] = useState(false);
  const [advisorError, setAdvisorError] = useState('');
  const [newTag, setNewTag] = useState('');

  useEffect(() => {
    if (!isInnovator) {
      setLoadingApp(false);
      return;
    }
    let mounted = true;
    (async () => {
      try {
        const [draft, revision, myApps] = await Promise.all([
          applicationService.getDraft(),
          applicationService.getPendingRevision(),
          applicationService.getMyApplications().catch(() => []),
        ]);
        let source = revision || draft;
        if (!source && myApps.length > 0) {
          try {
            source = await applicationService.getApplication(myApps[0].id);
          } catch {
            /* use user record only */
          }
        }
        const appType =
          source?.applicant_type === 'staff' || source?.applicant_type === 'student'
            ? source.applicant_type
            : null;
        const college =
          source?.school_college ||
          (source?.department ? inferCollegeFromDepartment(source.department) : '') ||
          user?.college ||
          '';
        if (mounted) {
          setApplicantType(appType);
          setForm({
            name: user?.name || '',
            phone: source?.phone_number || user?.phone || '',
            college,
            department: source?.department || user?.department || '',
          });
        }
      } catch {
        if (mounted) {
          setForm({
            name: user?.name || '',
            phone: user?.phone || '',
            college: user?.college || '',
            department: user?.department || '',
          });
        }
      } finally {
        if (mounted) setLoadingApp(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [isInnovator, user?.id]);

  useEffect(() => {
    if (!isAdvisor) return;
    getMyAdvisorProfile()
      .then(p => setAdvisorProfile(p))
      .catch(() => {})
      .finally(() => setLoadingAdvisor(false));
  }, [isAdvisor]);

  const handleEdit = () => {
    setFeedback(null);
    setEditMode(true);
  };

  const resetFormFromSource = async () => {
    if (!isInnovator) {
      setForm({
        name: user?.name || '',
        phone: user?.phone || '',
        college: '',
        department: '',
      });
      return;
    }
    try {
      const [draft, revision] = await Promise.all([
        applicationService.getDraft(),
        applicationService.getPendingRevision(),
      ]);
      let source = revision || draft;
      if (!source) {
        const apps = await applicationService.getMyApplications().catch(() => []);
        if (apps.length > 0) {
          source = await applicationService.getApplication(apps[0].id).catch(() => null);
        }
      }
      const college =
        source?.school_college ||
        (source?.department ? inferCollegeFromDepartment(source.department) : '') ||
        user?.college ||
        '';
      if (source?.applicant_type === 'staff' || source?.applicant_type === 'student') {
        setApplicantType(source.applicant_type);
      }
      setForm({
        name: user?.name || '',
        phone: source?.phone_number || user?.phone || '',
        college,
        department: source?.department || user?.department || '',
      });
    } catch {
      setForm({
        name: user?.name || '',
        phone: user?.phone || '',
        college: user?.college || '',
        department: user?.department || '',
      });
    }
  };

  const handleCancel = () => {
    void resetFormFromSource();
    setFeedback(null);
    setEditMode(false);
  };

  const handleCollegeChange = (college: string) => {
    const depts = getDepartmentsForCollege(college);
    setForm((f) => ({
      ...f,
      college,
      department: depts.includes(f.department) ? f.department : '',
    }));
  };

  const handleSave = async () => {
    if (!form.name.trim()) {
      setFeedback({ type: 'error', message: 'Full name cannot be empty.' });
      return;
    }
    if (isInnovator && isStudentInnovator && (!form.college || !form.department)) {
      setFeedback({ type: 'error', message: 'College and department are required.' });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      await userService.updateMe({
        full_name: form.name.trim(),
        phone: form.phone.trim() || undefined,
        ...(isInnovator
          ? { college: form.college, department: form.department }
          : {}),
      });
      await refreshUser();
      setFeedback({ type: 'success', message: 'Profile updated successfully.' });
      setEditMode(false);
    } catch {
      setFeedback({ type: 'error', message: 'Failed to save changes. Please try again.' });
    } finally {
      setSaving(false);
    }
  };

  const addTag = () => {
    const tag = newTag.trim();
    if (!tag) return;
    setAdvisorProfile(prev => ({ ...prev, expertise_areas: [...(prev.expertise_areas || []), tag] }));
    setNewTag('');
  };

  const removeTag = (idx: number) => {
    setAdvisorProfile(prev => ({ ...prev, expertise_areas: prev.expertise_areas?.filter((_, i) => i !== idx) }));
  };

  const handleSaveAdvisor = async () => {
    setSavingAdvisor(true);
    setSavedAdvisor(false);
    setAdvisorError('');
    try {
      const updated = await updateMyAdvisorProfile(advisorProfile);
      setAdvisorProfile(updated);
      setSavedAdvisor(true);
      setTimeout(() => setSavedAdvisor(false), 2500);
    } catch (e: unknown) {
      setAdvisorError((e as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message || 'Failed to save advisor profile.');
    } finally {
      setSavingAdvisor(false);
    }
  };

  const initials = user?.name
    ? user.name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()
    : '?';

  const deptOptions = getDepartmentsForCollege(form.college);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <h2 className="text-2xl font-bold text-foreground">Profile</h2>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-card rounded-xl border border-border p-6"
      >
        <div className="flex flex-col sm:flex-row items-center gap-5">
          <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center shrink-0 overflow-hidden">
            {user?.avatar ? (
              <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
            ) : (
              <span className="text-2xl font-bold text-primary">{initials}</span>
            )}
          </div>
          <div className="text-center sm:text-left flex-1 min-w-0">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 flex-wrap">
              <h3 className="text-xl font-bold text-foreground truncate">{user?.name}</h3>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-primary/10 text-primary text-xs font-semibold rounded-full self-center">
                <ShieldCheck className="w-3.5 h-3.5" />
                {ROLE_LABELS[user?.role ?? ''] ?? user?.role}
              </span>
            </div>
            <p className="text-sm text-muted-foreground mt-1">{user?.email}</p>
            <div className="flex items-center justify-center sm:justify-start gap-1.5 mt-2">
              {user?.isVerified ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-green-500" />
                  <span className="text-xs text-green-600 dark:text-green-400 font-medium">Email verified</span>
                </>
              ) : (
                <>
                  <AlertCircle className="w-4 h-4 text-amber-500" />
                  <span className="text-xs text-amber-600 dark:text-amber-400 font-medium">Email not verified</span>
                </>
              )}
            </div>
          </div>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="bg-card rounded-xl border border-border p-6"
      >
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-semibold text-foreground">Personal Information</h3>
          {!editMode && !loadingApp && (
            <button onClick={handleEdit} className="text-sm text-primary hover:underline font-medium">
              Edit
            </button>
          )}
        </div>

        {isInnovator && (
          <p className="text-sm text-muted-foreground mb-4 leading-relaxed">
            {isStudentInnovator
              ? 'Phone, college, and department are taken from your innovation application when available. Editing here also updates your saved application draft or revision.'
              : 'Phone number is synced with your application. College and department are optional for staff innovators and update your draft when present.'}
          </p>
        )}

        {feedback && (
          <div
            className={cn(
              'flex items-center gap-2 px-4 py-3 rounded-lg text-sm mb-4',
              feedback.type === 'success'
                ? 'bg-green-500/10 text-green-700 dark:text-green-400 border border-green-500/20'
                : 'bg-red-500/10 text-red-700 dark:text-red-400 border border-red-500/20'
            )}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            {feedback.message}
          </div>
        )}

        {loadingApp ? (
          <p className="text-sm text-muted-foreground py-8 text-center">Loading profile details…</p>
        ) : (
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1.5">
                Full Name
              </label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  disabled={!editMode}
                  className={cn(
                    'w-full pl-9 pr-4 py-2.5 border border-border rounded-lg text-sm transition-colors',
                    editMode
                      ? 'bg-card focus:outline-none focus:ring-2 focus:ring-primary'
                      : 'bg-secondary/50 text-foreground cursor-default'
                  )}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1.5">
                Email
              </label>
              <div className="flex items-center gap-2.5 px-4 py-2.5 bg-secondary/50 border border-border rounded-lg text-sm text-foreground">
                <Mail className="w-4 h-4 text-muted-foreground shrink-0" />
                <span>{user?.email}</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1.5">
                Phone
              </label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                  disabled={!editMode}
                  placeholder={editMode ? '+251 9XX XXX XXX' : undefined}
                  className={cn(
                    'w-full pl-9 pr-4 py-2.5 border border-border rounded-lg text-sm transition-colors',
                    editMode
                      ? 'bg-card focus:outline-none focus:ring-2 focus:ring-primary'
                      : 'bg-secondary/50 text-foreground cursor-default'
                  )}
                />
              </div>
            </div>

            {isInnovator && isStudentInnovator && (
              <>
                <div>
                  <label className="block text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1.5">
                    College
                  </label>
                  <div className="relative">
                    <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                    <select
                      value={isAastuCollege(form.college) ? form.college : ''}
                      disabled={!editMode}
                      onChange={(e) => handleCollegeChange(e.target.value)}
                      className={cn(
                        'w-full pl-9 pr-4 py-2.5 border border-border rounded-lg text-sm appearance-none',
                        editMode ? inputCls : 'bg-secondary/50 cursor-default'
                      )}
                    >
                      <option value="">Select college…</option>
                      {AASTU_COLLEGES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1.5">
                    Department
                  </label>
                  <div className="relative">
                    <GraduationCap className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                    <select
                      value={deptOptions.includes(form.department) ? form.department : ''}
                      disabled={!editMode || !isAastuCollege(form.college)}
                      onChange={(e) => setForm((f) => ({ ...f, department: e.target.value }))}
                      className={cn(
                        'w-full pl-9 pr-4 py-2.5 border border-border rounded-lg text-sm appearance-none',
                        editMode ? inputCls : 'bg-secondary/50 cursor-default'
                      )}
                    >
                      <option value="">
                        {isAastuCollege(form.college) ? 'Select department…' : 'Select a college first'}
                      </option>
                      {deptOptions.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </>
            )}

            {isInnovator && applicantType === 'staff' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1.5">
                    School / College <span className="text-muted-foreground font-normal normal-case">(optional)</span>
                  </label>
                  <div className="relative">
                    <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input
                      value={form.college}
                      onChange={(e) => setForm((f) => ({ ...f, college: e.target.value }))}
                      disabled={!editMode}
                      placeholder="e.g. School of Engineering"
                      className={cn(
                        'w-full pl-9 pr-4 py-2.5 border border-border rounded-lg text-sm',
                        editMode ? inputCls : 'bg-secondary/50 cursor-default'
                      )}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1.5">
                    Department <span className="text-muted-foreground font-normal normal-case">(optional)</span>
                  </label>
                  <div className="relative">
                    <GraduationCap className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input
                      value={form.department}
                      onChange={(e) => setForm((f) => ({ ...f, department: e.target.value }))}
                      disabled={!editMode}
                      placeholder="e.g. Research & Innovation Office"
                      className={cn(
                        'w-full pl-9 pr-4 py-2.5 border border-border rounded-lg text-sm',
                        editMode ? inputCls : 'bg-secondary/50 cursor-default'
                      )}
                    />
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {editMode && (
          <div className="mt-5 flex justify-end gap-3">
            <button
              onClick={handleCancel}
              disabled={saving}
              className="px-4 py-2 text-sm text-muted-foreground border border-border rounded-lg hover:bg-secondary transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-4 py-2 text-sm text-white bg-primary rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-60 min-w-[100px]"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        )}
      </motion.div>

      {/* Advisor-specific section */}
      {isAdvisor && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-card rounded-xl border border-border p-6"
        >
          <h3 className="font-semibold text-foreground mb-5">Advisor Profile</h3>

          {loadingAdvisor ? (
            <div className="flex items-center justify-center py-10">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
            </div>
          ) : (
            <div className="space-y-5">
              {/* Availability toggle */}
              <div className="flex items-center justify-between p-4 rounded-xl bg-secondary/30 border border-border">
                <div>
                  <p className="text-sm font-semibold text-foreground">Available for Connections</p>
                  <p className="text-xs text-muted-foreground">Innovators can send you connection requests when enabled.</p>
                </div>
                <button
                  onClick={() => setAdvisorProfile(prev => ({ ...prev, is_available: !prev.is_available }))}
                  className={cn('relative w-12 h-6 rounded-full transition-colors duration-200',
                    advisorProfile.is_available ? 'bg-primary' : 'bg-border'
                  )}
                >
                  <span className={cn('absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-transform duration-200',
                    advisorProfile.is_available ? 'translate-x-7' : 'translate-x-1'
                  )} />
                </button>
              </div>

              {/* Institution */}
              <div>
                <label className="block text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1.5 flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5" /> Institution
                </label>
                <input
                  type="text" value={advisorProfile.institution || ''}
                  onChange={e => setAdvisorProfile(prev => ({ ...prev, institution: e.target.value }))}
                  placeholder="e.g. Addis Ababa University"
                  className="w-full px-4 py-2.5 border border-border rounded-lg text-sm text-foreground bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
                />
              </div>

              {/* Years of experience */}
              <div>
                <label className="block text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1.5 flex items-center gap-1.5">
                  <Briefcase className="w-3.5 h-3.5" /> Years of Experience
                </label>
                <input
                  type="number" min={0} max={60}
                  value={advisorProfile.years_experience || 0}
                  onChange={e => setAdvisorProfile(prev => ({ ...prev, years_experience: parseInt(e.target.value) || 0 }))}
                  className="w-full px-4 py-2.5 border border-border rounded-lg text-sm text-foreground bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
                />
              </div>

              {/* LinkedIn */}
              <div>
                <label className="block text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1.5 flex items-center gap-1.5">
                  <LinkedinIcon className="w-3.5 h-3.5" /> LinkedIn URL
                </label>
                <input
                  type="url" value={advisorProfile.linkedin_url || ''}
                  onChange={e => setAdvisorProfile(prev => ({ ...prev, linkedin_url: e.target.value }))}
                  placeholder="https://linkedin.com/in/yourprofile"
                  className="w-full px-4 py-2.5 border border-border rounded-lg text-sm text-foreground bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
                />
              </div>

              {/* Bio */}
              <div>
                <label className="block text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1.5">Bio</label>
                <textarea
                  value={advisorProfile.bio || ''} rows={4}
                  onChange={e => setAdvisorProfile(prev => ({ ...prev, bio: e.target.value }))}
                  placeholder="Describe your background, what you can offer startups, and your areas of focus..."
                  className="w-full px-4 py-2.5 border border-border rounded-lg text-sm text-foreground bg-background placeholder:text-muted-foreground/50 focus:border-primary focus:ring-2 focus:ring-primary/20 transition resize-none"
                />
              </div>

              {/* Expertise tags */}
              <div>
                <label className="block text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1.5">Expertise Areas</label>
                <div className="flex flex-wrap gap-2 mb-2">
                  {(advisorProfile.expertise_areas || []).map((tag, i) => (
                    <span key={i} className="inline-flex items-center gap-1 px-3 py-1 bg-primary/10 text-primary rounded-full text-xs font-medium">
                      {tag}
                      <button onClick={() => removeTag(i)} className="hover:text-red-500 transition">
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text" value={newTag}
                    onChange={e => setNewTag(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addTag())}
                    placeholder="e.g. FinTech, AgriTech, Blockchain..."
                    className="flex-1 px-4 py-2 border border-border rounded-lg text-sm text-foreground bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
                  />
                  <button onClick={addTag}
                    className="flex items-center gap-1 px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-bold hover:opacity-90 transition">
                    <Plus className="w-3.5 h-3.5" /> Add
                  </button>
                </div>
              </div>

              {advisorError && <p className="text-xs text-red-500">{advisorError}</p>}

              <div className="flex justify-end">
                <button onClick={handleSaveAdvisor} disabled={savingAdvisor}
                  className="flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-lg text-sm font-bold hover:opacity-90 transition disabled:opacity-40">
                  {savingAdvisor ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  {savedAdvisor ? 'Saved!' : 'Save Advisor Profile'}
                </button>
              </div>
            </div>
          )}
        </motion.div>
      )}
    </div>
  );
}
