import { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Building2, Users, CheckCircle2, Clock, XCircle,
  FileText, Loader2, MessageSquare, ChevronRight
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { InlineNotifications } from '@/components/InlineNotifications';
import { IncubationDocumentForm } from '@/components/IncubationDocumentForm';
import { getAdvisorStartups, getIncomingConnections, respondConnection } from '@/services/advisorService';
import { getDocuments, getAwardLetter, getAwardLetterPdfUrl, fetchPdfBlobUrl } from '@/services/incubationDocService';
import type { AdvisorConnection, IncubationDocument, AwardLetter } from '@/types';
import { cn } from '@/lib/utils';

const connStatusConfig = {
  pending: { label: 'Pending', color: 'bg-amber-100 text-amber-700', icon: Clock },
  accepted: { label: 'Accepted', color: 'bg-green-100 text-green-700', icon: CheckCircle2 },
  declined: { label: 'Declined', color: 'bg-red-100 text-red-700', icon: XCircle },
};

// ── Overview ──────────────────────────────────────────────────────────────────

function OverviewView({ userName, startupCount, pendingConnections }: {
  userName: string; startupCount: number; pendingConnections: number;
}) {
  const metrics = [
    { label: 'Connected Startups', val: startupCount, icon: Building2, bg: 'bg-blue-500/10', color: 'text-blue-500' },
    { label: 'Pending Requests', val: pendingConnections, icon: Clock, bg: 'bg-amber-500/10', color: 'text-amber-500', alert: pendingConnections > 0 },
    { label: 'Documents to Review', val: 0, icon: FileText, bg: 'bg-purple-500/10', color: 'text-purple-500' },
    { label: 'Active Connections', val: startupCount, icon: Users, bg: 'bg-green-500/10', color: 'text-green-500' },
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="bg-primary rounded-2xl p-8 text-primary-foreground shadow-lg shadow-primary/20 relative overflow-hidden group">
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -mr-32 -mt-32 transition-transform duration-700 group-hover:scale-110" />
        <div className="relative z-10">
          <h1 className="text-3xl font-bold mb-2">Hello, {userName}!</h1>
          <p className="text-primary-foreground/80 max-w-md">
            {pendingConnections > 0
              ? `You have ${pendingConnections} pending connection request${pendingConnections === 1 ? '' : 's'}.`
              : startupCount > 0
                ? `You are advising ${startupCount} startup${startupCount === 1 ? '' : 's'}.`
                : 'No active connections yet. Check your connection requests.'}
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
                <span className="text-3xl font-bold text-foreground">{m.val}</span>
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
              <Users className="text-primary" size={20} /> Quick Links
            </h3>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: 'View Connections', href: '?tab=connections', icon: Users },
              { label: 'My Startups', href: '?tab=startups', icon: Building2 },
              { label: 'Documents', href: '?tab=documents', icon: FileText },
              { label: 'Edit Profile', href: '/dashboard/advisor/profile', icon: MessageSquare },
            ].map(link => (
              <Link key={link.label} to={link.href}
                className="flex items-center gap-3 p-4 bg-secondary/20 border border-border rounded-xl hover:border-primary/30 hover:bg-primary/5 transition-all group">
                <link.icon className="w-5 h-5 text-primary" />
                <span className="text-sm font-medium text-foreground">{link.label}</span>
                <ChevronRight className="w-4 h-4 text-muted-foreground ml-auto group-hover:text-primary transition" />
              </Link>
            ))}
          </div>
        </div>
        <InlineNotifications />
      </div>
    </div>
  );
}

// ── Connections (incoming requests) ──────────────────────────────────────────

