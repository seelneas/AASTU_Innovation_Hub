import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X, Loader2, CheckCircle2, XCircle, User, Building2,
  GraduationCap, Trophy, Briefcase, DollarSign, Clock, FileText,
  ChevronRight, Mail,
} from 'lucide-react';
import { getStartupProfile, approveGrant, type StartupProfile } from '@/services/grantService';
import type { GrantRequest, GrantStatus } from '@/types';
import { cn } from '@/lib/utils';

// ── Constants ─────────────────────────────────────────────────────────────────

const STAGE_LABELS: Record<number, string> = {
  0: 'Idea Submission', 1: 'Innovation Assessment', 2: 'Prototype / MVP',
  3: 'Competition', 4: 'Incubation', 5: 'Graduation',
};

const STAGE_COLORS: Record<number, string> = {
  0: 'bg-gray-100 text-gray-700', 1: 'bg-blue-100 text-blue-700',
  2: 'bg-purple-100 text-purple-700', 3: 'bg-amber-100 text-amber-700',
  4: 'bg-orange-100 text-orange-700', 5: 'bg-emerald-100 text-emerald-700',
};

const STATUS_LABELS: Record<string, string> = {
  submitted: 'Submitted', under_review: 'Under Review', approved: 'Approved',
  prototyping: 'Prototyping', competition_ready: 'Competition Ready',
  competition_winner: 'Competition Winner', incubating: 'Incubating', graduated: 'Graduated',
};

const GRANT_STATUS_LABELS: Record<GrantStatus, string> = {
  pending: 'Pending', pending_uil: 'Pending UIL', pending_vp: 'Pending VP',
  approved: 'Approved', rejected: 'Rejected',
  awaiting_evidence: 'Awaiting Evidence', evidence_pending: 'Evidence Review',
  evidence_approved: 'Complete',
};

const GRANT_STATUS_COLORS: Record<GrantStatus, string> = {
  pending: 'bg-gray-100 text-gray-600',
  pending_uil: 'bg-blue-100 text-blue-700',
  pending_vp: 'bg-purple-100 text-purple-700',
  approved: 'bg-green-100 text-green-700',
  rejected: 'bg-red-100 text-red-700',
  awaiting_evidence: 'bg-amber-100 text-amber-700',
  evidence_pending: 'bg-teal-100 text-teal-700',
  evidence_approved: 'bg-emerald-100 text-emerald-800',
};

const fmt = (n: number | null | undefined) =>
  n != null ? Number(n).toLocaleString() : '—';

// ── Sub-components ────────────────────────────────────────────────────────────

function InfoRow({ label, value, className }: { label: string; value: React.ReactNode; className?: string }) {
  return (
    <div className={cn('space-y-0.5', className)}>
      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
      <div className="text-sm font-medium text-foreground">{value ?? '—'}</div>
    </div>
  );
}

// ── Props ─────────────────────────────────────────────────────────────────────

interface GrantReviewModalProps {
  grant: GrantRequest;
  onClose: () => void;
  onDecision: (id: string, status: 'approved' | 'rejected') => void;
  /** Only show approve/reject when grant is pending for this role's queue */
  canDecide: boolean;
}

// ── Component ─────────────────────────────────────────────────────────────────

