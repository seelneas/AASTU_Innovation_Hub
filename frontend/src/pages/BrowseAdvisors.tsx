import { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Search, Briefcase, Building2, Linkedin, Users,
  CheckCircle2, Clock, XCircle, Send, X, Loader2, MessageSquare,
  AlertTriangle, HelpCircle
} from 'lucide-react';
import {
  listAvailableAdvisors, requestConnection, getMyConnections,
  getAdvisorOffers, respondToAdvisorOffer,
  requestCoordinatorHelp, getMyAssignmentRequest,
} from '@/services/advisorService';
import type { AssignmentRequest } from '@/services/advisorService';
import type { AdvisorProfile, AdvisorConnection } from '@/types';
import { cn } from '@/lib/utils';

const statusConfig = {
  pending: { label: 'Request Sent', color: 'bg-amber-100 text-amber-700', icon: Clock },
  accepted: { label: 'Connected', color: 'bg-green-100 text-green-700', icon: CheckCircle2 },
  declined: { label: 'Declined', color: 'bg-red-100 text-red-700', icon: XCircle },
};

export function BrowseAdvisors() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [advisors, setAdvisors] = useState<AdvisorProfile[]>([]);
  const [connections, setConnections] = useState<AdvisorConnection[]>([]);
  const [offers, setOffers] = useState<AdvisorConnection[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [connectModal, setConnectModal] = useState<AdvisorProfile | null>(null);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [responding, setResponding] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'browse' | 'my-connections' | 'offers'>(
    searchParams.get('tab') === 'offers' ? 'offers' : 'browse'
  );

  // Coordinator help request state
  const [assignmentRequest, setAssignmentRequest] = useState<AssignmentRequest | null>(null);
  const [helpModal, setHelpModal] = useState(false);
  const [helpMessage, setHelpMessage] = useState('');
  const [sendingHelp, setSendingHelp] = useState(false);
  const [helpError, setHelpError] = useState('');

  useEffect(() => {
    Promise.all([listAvailableAdvisors(), getMyConnections(), getAdvisorOffers(), getMyAssignmentRequest()])
      .then(([a, c, o, r]) => { setAdvisors(a); setConnections(c); setOffers(o); setAssignmentRequest(r); })
      .finally(() => setLoading(false));
  }, []);

  const declinedCount = connections.filter(c => c.status === 'declined').length;
  const hasAccepted = connections.some(c => c.status === 'accepted');

  const handleRequestHelp = async () => {
    setSendingHelp(true);
    setHelpError('');
    try {
      const req = await requestCoordinatorHelp(helpMessage || undefined);
      setAssignmentRequest(req);
      setHelpModal(false);
      setHelpMessage('');
    } catch (e: unknown) {
      setHelpError((e as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message || 'Failed to send request.');
    } finally {
      setSendingHelp(false);
    }
  };

  const handleRespondOffer = async (id: string, status: 'accepted' | 'declined') => {
    setResponding(id);
    try {
      const updated = await respondToAdvisorOffer(id, status);
      setOffers(prev => prev.map(o => o.id === id ? { ...o, ...updated } : o));
    } finally {
      setResponding(null);
    }
  };

  const getConnectionStatus = (advisorId: string) =>
    connections.find(c => c.advisor_id === advisorId);

  const filtered = advisors.filter(a =>
    !search ||
    a.full_name?.toLowerCase().includes(search.toLowerCase()) ||
    a.institution?.toLowerCase().includes(search.toLowerCase()) ||
    a.expertise_areas?.some(e => e?.toLowerCase().includes(search.toLowerCase()))
  );

  const handleConnect = async () => {
    if (!connectModal) return;
    setSending(true);
    setError('');
    try {
      const conn = await requestConnection(connectModal.user_id, message);
      setConnections(prev => [...prev, conn]);
      setConnectModal(null);
      setMessage('');
    } catch (e: unknown) {
      setError((e as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message || 'Failed to send request.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-primary rounded-2xl p-6 text-primary-foreground relative overflow-hidden">
        <div className="absolute top-0 right-0 w-48 h-48 bg-white/10 rounded-full -mr-24 -mt-24" />
        <div className="relative z-10">
          <h1 className="text-2xl font-bold mb-1">Browse Advisors</h1>
          <p className="text-primary-foreground/80 text-sm">Find an advisor who matches your startup's needs and send a connection request.</p>
        </div>
      </div>

      {/* Coordinator help request banner */}
      {!loading && !hasAccepted && (
        <>
          {assignmentRequest?.status === 'pending' && (
            <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
              className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-200 rounded-2xl">
              <Clock className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-amber-800">Help request sent to coordinator</p>
                <p className="text-xs text-amber-600 mt-0.5">A coordinator will review your situation and assign an advisor. You'll be notified when it's resolved.</p>
              </div>
            </motion.div>
          )}

          {assignmentRequest?.status === 'dismissed' && (
            <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
              className="flex items-start gap-3 p-4 bg-secondary border border-border rounded-2xl">
              <HelpCircle className="w-5 h-5 text-muted-foreground shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-sm font-semibold text-foreground">Request reviewed by coordinator</p>
                <p className="text-xs text-muted-foreground mt-0.5">Please continue reaching out to advisors directly. You can submit a new request if needed.</p>
              </div>
              <button onClick={() => setHelpModal(true)}
                className="text-xs px-3 py-1.5 bg-primary text-primary-foreground rounded-lg font-semibold hover:opacity-90 transition shrink-0">
                Request Again
              </button>
            </motion.div>
          )}

          {!assignmentRequest && declinedCount >= 2 && (
            <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
              className="flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-2xl">
              <AlertTriangle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-sm font-semibold text-red-800">Having trouble finding an advisor?</p>
                <p className="text-xs text-red-600 mt-0.5">
                  You've been declined {declinedCount} time{declinedCount !== 1 ? 's' : ''}. You can ask the coordinator to step in and assign one for you.
                </p>
              </div>
              <button onClick={() => setHelpModal(true)}
                className="text-xs px-3 py-1.5 bg-red-600 text-white rounded-lg font-semibold hover:bg-red-700 transition shrink-0">
                Ask Coordinator
              </button>
            </motion.div>
          )}

          {!assignmentRequest && declinedCount > 0 && declinedCount < 2 && (
            <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-3 p-4 bg-secondary border border-border rounded-2xl">
              <HelpCircle className="w-4 h-4 text-muted-foreground shrink-0" />
              <p className="text-xs text-muted-foreground flex-1">
                If you keep getting rejected, you can request the coordinator to assign you an advisor after {2 - declinedCount} more declined request{2 - declinedCount !== 1 ? 's' : ''}.
              </p>
            </motion.div>
          )}
        </>
      )}

      {/* Tab switcher */}
      <div className="flex gap-1 bg-secondary/30 border border-border rounded-xl p-1 w-fit flex-wrap">
        {([
          ['browse', 'Browse Advisors'],
          ['my-connections', `My Connections (${connections.length})`],
          ['offers', offers.filter(o => o.status === 'pending').length > 0
            ? `Advisor Requests (${offers.filter(o => o.status === 'pending').length})`
            : 'Advisor Requests'],
        ] as const).map(([key, label]) => (
          <button key={key} onClick={() => setTab(key)}
            className={cn('px-4 py-1.5 rounded-lg text-sm font-semibold transition-colors relative',
              tab === key ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'
            )}>
            {label}
            {key === 'offers' && offers.filter(o => o.status === 'pending').length > 0 && (
              <span className="absolute -top-1 -right-1 w-2 h-2 bg-red-500 rounded-full animate-pulse" />
            )}
          </button>
        ))}
      </div>

      {tab === 'browse' && (
        <>
          {/* Search */}
          <div className="relative max-w-sm">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text" placeholder="Search by name, expertise, institution..."
              value={search} onChange={e => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 bg-card border border-border rounded-xl text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
            />
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-16 bg-card border border-border rounded-2xl">
              <Users className="w-10 h-10 text-muted-foreground/20 mx-auto mb-3" />
              <p className="text-muted-foreground font-medium text-sm">No advisors found.</p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filtered.map((advisor, i) => {
                const conn = getConnectionStatus(advisor.user_id);
                const StatusIcon = conn ? statusConfig[conn.status].icon : null;
                return (
                  <motion.div key={advisor.user_id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
                    className="bg-card border border-border rounded-2xl p-5 hover:shadow-lg hover:border-primary/30 hover:-translate-y-0.5 transition-all duration-200">
                    <div className="flex items-start justify-between mb-3">
                      <div className="w-11 h-11 bg-primary/10 rounded-xl flex items-center justify-center text-primary font-bold text-sm">
                        {advisor.full_name.slice(0, 2).toUpperCase()}
                      </div>
                      <span className={cn('text-[10px] px-2 py-0.5 rounded-full font-black uppercase',
                        advisor.is_available ? 'bg-green-100 text-green-700' : 'bg-secondary text-muted-foreground'
                      )}>
                        {advisor.is_available ? 'Available' : 'Unavailable'}
                      </span>
                    </div>

                    <h4 className="font-bold text-foreground mb-0.5">{advisor.full_name}</h4>
                    {advisor.institution && (
                      <div className="flex items-center gap-1 text-xs text-muted-foreground mb-2">
                        <Building2 className="w-3 h-3" /> {advisor.institution}
                      </div>
                    )}
                    {advisor.years_experience > 0 && (
                      <div className="flex items-center gap-1 text-xs text-muted-foreground mb-2">
                        <Briefcase className="w-3 h-3" /> {advisor.years_experience} years experience
                      </div>
                    )}

                    {advisor.expertise_areas?.length > 0 && (
                      <div className="flex flex-wrap gap-1 mb-3">
                        {advisor.expertise_areas.slice(0, 3).map(tag => (
                          <span key={tag} className="text-[10px] px-2 py-0.5 rounded-full bg-primary/10 text-primary font-medium">{tag}</span>
                        ))}
                      </div>
                    )}

                    {advisor.bio && (
                      <p className="text-xs text-muted-foreground leading-relaxed mb-3 line-clamp-2">{advisor.bio}</p>
                    )}

                    <div className="flex gap-2 mt-auto">
                      {advisor.linkedin_url && (
                        <a href={advisor.linkedin_url} target="_blank" rel="noopener noreferrer"
                          className="p-2 border border-border rounded-lg text-muted-foreground hover:text-primary hover:border-primary/30 transition">
                          <Linkedin className="w-3.5 h-3.5" />
                        </a>
                      )}
                      {conn ? (
                        <div className={cn('flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold', statusConfig[conn.status].color)}>
                          {StatusIcon && <StatusIcon className="w-3.5 h-3.5" />}
                          {statusConfig[conn.status].label}
                        </div>
                      ) : (
                        <button
                          onClick={() => { setConnectModal(advisor); setError(''); }}
                          disabled={!advisor.is_available}
                          className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-primary text-primary-foreground rounded-xl text-xs font-bold hover:opacity-90 transition disabled:opacity-40"
                        >
                          <Send className="w-3.5 h-3.5" /> Connect
                        </button>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </>
      )}

      {tab === 'my-connections' && (
        <div className="space-y-3">
          {connections.length === 0 ? (
            <div className="text-center py-16 bg-card border border-border rounded-2xl">
              <Users className="w-10 h-10 text-muted-foreground/20 mx-auto mb-3" />
              <p className="text-muted-foreground font-medium text-sm">No connection requests sent yet.</p>
            </div>
          ) : (
            connections.map((conn, i) => {
              const cfg = statusConfig[conn.status];
              const Icon = cfg.icon;
              return (
                <motion.div key={conn.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
                  className="bg-card border border-border rounded-2xl p-5 flex items-center gap-4">
                  <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center text-primary font-bold text-sm flex-shrink-0">
                    {(conn.advisor_name || 'AD').slice(0, 2).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-foreground truncate">{conn.advisor_name}</p>
                    <p className="text-xs text-muted-foreground">{conn.advisor_email}</p>
                    {conn.message && <p className="text-xs text-muted-foreground mt-1 italic">"{conn.message}"</p>}
                  </div>
                  {conn.status === 'accepted' ? (
                    <button
                      onClick={() => navigate(`/messages?u=${conn.advisor_id}`)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary text-primary-foreground rounded-xl text-xs font-bold hover:bg-primary/90 transition flex-shrink-0"
                    >
                      <MessageSquare className="w-3.5 h-3.5" /> Message
                    </button>
                  ) : (
                    <span className={cn('inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black uppercase flex-shrink-0', cfg.color)}>
                      <Icon className="w-3 h-3" /> {cfg.label}
                    </span>
                  )}
                </motion.div>
              );
            })
          )}
        </div>
      )}

      {tab === 'offers' && (
        <div className="space-y-4">
          {(() => {
            const pending = offers.filter(o => o.status === 'pending');
            const past = offers.filter(o => o.status !== 'pending');
            return (
              <>
                {pending.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-sm font-bold text-foreground uppercase tracking-wide">Pending Requests ({pending.length})</h3>
                    {pending.map((offer, i) => (
                      <motion.div key={offer.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
                        className="bg-card border border-border rounded-2xl p-5">
                        <div className="flex items-start gap-4">
                          <div className="w-11 h-11 bg-primary/10 rounded-xl flex items-center justify-center text-primary font-bold text-sm flex-shrink-0">
                            {(offer.advisor_name || 'AD').slice(0, 2).toUpperCase()}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-bold text-foreground">{offer.advisor_name}</p>
                            <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-0.5">
                              {offer.institution && (
                                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                                  <Building2 className="w-3 h-3" /> {offer.institution}
                                </span>
                              )}
                              {(offer.years_experience ?? 0) > 0 && (
                                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                                  <Briefcase className="w-3 h-3" /> {offer.years_experience} yrs exp
                                </span>
                              )}
                            </div>
                            {offer.expertise_areas && offer.expertise_areas.length > 0 && (
                              <div className="flex flex-wrap gap-1 mt-2">
                                {offer.expertise_areas.slice(0, 3).map(tag => (
                                  <span key={tag} className="text-[10px] px-2 py-0.5 rounded-full bg-primary/10 text-primary font-medium">{tag}</span>
                                ))}
                              </div>
                            )}
                            {offer.bio && (
                              <p className="mt-2 text-xs text-muted-foreground line-clamp-2">{offer.bio}</p>
                            )}
                            {offer.message && (
                              <div className="mt-2 p-3 bg-secondary/30 rounded-xl text-xs text-muted-foreground italic">
                                "{offer.message}"
                              </div>
                            )}
                          </div>
                          <div className="flex flex-col gap-2 flex-shrink-0">
                            <button
                              onClick={() => handleRespondOffer(offer.id, 'accepted')}
                              disabled={responding === offer.id}
                              className="flex items-center gap-1 px-3 py-2 bg-green-100 text-green-700 rounded-xl text-xs font-bold hover:bg-green-600 hover:text-white transition disabled:opacity-40">
                              {responding === offer.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />} Accept
                            </button>
                            <button
                              onClick={() => handleRespondOffer(offer.id, 'declined')}
                              disabled={responding === offer.id}
                              className="flex items-center gap-1 px-3 py-2 bg-red-100 text-red-700 rounded-xl text-xs font-bold hover:bg-red-600 hover:text-white transition disabled:opacity-40">
                              <XCircle className="w-3.5 h-3.5" /> Decline
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                )}

                {past.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-wide">Past Requests</h3>
                    {past.map(offer => {
                      const cfg = statusConfig[offer.status];
                      const Icon = cfg.icon;
                      return (
                        <div key={offer.id} className="bg-card border border-border rounded-2xl p-4 flex items-center gap-4">
                          <div className="w-9 h-9 bg-secondary rounded-xl flex items-center justify-center text-muted-foreground font-bold text-xs flex-shrink-0">
                            {(offer.advisor_name || 'AD').slice(0, 2).toUpperCase()}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-foreground truncate">{offer.advisor_name}</p>
                            <p className="text-xs text-muted-foreground">{offer.advisor_email}</p>
                          </div>
                          <span className={cn('inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black uppercase flex-shrink-0', cfg.color)}>
                            <Icon className="w-3 h-3" /> {cfg.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {offers.length === 0 && (
                  <div className="text-center py-16 bg-card border border-border rounded-2xl">
                    <Users className="w-10 h-10 text-muted-foreground/20 mx-auto mb-3" />
                    <p className="text-muted-foreground font-medium text-sm">No advisor requests yet.</p>
                    <p className="text-xs text-muted-foreground mt-1">When an advisor requests to join your project, it will appear here.</p>
                  </div>
                )}
              </>
            );
          })()}
        </div>
      )}

      {/* Coordinator help request modal */}
      {helpModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setHelpModal(false)} />
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
            className="relative z-10 w-full max-w-md bg-card border border-border rounded-2xl shadow-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-bold text-foreground">Request Coordinator Help</h3>
                <p className="text-xs text-muted-foreground mt-0.5">The coordinator will review your situation and assign an advisor.</p>
              </div>
              <button onClick={() => setHelpModal(false)} className="p-1.5 hover:bg-secondary rounded-lg transition">
                <X className="w-4 h-4 text-muted-foreground" />
              </button>
            </div>

            {declinedCount > 0 && (
              <div className="mb-4 p-3 bg-red-50 border border-red-100 rounded-xl">
                <p className="text-xs text-red-700 font-medium">
                  You've been declined by {declinedCount} advisor{declinedCount !== 1 ? 's' : ''}. This will be included in your request.
                </p>
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">Message to Coordinator (optional)</label>
                <textarea value={helpMessage} onChange={e => setHelpMessage(e.target.value)} rows={4}
                  placeholder="Describe your startup's needs or any specific advisor expertise you're looking for..."
                  className="w-full px-4 py-2.5 border border-border rounded-xl text-sm text-foreground bg-background placeholder:text-muted-foreground/50 focus:border-primary focus:ring-2 focus:ring-primary/20 transition resize-none"
                />
              </div>
              {helpError && <p className="text-xs text-red-500">{helpError}</p>}
            </div>
            <div className="flex gap-3 mt-5">
              <button onClick={() => setHelpModal(false)}
                className="flex-1 py-2.5 border border-border rounded-xl text-sm font-medium hover:bg-secondary transition">
                Cancel
              </button>
              <button onClick={handleRequestHelp} disabled={sendingHelp}
                className="flex-1 py-2.5 bg-primary text-primary-foreground rounded-xl text-sm font-bold hover:opacity-90 transition disabled:opacity-40 flex items-center justify-center gap-2">
                {sendingHelp ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                Send Request
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Connect modal */}
      {connectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setConnectModal(null)} />
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
            className="relative z-10 w-full max-w-md bg-card border border-border rounded-2xl shadow-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-foreground">Connect with {connectModal.full_name}</h3>
              <button onClick={() => setConnectModal(null)} className="p-1.5 hover:bg-secondary rounded-lg transition">
                <X className="w-4 h-4 text-muted-foreground" />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">Introduction Message (optional)</label>
                <textarea value={message} onChange={e => setMessage(e.target.value)} rows={4}
                  placeholder="Briefly describe your startup and why you'd like to connect..."
                  className="w-full px-4 py-2.5 border border-border rounded-xl text-sm text-foreground bg-background placeholder:text-muted-foreground/50 focus:border-primary focus:ring-2 focus:ring-primary/20 transition resize-none"
                />
              </div>
              {error && <p className="text-xs text-red-500">{error}</p>}
            </div>
            <div className="flex gap-3 mt-5">
              <button onClick={() => setConnectModal(null)}
                className="flex-1 py-2.5 border border-border rounded-xl text-sm font-medium hover:bg-secondary transition">
                Cancel
              </button>
              <button onClick={handleConnect} disabled={sending}
                className="flex-1 py-2.5 bg-primary text-primary-foreground rounded-xl text-sm font-bold hover:opacity-90 transition disabled:opacity-40 flex items-center justify-center gap-2">
                {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} Send Request
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
