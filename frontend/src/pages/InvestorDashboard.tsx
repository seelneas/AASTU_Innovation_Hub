import { useState, useEffect, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Building2, Handshake, UserCircle, Search, Loader2,
  CheckCircle2, AlertCircle, X, ChevronRight, Globe,
  MapPin, LayoutDashboard, MessageSquare, Tag, ChevronDown, ChevronUp, Phone
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import {
  browseInvestableStartups, expressInterest, getMyInterests,
  getMyCompany, updateMyCompany,
} from '@/services/investorService';
import api from '@/lib/api';
import type { StartupForInvestor, InvestorInterest, InvestorCompany } from '@/types';
import { cn } from '@/lib/utils';

const INTEREST_TYPES = [
  { value: 'equity',       label: 'Equity Investment' },
  { value: 'grant',        label: 'Grant / Funding' },
  { value: 'partnership',  label: 'Strategic Partnership' },
  { value: 'mentorship',   label: 'Mentorship & Advisory' },
];

const FOCUS_AREAS = ['Technology', 'Agriculture', 'Healthcare', 'Energy', 'Education', 'Manufacturing', 'Other'];

const interestStatusConfig: Record<string, { label: string; color: string }> = {
  pending:            { label: 'Pending Review',    color: 'bg-amber-100 text-amber-700' },
  introduced:         { label: 'Introduced',        color: 'bg-blue-100 text-blue-700' },
  meeting_scheduled:  { label: 'Meeting Scheduled', color: 'bg-purple-100 text-purple-700' },
  partnership_formed: { label: 'Partnership',       color: 'bg-green-100 text-green-700' },
  declined:           { label: 'Declined',          color: 'bg-red-100 text-red-700' },
};

const stageBadge = (stage: number) => {
  const map: Record<number, { label: string; color: string }> = {
    4: { label: 'Stage 4', color: 'bg-blue-100 text-blue-700' },
    5: { label: 'Stage 5', color: 'bg-purple-100 text-purple-700' },
    6: { label: 'Stage 6', color: 'bg-indigo-100 text-indigo-700' },
    7: { label: 'Graduated', color: 'bg-green-100 text-green-700' },
  };
  return map[stage] || { label: `Stage ${stage}`, color: 'bg-secondary text-secondary-foreground' };
};

const inputCls = 'w-full px-3 py-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 transition';

// ─── Browse Startups ──────────────────────────────────────────────────────────

function BrowseStartupsView() {
  const navigate = useNavigate();
  const [startups, setStartups] = useState<StartupForInvestor[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<StartupForInvestor | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [interestForm, setInterestForm] = useState({ interest_type: '', message: '', investment_range: '' });
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try { setStartups(await browseInvestableStartups()); }
    catch { /* ignore */ }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleExpressInterest = async () => {
    if (!selected || !interestForm.interest_type) return;
    setSubmitting(true);
    try {
      await expressInterest({ startup_id: selected.id, ...interestForm });
      setToast({ type: 'success', msg: 'Interest submitted! UIL will be in touch.' });
      setSelected(null);
      setInterestForm({ interest_type: '', message: '', investment_range: '' });
      load();
    } catch (err: any) {
      setToast({ type: 'error', msg: err?.response?.data?.error?.message || 'Failed to submit interest.' });
    } finally { setSubmitting(false); }
  };

  const q = search.toLowerCase();
  const filtered = startups.filter(s =>
    !search ||
    s.name.toLowerCase().includes(q) ||
    (s.department || '').toLowerCase().includes(q) ||
    (s.description || '').toLowerCase().includes(q) ||
    (s.application_area || '').toLowerCase().includes(q) ||
    (s.founder_name || '').toLowerCase().includes(q)
  );

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
      {toast && (
        <div className={cn('p-3 rounded-xl text-sm flex items-center gap-2', toast.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200')}>
          {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          {toast.msg}
          <button onClick={() => setToast(null)} className="ml-auto"><X className="w-4 h-4" /></button>
        </div>
      )}

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input value={search} onChange={e => setSearch(e.target.value)}
          placeholder="Search startups by name or department…"
          className="w-full pl-9 pr-4 py-2 text-sm border border-border rounded-xl bg-card focus:outline-none focus:ring-2 focus:ring-primary/20" />
      </div>

      {loading ? (
        <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 space-y-2">
          <Building2 className="w-10 h-10 text-muted-foreground/40 mx-auto" />
          <p className="text-sm text-muted-foreground">No incubating startups found.</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {filtered.map(startup => {
            const badge = stageBadge(startup.pipeline_stage);
            const hasInterest = !!startup.interest_id;
            const isExpanded = expandedId === startup.id;
            return (
              <div key={startup.id} className="bg-card border border-border rounded-2xl p-4 flex flex-col gap-3 hover:shadow-sm transition">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-sm">{startup.name}</h3>
                    <p className="text-xs text-muted-foreground">{startup.department || 'General'}</p>
                  </div>
                  <span className={cn('px-2 py-0.5 rounded-full text-[10px] font-semibold flex-shrink-0', badge.color)}>{badge.label}</span>
                </div>

                {/* Short summary / tagline */}
                {(startup.description || startup.tagline) && (
                  <p className={cn('text-xs text-muted-foreground', !isExpanded && 'line-clamp-2')}>
                    {startup.description || startup.tagline}
                  </p>
                )}

                {/* Expanded details */}
                {isExpanded && startup.application_area && (
                  <div className="flex items-start gap-1.5 text-xs text-muted-foreground">
                    <Tag className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                    <span><span className="font-medium text-foreground">Area:</span> {startup.application_area}</span>
                  </div>
                )}

                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Founder: {startup.founder_name}</span>
                  <button onClick={() => setExpandedId(isExpanded ? null : startup.id)}
                    className="flex items-center gap-0.5 text-primary hover:underline">
                    {isExpanded ? <><ChevronUp className="w-3.5 h-3.5" />Less</> : <><ChevronDown className="w-3.5 h-3.5" />More</>}
                  </button>
                </div>

                <div className="mt-auto pt-2 border-t border-border flex gap-2">
                  {hasInterest ? (
                    <div className={cn('flex-1 text-center py-1.5 rounded-lg text-[11px] font-medium', interestStatusConfig[startup.interest_status || 'pending']?.color)}>
                      {interestStatusConfig[startup.interest_status || 'pending']?.label}
                    </div>
                  ) : (
                    <button onClick={() => setSelected(startup)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium bg-teal-600 text-white rounded-lg hover:bg-teal-700 transition">
                      <Handshake className="w-3.5 h-3.5" /> Express Interest
                    </button>
                  )}
                  <button
                    onClick={() => navigate(`/messages?u=${startup.founder_user_id}`)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-border rounded-lg hover:bg-secondary transition">
                    <MessageSquare className="w-3.5 h-3.5" /> Message
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Interest modal */}
      <AnimatePresence>
        {selected && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
            onClick={e => { if (e.target === e.currentTarget) setSelected(null); }}>
            <motion.div initial={{ scale: 0.95 }} animate={{ scale: 1 }} exit={{ scale: 0.95 }}
              className="bg-card rounded-2xl w-full max-w-md p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-base">Express Interest</h3>
                  <p className="text-xs text-muted-foreground">{selected.name}</p>
                </div>
                <button onClick={() => setSelected(null)}><X className="w-4 h-4" /></button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-medium mb-1">Type of Interest <span className="text-red-500">*</span></label>
                  <select value={interestForm.interest_type}
                    onChange={e => setInterestForm(p => ({ ...p, interest_type: e.target.value }))}
                    className={inputCls}>
                    <option value="">Select interest type…</option>
                    {INTEREST_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Investment Range (optional)</label>
                  <input value={interestForm.investment_range}
                    onChange={e => setInterestForm(p => ({ ...p, investment_range: e.target.value }))}
                    placeholder="e.g. 500,000 – 1,000,000 ETB" className={inputCls} />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Message (optional)</label>
                  <textarea value={interestForm.message}
                    onChange={e => setInterestForm(p => ({ ...p, message: e.target.value }))}
                    rows={3} placeholder="Briefly describe your interest and what value you can bring…"
                    className={cn(inputCls, 'resize-none')} />
                </div>
              </div>

              <div className="flex gap-2 pt-1">
                <button onClick={() => setSelected(null)}
                  className="flex-1 py-2.5 text-sm border border-border rounded-xl hover:bg-secondary transition">
                  Cancel
                </button>
                <button onClick={handleExpressInterest} disabled={submitting || !interestForm.interest_type}
                  className="flex-1 py-2.5 text-sm bg-teal-600 text-white rounded-xl hover:bg-teal-700 transition disabled:opacity-50">
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'Submit Interest'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ─── My Interests ─────────────────────────────────────────────────────────────

function MyInterestsView() {
  const [interests, setInterests] = useState<InvestorInterest[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getMyInterests().then(setInterests).catch(() => {}).finally(() => setLoading(false));
  }, []);

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
      <h2 className="font-semibold text-base">My Investment Interests</h2>
      {loading ? (
        <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
      ) : interests.length === 0 ? (
        <div className="text-center py-16 space-y-2">
          <Handshake className="w-10 h-10 text-muted-foreground/40 mx-auto" />
          <p className="text-sm text-muted-foreground">You haven't expressed interest in any startups yet.</p>
          <p className="text-xs text-muted-foreground">Browse the startups tab to get started.</p>
        </div>
      ) : (
        <div className="grid gap-3">
          {interests.map(interest => {
            const cfg = interestStatusConfig[interest.status] || interestStatusConfig.pending;
            const badge = stageBadge(interest.pipeline_stage);
            return (
              <div key={interest.id} className="bg-card border border-border rounded-2xl p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-sm">{interest.startup_name}</h3>
                    <p className="text-xs text-muted-foreground">{interest.department || 'General'}</p>
                    <p className="text-xs text-muted-foreground capitalize mt-0.5">{interest.interest_type.replace(/_/g, ' ')}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    <span className={cn('px-2 py-0.5 rounded-full text-[10px] font-semibold', cfg.color)}>{cfg.label}</span>
                    <span className={cn('px-2 py-0.5 rounded-full text-[10px] font-medium', badge.color)}>{badge.label}</span>
                  </div>
                </div>
                {interest.investment_range && (
                  <p className="text-xs text-muted-foreground">Range: {interest.investment_range}</p>
                )}
                {interest.uil_notes && interest.status !== 'pending' && (
                  <div className="bg-blue-50 border border-blue-200 rounded-xl px-3 py-2 text-xs text-blue-700">
                    <span className="font-medium">UIL Note: </span>{interest.uil_notes}
                  </div>
                )}
                {interest.introduced_at && (
                  <p className="text-xs text-muted-foreground">Introduced on {new Date(interest.introduced_at).toLocaleDateString()}</p>
                )}
                <p className="text-xs text-muted-foreground">Submitted {new Date(interest.created_at).toLocaleDateString()}</p>
              </div>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}

// ─── Company Profile ──────────────────────────────────────────────────────────

function CompanyProfileView() {
  const [company, setCompany] = useState<InvestorCompany | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<Partial<InvestorCompany>>({});
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  useEffect(() => {
    getMyCompany()
      .then(c => { setCompany(c); setForm({ description: c.description || '', country: c.country || '', city: c.city || '', website_url: c.website_url || '', investment_focus: c.investment_focus || [] }); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const toggleFocus = (area: string) =>
    setForm(prev => ({
      ...prev,
      investment_focus: (prev.investment_focus || []).includes(area)
        ? (prev.investment_focus || []).filter(a => a !== area)
        : [...(prev.investment_focus || []), area],
    }));

  const handleSave = async () => {
    setSaving(true);
    try {
      const updated = await updateMyCompany(form);
      setCompany(updated);
      setEditing(false);
      setToast({ type: 'success', msg: 'Company profile updated.' });
    } catch {
      setToast({ type: 'error', msg: 'Failed to update profile.' });
    } finally { setSaving(false); }
  };

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>;
  if (!company) return <div className="text-center py-16 text-sm text-muted-foreground">Company profile not found.</div>;

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
      {toast && (
        <div className={cn('p-3 rounded-xl text-sm flex items-center gap-2', toast.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200')}>
          {toast.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          {toast.msg}
          <button onClick={() => setToast(null)} className="ml-auto"><X className="w-4 h-4" /></button>
        </div>
      )}

      <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-teal-100 flex items-center justify-center flex-shrink-0">
              <Building2 className="w-6 h-6 text-teal-600" />
            </div>
            <div>
              <h2 className="font-bold text-base">{company.company_name}</h2>
              <p className="text-xs text-muted-foreground">{company.company_type}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-teal-100 text-teal-700 flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" /> Verified Partner
            </span>
          </div>
        </div>

        {/* Info */}
        <div className="grid sm:grid-cols-2 gap-3 text-sm">
          {company.city || company.country ? (
            <div className="flex items-center gap-2 text-muted-foreground text-xs">
              <MapPin className="w-3.5 h-3.5" />
              {[company.city, company.country].filter(Boolean).join(', ')}
            </div>
          ) : null}
          {company.website_url ? (
            <a href={company.website_url} target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-2 text-primary text-xs hover:underline">
              <Globe className="w-3.5 h-3.5" /> {company.website_url}
            </a>
          ) : null}
        </div>

        {company.investment_focus?.length > 0 && (
          <div>
            <p className="text-xs font-medium text-muted-foreground mb-1.5">Investment Focus</p>
            <div className="flex flex-wrap gap-1.5">
              {company.investment_focus.map(f => (
                <span key={f} className="px-2.5 py-1 bg-teal-100 text-teal-700 rounded-full text-[11px] font-medium">{f}</span>
              ))}
            </div>
          </div>
        )}

        {company.description && (
          <p className="text-sm text-muted-foreground">{company.description}</p>
        )}

        {!editing && (
          <button onClick={() => setEditing(true)}
            className="flex items-center gap-1.5 text-xs text-primary hover:underline">
            <ChevronRight className="w-3.5 h-3.5" /> Edit Profile
          </button>
        )}
      </div>

      {/* Edit form */}
      {editing && (
        <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
          <h3 className="font-semibold text-sm">Edit Company Profile</h3>
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium mb-1">Description</label>
              <textarea value={form.description || ''} onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
                rows={3} placeholder="Company overview…" className={cn(inputCls, 'resize-none')} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium mb-1">Country</label>
                <input value={form.country || ''} onChange={e => setForm(p => ({ ...p, country: e.target.value }))} className={inputCls} />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">City</label>
                <input value={form.city || ''} onChange={e => setForm(p => ({ ...p, city: e.target.value }))} className={inputCls} />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Website URL</label>
              <input value={form.website_url || ''} onChange={e => setForm(p => ({ ...p, website_url: e.target.value }))} className={inputCls} />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5">Investment Focus Areas</label>
              <div className="flex flex-wrap gap-2">
                {FOCUS_AREAS.map(area => (
                  <button key={area} type="button" onClick={() => toggleFocus(area)}
                    className={cn('px-3 py-1.5 rounded-full text-xs font-medium border transition',
                      (form.investment_focus || []).includes(area)
                        ? 'bg-teal-600 text-white border-teal-600'
                        : 'bg-background border-border hover:border-teal-400'
                    )}>
                    {area}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="flex gap-2 pt-1">
            <button onClick={() => setEditing(false)}
              className="flex-1 py-2 text-sm border border-border rounded-xl hover:bg-secondary transition">Cancel</button>
            <button onClick={handleSave} disabled={saving}
              className="flex-1 py-2 text-sm bg-primary text-primary-foreground rounded-xl hover:opacity-90 transition disabled:opacity-50">
              {saving ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : 'Save Changes'}
            </button>
          </div>
        </div>
      )}
    </motion.div>
  );
}

// ─── Quick Contacts ───────────────────────────────────────────────────────────

interface EligibleUser { id: string; full_name: string; role: string; }

function QuickContacts() {
  const navigate = useNavigate();
  const [contacts, setContacts] = useState<EligibleUser[]>([]);

  useEffect(() => {
    api.get('/chat/eligible-users').then(r => setContacts(r.data.data || [])).catch(() => {});
  }, []);

  const uil = contacts.filter(u => u.role === 'UIL');
  const crd = contacts.filter(u => u.role === 'CRD');

  if (uil.length === 0 && crd.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-2">
      {crd.map(u => (
        <button key={u.id} onClick={() => navigate(`/messages?u=${u.id}`)}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-primary/10 text-primary rounded-lg hover:bg-primary/20 transition">
          <Phone className="w-3.5 h-3.5" /> Contact Coordinator
        </button>
      ))}
      {uil.map(u => (
        <button key={u.id} onClick={() => navigate(`/messages?u=${u.id}`)}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-teal-50 text-teal-700 rounded-lg hover:bg-teal-100 transition">
          <MessageSquare className="w-3.5 h-3.5" /> Contact UIL Officer
        </button>
      ))}
    </div>
  );
}

// ─── Main Dashboard ───────────────────────────────────────────────────────────

export function InvestorDashboard() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'browse';
  const firstName = user?.name?.split(' ')[0] || 'Investor';

  const tabs = [
    { id: 'browse',    label: 'Browse Startups', icon: Building2 },
    { id: 'interests', label: 'My Interests',    icon: Handshake },
    { id: 'profile',   label: 'Company Profile', icon: UserCircle },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-100 flex items-center justify-center">
            <LayoutDashboard className="w-5 h-5 text-teal-600" />
          </div>
          <div>
            <h1 className="text-lg font-bold">Welcome, {firstName}</h1>
            <p className="text-xs text-muted-foreground">Investor Partner Dashboard</p>
          </div>
        </div>
        <QuickContacts />
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 p-1 bg-secondary/50 rounded-xl w-fit">
        {tabs.map(tab => {
          const Icon = tab.icon;
          return (
            <a key={tab.id} href={`?tab=${tab.id}`}
              className={cn(
                'flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition',
                activeTab === tab.id
                  ? 'bg-card shadow-sm text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              )}>
              <Icon className="w-4 h-4" />{tab.label}
            </a>
          );
        })}
      </div>

      {activeTab === 'browse'    && <BrowseStartupsView />}
      {activeTab === 'interests' && <MyInterestsView />}
      {activeTab === 'profile'   && <CompanyProfileView />}
      {!['browse', 'interests', 'profile'].includes(activeTab) && <BrowseStartupsView />}
    </div>
  );
}
