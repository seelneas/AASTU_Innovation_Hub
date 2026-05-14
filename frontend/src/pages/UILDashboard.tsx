import { useState, useEffect, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BarChart3, Search, CheckCircle2, XCircle,
  Building2, Mail, Phone, ArrowUpRight, ChevronRight,
  Filter, Plus, Clock, TrendingUp, Handshake,
  AlertCircle, CircleDot, Send, X, FileText, ExternalLink, Loader2
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { InlineNotifications } from '@/components/InlineNotifications';
import { getPendingGrants, approveGrant } from '@/services/grantService';
import { getPendingAgreementLetters, signDocument, getAgreementPdfUrl, getAllAwardLetters, fetchPdfBlobUrl } from '@/services/incubationDocService';
import { getPartners, addPartner, getIntroductions, addIntroduction, getIncubatingStartups } from '@/services/uilService';
import type { Partner, Introduction, IncubatingStartup } from '@/services/uilService';
import type { GrantRequest, IncubationDocument, AwardLetter } from '@/types';
import { ScrollToSign } from '@/components/ScrollToSign';
import { AgreementLetterTemplate } from '@/components/DocumentTemplates';
import { cn } from '@/lib/utils';

const introStatusConfig: Record<string, { label: string; color: string; icon: React.ElementType }> = {
  proposed: { label: 'Proposed', color: 'bg-blue-100 text-blue-700', icon: Send },
  meeting_scheduled: { label: 'Meeting Scheduled', color: 'bg-amber-100 text-amber-700', icon: Clock },
  deal_in_progress: { label: 'Deal in Progress', color: 'bg-purple-100 text-purple-700', icon: CircleDot },
  partnership_formed: { label: 'Partnership Formed', color: 'bg-green-100 text-green-700', icon: CheckCircle2 },
};

// ─── Overview ─────────────────────────────────────────────────────────────────

function OverviewView({ userName }: { userName: string }) {
  const [grants, setGrants] = useState<GrantRequest[]>([]);
  const [activePartners, setActivePartners] = useState(0);
  const [introCount, setIntroCount] = useState(0);

  useEffect(() => {
    getPendingGrants().then(setGrants).catch(() => { });
    getPartners().then(ps => setActivePartners(ps.filter(p => p.status === 'active').length)).catch(() => { });
    getIntroductions().then(is => setIntroCount(is.length)).catch(() => { });
  }, []);

  const metrics = [
    { label: 'Pending Grant Requests', val: grants.length, icon: Clock, bg: 'bg-amber-500/10', color: 'text-amber-500', alert: grants.length > 0 },
    { label: 'Active Industry Partners', val: activePartners, icon: Building2, bg: 'bg-blue-500/10', color: 'text-blue-500' },
    { label: 'Introductions Made', val: introCount, icon: Handshake, bg: 'bg-purple-500/10', color: 'text-purple-500' },
    { label: 'Grant Queue', val: grants.length, icon: TrendingUp, bg: 'bg-green-500/10', color: 'text-green-500' },
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="bg-primary rounded-2xl p-8 text-primary-foreground shadow-lg shadow-primary/20 relative overflow-hidden group">
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -mr-32 -mt-32 transition-transform duration-700 group-hover:scale-110" />
        <div className="absolute bottom-0 left-0 w-48 h-48 bg-white/5 rounded-full -ml-24 -mb-24" />
        <div className="relative z-10">
          <h1 className="text-3xl font-bold mb-2">Hello, {userName}! 👋</h1>
          <p className="text-primary-foreground/80 max-w-lg">
            {grants.length > 0
              ? `You have ${grants.length} grant request${grants.length === 1 ? '' : 's'} awaiting review.`
              : 'No pending grant requests. You are all caught up.'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {metrics.map((m, i) => (
          <motion.div key={m.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }}
            className="bg-card border border-border rounded-2xl p-6 hover:shadow-md transition">
            <div className="flex items-center justify-between mb-4">
              <div className={cn('p-3 rounded-xl', m.bg)}>
                <m.icon className={cn('w-6 h-6', m.color)} />
              </div>
              <div className="flex items-center gap-2">
                {'alert' in m && m.alert && <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />}
                <span className="text-2xl font-bold text-foreground">{m.val}</span>
              </div>
            </div>
            <p className="text-sm font-medium text-muted-foreground">{m.label}</p>
          </motion.div>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-card border border-border rounded-2xl p-6">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-bold flex items-center gap-2">
              <BarChart3 className="text-primary" size={20} /> Pending Grant Requests
            </h3>
            <Link to="/dashboard/uil?tab=budgets" className="text-sm text-primary font-bold hover:underline flex items-center gap-1">
              View All <ChevronRight size={14} />
            </Link>
          </div>
          {grants.length === 0 ? (
            <div className="text-center py-12 bg-secondary/20 rounded-xl border border-dashed border-border">
              <CheckCircle2 className="w-10 h-10 text-green-400/40 mx-auto mb-3" />
              <p className="text-muted-foreground font-medium text-sm">All grant requests have been processed.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {grants.slice(0, 4).map(g => (
                <div key={g.id} className="flex items-center gap-4 p-4 rounded-xl border border-border hover:border-primary/30 hover:bg-primary/5 transition-all">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center flex-shrink-0">
                    <BarChart3 className="w-5 h-5 text-amber-500" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-foreground truncate">{g.startup_name}</p>
                    <p className="text-xs text-muted-foreground truncate">{g.purpose}</p>
                  </div>
                  <span className={cn('text-xs font-bold flex-shrink-0', Number(g.amount) > 100000 ? 'text-red-500' : 'text-foreground')}>
                    {Number(g.amount).toLocaleString()} ETB
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
        <InlineNotifications />
      </div>
    </div>
  );
}

// ─── Budgets (Grant Approvals) ────────────────────────────────────────────────

const grantStatusConfig: Record<string, { label: string; color: string }> = {
  pending: { label: 'Pending', color: 'bg-amber-100 text-amber-700' },
  pending_uil: { label: 'Pending UIL', color: 'bg-blue-100 text-blue-700' },
  pending_vp: { label: 'Pending VP', color: 'bg-purple-100 text-purple-700' },
  awaiting_evidence: { label: 'Approved', color: 'bg-green-100 text-green-700' },
  evidence_pending: { label: 'Evidence Review', color: 'bg-teal-100 text-teal-700' },
  evidence_approved: { label: 'Complete', color: 'bg-green-100 text-green-800' },
  approved: { label: 'Approved', color: 'bg-green-100 text-green-700' },
  rejected: { label: 'Rejected', color: 'bg-red-100 text-red-700' },
};

function BudgetsView() {
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [search, setSearch] = useState('');
  const [grants, setGrants] = useState<GrantRequest[]>([]);
  const [acting, setActing] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [notesFor, setNotesFor] = useState<string | null>(null);

  const load = useCallback(async () => {
    try { setGrants(await getPendingGrants()); } catch { /* silent */ }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleAction = async (id: string, status: 'approved' | 'rejected') => {
    setActing(id);
    try {
      await approveGrant(id, status, notes);
      setNotesFor(null);
      setNotes('');
      await load();
    } finally { setActing(null); }
  };

  const visible = grants.filter(g => {
    const matchesFilter = filter === 'all' || g.status === filter || (filter === 'pending' && g.status === 'pending_uil');
    const matchesSearch = !search || (g.startup_name || '').toLowerCase().includes(search.toLowerCase()) || g.purpose.toLowerCase().includes(search.toLowerCase());
    return matchesFilter && matchesSearch;
  });


  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Summary */}
      <div className="grid grid-cols-2 gap-4">
        {[
          { label: 'Pending Review', val: grants.length, color: 'text-amber-500', bg: 'bg-amber-500/10' },
          { label: 'Matching filter', val: visible.length, color: 'text-foreground', bg: 'bg-secondary/40' },
        ].map(m => (
          <div key={m.label} className="bg-card rounded-2xl border border-border p-4 flex items-center gap-3">
            <div className={cn('w-2 h-8 rounded-full flex-shrink-0', m.bg)} />
            <div>
              <p className={cn('text-xl font-bold', m.color)}>{m.val}</p>
              <p className="text-xs text-muted-foreground">{m.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Controls */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex gap-1 bg-secondary/30 border border-border rounded-xl p-1">
          {(['all', 'pending', 'approved', 'rejected'] as const).map(f => (
            <button key={f} onClick={() => setFilter(f)}
              className={cn('px-4 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors',
                filter === f ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
              )}>
              {f}
            </button>
          ))}
        </div>
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input type="text" placeholder="Search startup or purpose..."
            value={search} onChange={e => setSearch(e.target.value)}
            className="pl-9 pr-4 py-2 bg-card border border-border rounded-xl text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:ring-2 focus:ring-primary/20 transition w-64"
          />
        </div>
      </div>

      <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
        {visible.length === 0 ? (
          <div className="text-center py-16">
            <FileText className="w-10 h-10 text-muted-foreground/20 mx-auto mb-3" />
            <p className="text-muted-foreground font-medium text-sm">No grant requests match your filter.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-secondary/30 border-b border-border text-[11px] font-black uppercase tracking-widest text-muted-foreground">
                <tr>
                  <th className="px-5 py-4">Startup</th>
                  <th className="px-5 py-4">Purpose</th>
                  <th className="px-5 py-4">Amount (ETB)</th>
                  <th className="px-5 py-4 hidden md:table-cell">Requested</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4">Notes</th>
                  <th className="px-5 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {visible.map(g => {
                  const cfg = grantStatusConfig[g.status] || grantStatusConfig.pending;
                  const overThreshold = Number(g.amount) > 100000;
                  return (
                    <tr key={g.id} className="hover:bg-secondary/10 transition group">
                      <td className="px-5 py-4">
                        <p className="text-sm font-bold text-foreground group-hover:text-primary transition-colors">{g.startup_name}</p>
                        <p className="text-xs text-muted-foreground">{g.startup_department}</p>
                      </td>
                      <td className="px-5 py-4 text-xs text-muted-foreground max-w-[160px] truncate">{g.purpose}</td>
                      <td className="px-5 py-4">
                        <span className={cn('text-sm font-bold', overThreshold ? 'text-red-500' : 'text-foreground')}>
                          {Number(g.amount).toLocaleString()}
                          {overThreshold && <span className="ml-1 text-[9px] bg-red-100 text-red-600 px-1 py-0.5 rounded font-black">VP REQUIRED</span>}
                        </span>
                      </td>
                      <td className="px-5 py-4 hidden md:table-cell text-xs text-muted-foreground">
                        {new Date(g.created_at).toLocaleDateString()}
                      </td>
                      <td className="px-5 py-4">
                        <span className={cn('inline-flex px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wide', cfg.color)}>
                          {cfg.label}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-xs text-muted-foreground">{g.approver_notes || '—'}</td>
                      <td className="px-5 py-4">
                        {g.status === 'pending_uil' && (
                          <div className="flex justify-end gap-1.5">
                            {notesFor === g.id ? (
                              <div className="flex gap-1.5 items-center">
                                <input value={notes} onChange={e => setNotes(e.target.value)}
                                  placeholder="Optional note" className="px-2 py-1 text-xs border border-border rounded-lg w-28 bg-background" />
                                <button onClick={() => handleAction(g.id, 'approved')} disabled={acting === g.id}
                                  className="p-1.5 bg-green-100 rounded-lg text-green-600 hover:bg-green-600 hover:text-white transition disabled:opacity-40">
                                  {acting === g.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                                </button>
                                <button onClick={() => handleAction(g.id, 'rejected')} disabled={acting === g.id}
                                  className="p-1.5 bg-red-100 rounded-lg text-red-600 hover:bg-red-600 hover:text-white transition disabled:opacity-40">
                                  <XCircle className="w-3.5 h-3.5" />
                                </button>
                                <button onClick={() => { setNotesFor(null); setNotes(''); }} className="text-xs text-muted-foreground">✕</button>
                              </div>
                            ) : (
                              <button onClick={() => setNotesFor(g.id)}
                                className="flex items-center gap-1 px-3 py-1.5 bg-amber-100 text-amber-700 text-xs font-bold rounded-lg hover:bg-amber-600 hover:text-white transition">
                                <ArrowUpRight className="w-3.5 h-3.5" /> Review
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Partners ─────────────────────────────────────────────────────────────────

function PartnersView() {
  const [partners, setPartners] = useState<Partner[]>([]);
  const [search, setSearch] = useState('');
  const [sectorFilter, setSector] = useState('all');
  const [showAddModal, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [newSector, setNewSector] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [saving, setSaving] = useState(false);

  const loadPartners = useCallback(() => {
    getPartners().then(setPartners).catch(() => { });
  }, []);

  useEffect(() => { loadPartners(); }, [loadPartners]);

  const sectors = ['all', ...Array.from(new Set(partners.map(p => p.sector)))];

  const visible = partners.filter(p => {
    const matchSearch = !search || p.name.toLowerCase().includes(search.toLowerCase()) || p.sector.toLowerCase().includes(search.toLowerCase());
    const matchSector = sectorFilter === 'all' || p.sector === sectorFilter;
    return matchSearch && matchSector;
  });

  const activeCount = partners.filter(p => p.status === 'active').length;
  const inactiveCount = partners.filter(p => p.status === 'inactive').length;

  const handleAddPartner = async () => {
    if (!newName || !newSector) return;
    setSaving(true);
    try {
      await addPartner({ name: newName, sector: newSector, contact_phone: newPhone, email: newEmail });
      loadPartners();
      setShowAdd(false);
      setNewName(''); setNewSector(''); setNewEmail(''); setNewPhone('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Total Partners', val: partners.length, color: 'text-foreground' },
          { label: 'Active', val: activeCount, color: 'text-green-500' },
          { label: 'Inactive', val: inactiveCount, color: 'text-muted-foreground' },
        ].map(m => (
          <div key={m.label} className="bg-card border border-border rounded-2xl p-5 text-center">
            <p className={cn('text-3xl font-bold', m.color)}>{m.val}</p>
            <p className="text-xs text-muted-foreground mt-1">{m.label}</p>
          </div>
        ))}
      </div>

      {/* Controls */}
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
        <div className="flex gap-2 flex-wrap">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text" placeholder="Search partners..."
              value={search} onChange={e => setSearch(e.target.value)}
              className="pl-9 pr-4 py-2 bg-card border border-border rounded-xl text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:ring-2 focus:ring-primary/20 transition w-56"
            />
          </div>
          <div className="relative">
            <Filter size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            <select value={sectorFilter} onChange={e => setSector(e.target.value)}
              className="pl-8 pr-8 py-2 bg-card border border-border rounded-xl text-sm text-foreground focus:border-primary focus:ring-2 focus:ring-primary/20 transition appearance-none">
              {sectors.map(s => <option key={s} value={s}>{s === 'all' ? 'All Sectors' : s}</option>)}
            </select>
          </div>
        </div>
        <button onClick={() => setShowAdd(true)}
          className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-xl text-sm font-bold hover:opacity-90 transition">
          <Plus className="w-4 h-4" /> Add Partner
        </button>
      </div>

      {/* Partner Cards */}
      {visible.length === 0 ? (
        <div className="text-center py-16 bg-card border border-border rounded-2xl">
          <Building2 className="w-10 h-10 text-muted-foreground/20 mx-auto mb-3" />
          <p className="text-muted-foreground font-medium text-sm">No partners match your search.</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {visible.map((p, i) => (
            <motion.div key={p.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}
              className="bg-card rounded-2xl border border-border p-5 hover:shadow-lg hover:border-primary/30 hover:-translate-y-0.5 transition-all duration-200">
              <div className="flex items-start justify-between mb-4">
                <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center">
                  <Building2 className="w-6 h-6 text-primary" />
                </div>
                <span className={cn('text-[10px] px-2 py-0.5 rounded-full font-black uppercase tracking-wide',
                  p.status === 'active' ? 'bg-green-100 text-green-700' : 'bg-secondary text-muted-foreground'
                )}>{p.status}</span>
              </div>
              <h4 className="font-bold text-foreground mb-1">{p.name}</h4>
              <span className="inline-block text-[10px] px-2 py-0.5 rounded-full bg-secondary text-muted-foreground font-medium mb-3">{p.sector}</span>
              <div className="space-y-1.5 text-xs text-muted-foreground mb-4">
                <div className="flex items-center gap-2"><Mail className="w-3.5 h-3.5 flex-shrink-0" /> <span className="truncate">{p.email}</span></div>
                <div className="flex items-center gap-2"><Phone className="w-3.5 h-3.5 flex-shrink-0" /> {p.contact}</div>
              </div>
              <div className="flex gap-2">
                <button className="flex-1 py-2 text-xs text-primary border border-primary rounded-xl hover:bg-primary/10 transition-colors font-medium flex items-center justify-center gap-1">
                  <ExternalLink className="w-3 h-3" /> View Profile
                </button>
                <button className="flex-1 py-2 text-xs text-primary-foreground bg-primary rounded-xl hover:opacity-90 transition-colors font-medium flex items-center justify-center gap-1">
                  <Handshake className="w-3 h-3" /> Introduce
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Add Partner Modal */}
      <AnimatePresence>
        {showAddModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setShowAdd(false)} />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
              className="relative z-10 w-full max-w-md bg-card border border-border rounded-2xl shadow-2xl p-6">
              <div className="flex items-center justify-between mb-5">
                <h3 className="text-base font-bold text-foreground">Add Industry Partner</h3>
                <button onClick={() => setShowAdd(false)} className="p-1.5 hover:bg-secondary rounded-lg transition">
                  <X className="w-4 h-4 text-muted-foreground" />
                </button>
              </div>
              <div className="space-y-4">
                {([
                  { label: 'Company Name', placeholder: 'e.g. TechCorp Ethiopia', value: newName, onChange: setNewName },
                  { label: 'Sector', placeholder: 'e.g. Technology', value: newSector, onChange: setNewSector },
                  { label: 'Email', placeholder: 'contact@company.et', value: newEmail, onChange: setNewEmail },
                  { label: 'Phone', placeholder: '+251 9XX XXX XXX', value: newPhone, onChange: setNewPhone },
                ] as { label: string; placeholder: string; value: string; onChange: (v: string) => void }[]).map(f => (
                  <div key={f.label}>
                    <label className="block text-xs font-semibold text-foreground mb-1.5">{f.label}</label>
                    <input type="text" placeholder={f.placeholder} value={f.value}
                      onChange={e => f.onChange(e.target.value)}
                      className="w-full px-4 py-2.5 bg-background border border-border rounded-xl text-sm text-foreground placeholder:text-muted-foreground/50 focus:border-primary focus:ring-2 focus:ring-primary/20 transition" />
                  </div>
                ))}
              </div>
              <div className="flex gap-3 mt-6">
                <button onClick={() => setShowAdd(false)}
                  className="flex-1 py-2.5 border border-border text-sm font-medium rounded-xl hover:bg-secondary transition">
                  Cancel
                </button>
                <button onClick={handleAddPartner} disabled={!newName || !newSector || saving}
                  className="flex-1 py-2.5 bg-primary text-primary-foreground text-sm font-bold rounded-xl hover:opacity-90 transition disabled:opacity-40 flex items-center justify-center gap-2">
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />} Add Partner
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Introductions ────────────────────────────────────────────────────────────

function IntroductionsView() {
  const [statusFilter, setStatus] = useState('all');
  const [showNewModal, setShowNew] = useState(false);
  const [intros, setIntros] = useState<Introduction[]>([]);
  const [partners, setPartners] = useState<Partner[]>([]);
  const [startups, setStartups] = useState<IncubatingStartup[]>([]);
  const [selectedStartupId, setStartupId] = useState('');
  const [selectedPartnerId, setPartnerId] = useState('');
  const [introNotes, setIntroNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadIntros = useCallback(() => {
    getIntroductions().then(setIntros).catch(() => { });
  }, []);

  useEffect(() => {
    loadIntros();
    getPartners().then(ps => setPartners(ps.filter(p => p.status === 'active'))).catch(() => { });
    getIncubatingStartups().then(setStartups).catch(() => { });
  }, [loadIntros]);

  const visible = intros.filter(i => statusFilter === 'all' || i.status === statusFilter);
  const partnershipCount = intros.filter(i => i.status === 'partnership_formed').length;
  const inProgressCount = intros.filter(i => i.status === 'deal_in_progress').length;

  const handleAddIntro = async () => {
    if (!selectedStartupId || !selectedPartnerId) return;
    setSubmitting(true);
    try {
      await addIntroduction({ startup_id: selectedStartupId, partner_id: selectedPartnerId, notes: introNotes });
      loadIntros();
      setShowNew(false);
      setStartupId(''); setPartnerId(''); setIntroNotes('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Stats */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: 'Total', val: intros.length, color: 'text-foreground' },
          { label: 'Proposals Sent', val: intros.filter(i => i.status === 'proposed').length, color: 'text-blue-500' },
          { label: 'Deals in Progress', val: inProgressCount, color: 'text-purple-500' },
          { label: 'Partnerships', val: partnershipCount, color: 'text-green-500' },
        ].map(m => (
          <div key={m.label} className="bg-card border border-border rounded-2xl p-5 text-center">
            <p className={cn('text-2xl font-bold', m.color)}>{m.val}</p>
            <p className="text-xs text-muted-foreground mt-1">{m.label}</p>
          </div>
        ))}
      </div>

      {/* Controls */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex gap-1 bg-secondary/30 border border-border rounded-xl p-1 flex-wrap">
          {[
            { key: 'all', label: 'All' },
            { key: 'proposed', label: 'Proposed' },
            { key: 'meeting_scheduled', label: 'Meeting Scheduled' },
            { key: 'deal_in_progress', label: 'Deal in Progress' },
            { key: 'partnership_formed', label: 'Partnership' },
          ].map(f => (
            <button key={f.key} onClick={() => setStatus(f.key)}
              className={cn('px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors',
                statusFilter === f.key ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
              )}>
              {f.label}
            </button>
          ))}
        </div>
        <button onClick={() => setShowNew(true)}
          className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-xl text-sm font-bold hover:opacity-90 transition flex-shrink-0">
          <Plus className="w-4 h-4" /> New Introduction
        </button>
      </div>

      {/* Introductions List */}
      {visible.length === 0 ? (
        <div className="text-center py-16 bg-card border border-border rounded-2xl">
          <Handshake className="w-10 h-10 text-muted-foreground/20 mx-auto mb-3" />
          <p className="text-muted-foreground font-medium text-sm">No introductions match this filter.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((intro, i) => {
            const cfg = introStatusConfig[intro.status] || introStatusConfig.proposed;
            const Icon = cfg.icon;
            return (
              <motion.div key={intro.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
                className="bg-card border border-border rounded-2xl p-5 hover:border-primary/30 hover:shadow-md transition-all">
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center flex-shrink-0">
                    <Handshake className="w-5 h-5 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="font-bold text-foreground text-sm">{intro.startup_name}</span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                      <span className="font-bold text-foreground text-sm">{intro.partner_name}</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-secondary text-muted-foreground">{intro.sector}</span>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed mb-2">{intro.notes}</p>
                    <p className="text-[10px] text-muted-foreground/60 font-medium">{intro.date}</p>
                  </div>
                  <span className={cn('inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wide flex-shrink-0', cfg.color)}>
                    <Icon className="w-3 h-3" /> {cfg.label}
                  </span>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* New Introduction Modal */}
      <AnimatePresence>
        {showNewModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setShowNew(false)} />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
              className="relative z-10 w-full max-w-md bg-card border border-border rounded-2xl shadow-2xl p-6">
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 bg-primary/10 rounded-xl flex items-center justify-center">
                    <Handshake className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-foreground">New Introduction</h3>
                    <p className="text-xs text-muted-foreground">Connect a startup with an industry partner</p>
                  </div>
                </div>
                <button onClick={() => setShowNew(false)} className="p-1.5 hover:bg-secondary rounded-lg transition">
                  <X className="w-4 h-4 text-muted-foreground" />
                </button>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">Startup</label>
                  <select value={selectedStartupId} onChange={e => setStartupId(e.target.value)}
                    className="w-full px-4 py-2.5 bg-background border border-border rounded-xl text-sm text-foreground focus:border-primary focus:ring-2 focus:ring-primary/20 transition">
                    <option value="">Select a startup...</option>
                    {startups.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">Industry Partner</label>
                  <select value={selectedPartnerId} onChange={e => setPartnerId(e.target.value)}
                    className="w-full px-4 py-2.5 bg-background border border-border rounded-xl text-sm text-foreground focus:border-primary focus:ring-2 focus:ring-primary/20 transition">
                    <option value="">Select a partner...</option>
                    {partners.map(p => (
                      <option key={p.id} value={p.id}>{p.name} ({p.sector})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">Notes</label>
                  <textarea value={introNotes} onChange={e => setIntroNotes(e.target.value)} rows={3}
                    placeholder="Context for this introduction, expected outcomes..."
                    className="w-full px-4 py-2.5 bg-background border border-border rounded-xl text-sm text-foreground placeholder:text-muted-foreground/50 focus:border-primary focus:ring-2 focus:ring-primary/20 transition resize-none" />
                </div>
              </div>
              <div className="flex gap-3 mt-6">
                <button onClick={() => setShowNew(false)}
                  className="flex-1 py-2.5 border border-border text-sm font-medium rounded-xl hover:bg-secondary transition">
                  Cancel
                </button>
                <button onClick={handleAddIntro} disabled={!selectedStartupId || !selectedPartnerId || submitting}
                  className="flex-1 py-2.5 bg-primary text-primary-foreground text-sm font-bold rounded-xl hover:opacity-90 transition disabled:opacity-40 flex items-center justify-center gap-2">
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} Send Introduction
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Root ─────────────────────────────────────────────────────────────────────

function AgreementCard({ item, onSigned }: { item: IncubationDocument & { startup_name: string; startup_id: string }; onSigned: () => void }) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [signing, setSigning] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!item.pdf_file_path) return;
    let url = '';
    fetchPdfBlobUrl(`/incubation/documents/${item.startup_id}/agreement/pdf`)
      .then(u => { url = u; setBlobUrl(u); })
      .catch(() => { });
    return () => { if (url) URL.revokeObjectURL(url); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.startup_id, item.pdf_file_path]);

  const handleSign = async (sig: string) => {
    setSigning(true);
    try {
      await signDocument(item.startup_id, 'agreement_letter', sig);
      onSigned();
    } catch {
      setError('Failed to submit signature.');
    } finally {
      setSigning(false);
    }
  };

  return (
    <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="font-semibold text-foreground">{item.startup_name}</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Innovator signed: {item.innovator_signed ? '✓' : '—'} &nbsp;|&nbsp;
            Advisor signed: {item.advisor_signed ? '✓' : '—'} &nbsp;|&nbsp;
            VP signed: {item.vp_signed ? '✓' : '—'}
          </p>
        </div>
        {item.pdf_file_path && blobUrl && (
          <a href={getAgreementPdfUrl(item.startup_id)} target="_blank" rel="noreferrer"
            className="flex items-center gap-1.5 px-3 py-1.5 border border-border rounded-xl text-xs font-medium hover:bg-secondary transition">
            ↗ Open PDF
          </a>
        )}
      </div>

      {item.pdf_file_path && (
        blobUrl
          ? <iframe src={blobUrl} title="Agreement Letter" className="w-full rounded-xl border border-border" style={{ height: '480px' }} />
          : <div className="flex items-center justify-center h-24 text-xs text-muted-foreground gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Loading PDF…</div>
      )}

      {error && <p className="text-xs text-red-500">{error}</p>}
      {signing ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin" /> Saving signature…
        </div>
      ) : (
        <ScrollToSign
          documentContent={<AgreementLetterTemplate data={item.form_data} />}
          signerLabel="Sign as UIL Directorate"
          existingSignature={item.uil_signature_data}
          onSign={handleSign}
          disabled={item.uil_signed}
        />
      )}
    </div>
  );
}

function AgreementsView() {
  const [items, setItems] = useState<(IncubationDocument & { startup_name: string; startup_id: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    getPendingAgreementLetters()
      .then(setItems)
      .catch(() => setError('Failed to load pending agreements.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-foreground">Agreement Letters — Pending UIL Signature</h2>
        <p className="text-sm text-muted-foreground mt-1">Scroll through each agreement letter fully before signing.</p>
      </div>
      {error && <p className="text-xs text-red-500">{error}</p>}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      ) : items.length === 0 ? (
        <div className="bg-card border border-border rounded-2xl p-8 text-center">
          <CheckCircle2 className="w-8 h-8 text-green-500 mx-auto mb-3" />
          <p className="text-sm font-medium text-foreground">All caught up</p>
          <p className="text-xs text-muted-foreground mt-1">No agreement letters pending your signature.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {items.map(item => <AgreementCard key={item.id} item={item} onSigned={load} />)}
        </div>
      )}
    </motion.div>
  );
}

function AwardLettersView() {
  const [items, setItems] = useState<(AwardLetter & { startup_name: string; startup_id: string; innovator_name: string })[]>([]);
  const [loading, setLoading] = useState(true);
  const [blobUrls, setBlobUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    getAllAwardLetters()
      .then(setItems)
      .catch(() => { })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const urls: Record<string, string> = {};
    const fetchAll = async () => {
      for (const item of items) {
        try {
          urls[item.startup_id] = await fetchPdfBlobUrl(`/incubation/documents/${item.startup_id}/award-letter/pdf`);
        } catch { /* skip */ }
      }
      setBlobUrls(urls);
    };
    if (items.length > 0) fetchAll();
    return () => { Object.values(urls).forEach(u => URL.revokeObjectURL(u)); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-foreground">Issued Award Letters</h2>
        <p className="text-sm text-muted-foreground mt-1">All award letters issued after agreement execution.</p>
      </div>
      {loading ? (
        <div className="flex items-center justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>
      ) : items.length === 0 ? (
        <div className="bg-card border border-border rounded-2xl p-8 text-center">
          <p className="text-sm text-muted-foreground">No award letters have been issued yet.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {items.map(item => (
            <div key={item.id} className="bg-card border border-border rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-semibold text-foreground">{item.startup_name}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Innovator: {item.innovator_name} &nbsp;·&nbsp;
                    Issued by: {item.issued_by_name} &nbsp;·&nbsp;
                    {new Date(item.issued_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </p>
                </div>
                <button
                  onClick={async () => {
                    try {
                      const url = await fetchPdfBlobUrl(`/incubation/documents/${item.startup_id}/award-letter/pdf`);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `award_letter_${item.startup_name.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
                      a.click();
                      URL.revokeObjectURL(url);
                    } catch { /* ignore */ }
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 border border-border rounded-xl text-xs font-medium hover:bg-secondary transition">
                  Download PDF
                </button>
              </div>
              {blobUrls[item.startup_id]
                ? <iframe src={blobUrls[item.startup_id]} title="Award Letter" className="w-full rounded-xl border border-border" style={{ height: '480px' }} />
                : <div className="flex items-center justify-center h-24 text-xs text-muted-foreground gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Loading PDF…</div>
              }
            </div>
          ))}
        </div>
      )}
    </motion.div>
  );
}

export function UILDashboard() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'overview';

  const firstName = user?.name?.split(' ')[0] || 'UIL Manager';

  return (
    <div className="space-y-6">
      {activeTab === 'overview' && <OverviewView userName={firstName} />}
      {activeTab === 'budgets' && <BudgetsView />}
      {activeTab === 'partners' && <PartnersView />}
      {activeTab === 'introductions' && <IntroductionsView />}
      {activeTab === 'agreements' && <AgreementsView />}
      {activeTab === 'award-letters' && <AwardLettersView />}
      {!['overview', 'budgets', 'partners', 'introductions', 'agreements', 'award-letters'].includes(activeTab) && (
        <OverviewView userName={firstName} />
      )}
    </div>
  );
}