function ConnectionsView() {
  const [connections, setConnections] = useState<AdvisorConnection[]>([]);
  const [loading, setLoading] = useState(true);
  const [responding, setResponding] = useState<string | null>(null);

  useEffect(() => {
    getIncomingConnections().then(setConnections).finally(() => setLoading(false));
  }, []);

  const handleRespond = async (id: string, status: 'accepted' | 'declined') => {
    setResponding(id);
    try {
      const updated = await respondConnection(id, status);
      setConnections(prev => prev.map(c => c.id === id ? { ...c, ...updated } : c));
    } finally {
      setResponding(null);
    }
  };

  if (loading) return <div className="flex items-center justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;

  const pending = connections.filter(c => c.status === 'pending');
  const responded = connections.filter(c => c.status !== 'pending');

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      {pending.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-foreground uppercase tracking-wide">Pending Requests ({pending.length})</h3>
          {pending.map((conn, i) => (
            <motion.div key={conn.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
              className="bg-card border border-border rounded-2xl p-5">
              <div className="flex items-start gap-4">
                <div className="w-11 h-11 bg-primary/10 rounded-xl flex items-center justify-center text-primary font-bold text-sm flex-shrink-0">
                  {(conn.innovator_name || 'IN').slice(0, 2).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-foreground">{conn.innovator_name}</p>
                  <p className="text-xs text-muted-foreground">{conn.startup_name} · {conn.startup_department}</p>
                  {conn.message && (
                    <div className="mt-2 p-3 bg-secondary/30 rounded-xl text-xs text-muted-foreground italic">
                      "{conn.message}"
                    </div>
                  )}
                </div>
                <div className="flex gap-2 flex-shrink-0">
                  <button onClick={() => handleRespond(conn.id, 'accepted')} disabled={responding === conn.id}
                    className="flex items-center gap-1 px-3 py-2 bg-green-100 text-green-700 rounded-xl text-xs font-bold hover:bg-green-600 hover:text-white transition disabled:opacity-40">
                    {responding === conn.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />} Accept
                  </button>
                  <button onClick={() => handleRespond(conn.id, 'declined')} disabled={responding === conn.id}
                    className="flex items-center gap-1 px-3 py-2 bg-red-100 text-red-700 rounded-xl text-xs font-bold hover:bg-red-600 hover:text-white transition disabled:opacity-40">
                    <XCircle className="w-3.5 h-3.5" /> Decline
                  </button>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {responded.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-wide">Past Requests</h3>
          {responded.map((conn) => {
            const cfg = connStatusConfig[conn.status];
            const Icon = cfg.icon;
            return (
              <div key={conn.id} className="bg-card border border-border rounded-2xl p-4 flex items-center gap-4">
                <div className="w-9 h-9 bg-secondary rounded-xl flex items-center justify-center text-muted-foreground font-bold text-xs flex-shrink-0">
                  {(conn.innovator_name || 'IN').slice(0, 2).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">{conn.innovator_name}</p>
                  <p className="text-xs text-muted-foreground">{conn.startup_name}</p>
                </div>
                <span className={cn('inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase', cfg.color)}>
                  <Icon className="w-3 h-3" /> {cfg.label}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {connections.length === 0 && (
        <div className="text-center py-20 bg-card border border-border rounded-2xl">
          <Users className="w-10 h-10 text-muted-foreground/20 mx-auto mb-3" />
          <p className="text-muted-foreground font-medium text-sm">No connection requests yet.</p>
        </div>
      )}
    </motion.div>
  );
}

// ── Startups ──────────────────────────────────────────────────────────────────

function StartupsView({ onSelectStartup }: { onSelectStartup: (id: string) => void }) {
  const [startups, setStartups] = useState<{ startup_id: string; startup_name: string; department: string; pipeline_stage: number; pipeline_status: string; innovator_name: string; }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getAdvisorStartups().then(setStartups).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="flex items-center justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;

  if (startups.length === 0) {
    return (
      <div className="text-center py-20 bg-card border border-border rounded-2xl">
        <Building2 className="w-10 h-10 text-muted-foreground/20 mx-auto mb-3" />
        <p className="text-muted-foreground font-medium text-sm">No accepted connections yet.</p>
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid md:grid-cols-2 gap-4">
      {startups.map((s, i) => (
        <motion.div key={s.startup_id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }}
          className="bg-card border border-border rounded-2xl p-5 hover:shadow-lg hover:border-primary/30 hover:-translate-y-0.5 transition-all duration-200">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-11 h-11 bg-primary/10 rounded-xl flex items-center justify-center text-primary font-bold text-sm">
              {s.startup_name.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <p className="font-bold text-foreground">{s.startup_name}</p>
              <p className="text-xs text-muted-foreground">{s.department} · Stage {s.pipeline_stage}</p>
            </div>
          </div>
          <p className="text-xs text-muted-foreground mb-4">Founder: {s.innovator_name}</p>
          <button onClick={() => onSelectStartup(s.startup_id)}
            className="w-full py-2 text-xs text-primary border border-primary rounded-xl hover:bg-primary/10 transition-colors font-medium flex items-center justify-center gap-1">
            <FileText className="w-3.5 h-3.5" /> View Documents
          </button>
        </motion.div>
      ))}
    </motion.div>
  );
}

// ── Documents ─────────────────────────────────────────────────────────────────

function DocumentsView() {
  const [searchParams] = useSearchParams();
  const [startups, setStartups] = useState<{ startup_id: string; startup_name: string }[]>([]);
  const [selectedStartup, setSelectedStartup] = useState<string | null>(null);
  const [docs, setDocs] = useState<IncubationDocument[]>([]);
  const [awardLetter, setAwardLetter] = useState<AwardLetter | null>(null);
  const [awardBlobUrl, setAwardBlobUrl] = useState<string | null>(null);
  const [loadingDocs, setLoadingDocs] = useState(false);

  useEffect(() => {
    getAdvisorStartups().then(setStartups);
  }, []);

  const loadDocs = async (startupId: string) => {
    setSelectedStartup(startupId);
    setAwardLetter(null);
    setAwardBlobUrl(null);
    setLoadingDocs(true);
    try {
      const d = await getDocuments(startupId);
      setDocs(d);
      getAwardLetter(startupId)
        .then(al => {
          setAwardLetter(al);
          fetchPdfBlobUrl(`/incubation/documents/${startupId}/award-letter/pdf`)
            .then(url => setAwardBlobUrl(url))
            .catch(() => {});
        })
        .catch(() => {});
    } finally {
      setLoadingDocs(false);
    }
  };

  // Auto-select startup when navigated here from the Startups tab
  useEffect(() => {
    const startupId = searchParams.get('startup');
    if (startupId && !selectedStartup) {
      loadDocs(startupId);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    return () => { if (awardBlobUrl) URL.revokeObjectURL(awardBlobUrl); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [awardBlobUrl]);

  if (!selectedStartup) {
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-3">
        <p className="text-sm text-muted-foreground">Select a startup to view and sign their incubation documents.</p>
        {startups.length === 0 ? (
          <div className="text-center py-16 bg-card border border-border rounded-2xl">
            <FileText className="w-10 h-10 text-muted-foreground/20 mx-auto mb-3" />
            <p className="text-muted-foreground font-medium text-sm">No accepted connections.</p>
          </div>
        ) : (
          startups.map((s, i) => (
            <motion.button key={s.startup_id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
              onClick={() => loadDocs(s.startup_id)}
              className="w-full flex items-center gap-4 p-4 bg-card border border-border rounded-2xl hover:border-primary/30 hover:bg-primary/5 transition-all text-left">
              <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center text-primary font-bold text-sm">
                {s.startup_name.slice(0, 2).toUpperCase()}
              </div>
              <span className="font-medium text-foreground">{s.startup_name}</span>
              <ChevronRight className="w-4 h-4 text-muted-foreground ml-auto" />
            </motion.button>
          ))
        )}
      </motion.div>
    );
  }

  if (loadingDocs) return <div className="flex items-center justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;

  return (
    <div className="space-y-4">
      <button onClick={() => {
        setSelectedStartup(null);
        window.history.replaceState({}, '', '?tab=documents');
      }}
        className="text-sm text-primary hover:underline flex items-center gap-1 font-medium">
        ← Back to startups
      </button>
      <IncubationDocumentForm
        startupId={selectedStartup}
        documents={docs}
        onRefresh={() => loadDocs(selectedStartup)}
      />
      {awardLetter && (
        <div className="bg-card border border-green-200 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-semibold text-foreground">Award Letter</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Issued {new Date(awardLetter.issued_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                {awardLetter.issued_by_name && ` · By ${awardLetter.issued_by_name}`}
              </p>
            </div>
            <a href={getAwardLetterPdfUrl(selectedStartup)} target="_blank" rel="noreferrer"
              className="flex items-center gap-1.5 px-3 py-1.5 border border-border rounded-xl text-xs font-medium hover:bg-secondary transition">
              ↗ Open PDF
            </a>
          </div>
          {awardBlobUrl
            ? <iframe src={awardBlobUrl} title="Award Letter" className="w-full rounded-xl border border-border" style={{ height: '500px' }} />
            : <div className="flex items-center justify-center h-20 text-xs text-muted-foreground gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Loading PDF…</div>
          }
        </div>
      )}
    </div>
  );
}

// ── Root ──────────────────────────────────────────────────────────────────────

export function AdvisorDashboard() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'overview';
  const [startupCount, setStartupCount] = useState(0);
  const [pendingConnections, setPendingConnections] = useState(0);

  const firstName = user?.name?.split(' ')[0] || 'Advisor';

  useEffect(() => {
    Promise.all([
      getAdvisorStartups().then(s => setStartupCount(s.length)).catch(() => {}),
      getIncomingConnections().then(c => setPendingConnections(c.filter(x => x.status === 'pending').length)).catch(() => {}),
    ]);
  }, []);

  return (
    <div className="space-y-6">
      {activeTab === 'overview' && (
        <OverviewView userName={firstName} startupCount={startupCount} pendingConnections={pendingConnections} />
      )}
      {activeTab === 'connections' && <ConnectionsView />}
      {activeTab === 'startups' && (
        <StartupsView onSelectStartup={(id) => {
          window.history.pushState({}, '', `?tab=documents&startup=${id}`);
          window.dispatchEvent(new PopStateEvent('popstate'));
        }} />
      )}
      {activeTab === 'documents' && <DocumentsView />}
      {!['overview', 'connections', 'startups', 'documents'].includes(activeTab) && (
        <OverviewView userName={firstName} startupCount={startupCount} pendingConnections={pendingConnections} />
      )}
    </div>
  );
}