export function GrantReviewModal({ grant, onClose, onDecision, canDecide }: GrantReviewModalProps) {
  const [profile, setProfile] = useState<StartupProfile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [notes, setNotes] = useState('');
  const [acting, setActing] = useState<'approved' | 'rejected' | null>(null);

  useEffect(() => {
    getStartupProfile(grant.startup_id)
      .then(setProfile)
      .catch(() => setProfile(null))
      .finally(() => setLoadingProfile(false));
  }, [grant.startup_id]);

  const handleDecision = async (status: 'approved' | 'rejected') => {
    setActing(status);
    try {
      await approveGrant(grant.id, status, notes || undefined);
      onDecision(grant.id, status);
      onClose();
    } finally {
      setActing(null);
    }
  };

  const grantRemaining = profile
    ? (profile.grant_total ?? 500000) - (profile.grant_used ?? 0)
    : null;

  const budgetBreakdown = grant.budget_breakdown as Record<string, unknown> | null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0.96, y: 8 }}
          animate={{ scale: 1, y: 0 }}
          exit={{ scale: 0.96, y: 8 }}
          transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          onClick={e => e.stopPropagation()}
          className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto"
        >
          {/* Header */}
          <div className="sticky top-0 z-10 bg-card border-b border-border px-6 py-4 flex items-center justify-between rounded-t-2xl">
            <div>
              <h2 className="text-lg font-bold text-foreground">{grant.startup_name ?? 'Startup'}</h2>
              <p className="text-xs text-muted-foreground">Budget Request Review</p>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-secondary text-muted-foreground transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-6 space-y-6">
            {/* ── Startup Profile ── */}
            <section>
              <h3 className="text-xs font-black uppercase tracking-widest text-muted-foreground mb-3 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5" /> Startup Profile
              </h3>

              {loadingProfile ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                </div>
              ) : profile ? (
                <div className="bg-secondary/30 border border-border rounded-xl p-4 space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                      <Briefcase className="w-5 h-5 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-foreground">{profile.name}</p>
                      <p className="text-sm text-muted-foreground">{profile.founder_name}</p>
                      {profile.email && (
                        <a href={`mailto:${profile.email}`} className="text-xs text-primary flex items-center gap-1 mt-0.5 hover:underline">
                          <Mail className="w-3 h-3" /> {profile.email}
                        </a>
                      )}
                    </div>
                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <span className={cn('px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wide', STAGE_COLORS[profile.pipeline_stage])}>
                        Stage {profile.pipeline_stage} — {STAGE_LABELS[profile.pipeline_stage]}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-secondary text-muted-foreground">
                        {STATUS_LABELS[profile.pipeline_status] ?? profile.pipeline_status}
                      </span>
                      {profile.is_competition_winner && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-yellow-100 text-yellow-700 flex items-center gap-1">
                          <Trophy className="w-2.5 h-2.5" /> Competition Winner
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {profile.department && (
                      <InfoRow label="Department" value={
                        <span className="flex items-center gap-1"><Building2 className="w-3.5 h-3.5 text-muted-foreground" />{profile.department}</span>
                      } />
                    )}
                    {profile.advisor_name && (
                      <InfoRow label="Advisor" value={
                        <span className="flex items-center gap-1"><GraduationCap className="w-3.5 h-3.5 text-muted-foreground" />{profile.advisor_name}</span>
                      } />
                    )}
                    <InfoRow label="Member Since" value={new Date(profile.created_at).toLocaleDateString()} />
                    {profile.budget_requested != null && (
                      <InfoRow label="Total Budget Requested" value={`${fmt(profile.budget_requested)} ETB`} />
                    )}
                    {profile.budget_approved != null && (
                      <InfoRow label="Total Budget Approved" value={`${fmt(profile.budget_approved)} ETB`} />
                    )}
                    {profile.profit_share_total > 0 && (
                      <InfoRow label="Profit Share" value={`${fmt(profile.profit_share_total)} ETB`} />
                    )}
                  </div>

                  {profile.notes && (
                    <p className="text-xs text-muted-foreground bg-secondary rounded-lg p-3 italic border border-border">
                      "{profile.notes}"
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground text-center py-4">Could not load startup profile.</p>
              )}
            </section>

            {/* ── Grant Balance ── */}
            {profile && (
              <section>
                <h3 className="text-xs font-black uppercase tracking-widest text-muted-foreground mb-3 flex items-center gap-1.5">
                  <DollarSign className="w-3.5 h-3.5" /> Grant Balance
                </h3>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { label: 'Total Allocation', val: profile.grant_total ?? 500000, color: 'text-foreground' },
                    { label: 'Already Used', val: profile.grant_used ?? 0, color: 'text-amber-600' },
                    { label: 'Remaining', val: grantRemaining ?? 0, color: grantRemaining != null && grantRemaining < grant.amount ? 'text-red-600' : 'text-green-600' },
                  ].map(item => (
                    <div key={item.label} className="bg-secondary/30 border border-border rounded-xl p-3 text-center">
                      <p className={cn('text-lg font-bold', item.color)}>{fmt(item.val)}</p>
                      <p className="text-[10px] text-muted-foreground mt-0.5">{item.label} (ETB)</p>
                    </div>
                  ))}
                </div>
                {grantRemaining != null && grantRemaining < grant.amount && (
                  <p className="mt-2 text-xs text-red-600 flex items-center gap-1 font-medium">
                    <XCircle className="w-3.5 h-3.5" />
                    Requested amount exceeds remaining balance by {fmt(grant.amount - grantRemaining)} ETB
                  </p>
                )}
              </section>
            )}

            {/* ── Current Request ── */}
            <section>
              <h3 className="text-xs font-black uppercase tracking-widest text-muted-foreground mb-3 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5" /> This Budget Request
              </h3>
              <div className="bg-primary/5 border border-primary/20 rounded-xl p-4 space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold mb-1">Purpose</p>
                    <p className="text-sm font-medium text-foreground">{grant.purpose}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold mb-1">Amount</p>
                    <p className="text-xl font-black text-primary">{fmt(grant.amount)} ETB</p>
                  </div>
                </div>

                <div className="flex items-center gap-4 text-xs text-muted-foreground pt-1 border-t border-border/60">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    Submitted {new Date(grant.created_at).toLocaleDateString()}
                  </span>
                  {grant.requested_by_name && (
                    <span className="flex items-center gap-1">
                      <User className="w-3 h-3" /> {grant.requested_by_name}
                    </span>
                  )}
                  <span className={cn('ml-auto px-2 py-0.5 rounded-full text-[10px] font-black uppercase', GRANT_STATUS_COLORS[grant.status])}>
                    {GRANT_STATUS_LABELS[grant.status]}
                  </span>
                </div>

                {budgetBreakdown && Object.keys(budgetBreakdown).length > 0 && (
                  <div className="pt-2 border-t border-border/60">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Budget Breakdown</p>
                    <div className="space-y-1">
                      {Object.entries(budgetBreakdown).map(([key, val]) => (
                        <div key={key} className="flex justify-between text-xs">
                          <span className="text-muted-foreground capitalize">{key.replace(/_/g, ' ')}</span>
                          <span className="font-medium text-foreground">{String(val)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {grant.approver_notes && (
                  <div className="pt-2 border-t border-border/60">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">Previous Reviewer Notes</p>
                    <p className="text-xs text-muted-foreground italic">"{grant.approver_notes}"</p>
                  </div>
                )}
              </div>
            </section>

            {/* ── Past Grant History ── */}
            {profile && profile.grant_history.filter(h => h.id !== grant.id).length > 0 && (
              <section>
                <h3 className="text-xs font-black uppercase tracking-widest text-muted-foreground mb-3 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" /> Past Grant Requests
                </h3>
                <div className="space-y-1.5">
                  {profile.grant_history.filter(h => h.id !== grant.id).slice(0, 5).map(h => (
                    <div key={h.id} className="flex items-center justify-between bg-secondary/30 border border-border rounded-lg px-3 py-2.5 text-sm">
                      <div className="flex items-center gap-2 min-w-0">
                        <ChevronRight className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                        <span className="text-foreground truncate max-w-[220px]">{h.purpose}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-semibold text-foreground">{fmt(h.amount)} ETB</span>
                        <span className={cn('px-2 py-0.5 rounded-full text-[10px] font-black uppercase', GRANT_STATUS_COLORS[h.status as GrantStatus] ?? 'bg-gray-100 text-gray-600')}>
                          {GRANT_STATUS_LABELS[h.status as GrantStatus] ?? h.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* ── Decision ── */}
            {canDecide && (
              <section className="border-t border-border pt-5">
                <h3 className="text-xs font-black uppercase tracking-widest text-muted-foreground mb-3">Your Decision</h3>
                <textarea
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  placeholder="Add a note (optional) — visible to the startup and coordinator..."
                  rows={3}
                  className="w-full px-3 py-2.5 text-sm bg-background border border-border rounded-xl resize-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition placeholder:text-muted-foreground/50 text-foreground"
                />
                <div className="flex gap-3 mt-3">
                  <button
                    onClick={() => handleDecision('approved')}
                    disabled={acting !== null}
                    className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-primary text-primary-foreground rounded-xl text-sm font-bold hover:opacity-90 transition disabled:opacity-40"
                  >
                    {acting === 'approved' ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                    Approve — {fmt(grant.amount)} ETB
                  </button>
                  <button
                    onClick={() => handleDecision('rejected')}
                    disabled={acting !== null}
                    className="flex-1 flex items-center justify-center gap-2 py-2.5 border border-red-200 text-red-600 rounded-xl text-sm font-bold hover:bg-red-50 transition disabled:opacity-40"
                  >
                    {acting === 'rejected' ? <Loader2 className="w-4 h-4 animate-spin" /> : <XCircle className="w-4 h-4" />}
                    Reject
                  </button>
                </div>
              </section>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
