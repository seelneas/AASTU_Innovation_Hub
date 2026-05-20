import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import {
  ShieldCheck, Search, Loader2,
  ArrowUpDown, CheckCircle2, Ban,
} from 'lucide-react';
import { userService } from '@/services/userService';
import { useToast } from '@/hooks/useToast';
import { useAuth } from '@/context/AuthContext';
import type { User, UserRole, AuditLog } from '@/types';
import { cn } from '@/lib/utils';

// ── Role config ───────────────────────────────────────────────────────────────

const ROLE_LABELS: Record<UserRole, string> = {
  innovator: 'Innovator', mentor: 'Mentor', coordinator: 'Coordinator',
  advisor: 'Advisor', uil: 'UIL Manager', vp: 'Vice President',
  president: 'President', superadmin: 'Super Admin',
};

const ROLE_COLORS: Record<UserRole, string> = {
  innovator:   'bg-blue-100 text-blue-700',
  mentor:      'bg-amber-100 text-amber-700',
  coordinator: 'bg-primary/10 text-primary',
  advisor:     'bg-purple-100 text-purple-700',
  uil:         'bg-orange-100 text-orange-700',
  vp:          'bg-red-100 text-red-700',
  president:   'bg-indigo-100 text-indigo-700',
  superadmin:  'bg-rose-100 text-rose-700',
};

const ALL_ROLES: UserRole[] = [
  'innovator', 'mentor', 'coordinator', 'advisor', 'uil', 'vp', 'president', 'superadmin'
];

// ── Role Assignment Modal ─────────────────────────────────────────────────────

function RoleModal({
  target,
  onClose,
  onDone,
}: {
  target: User;
  onClose: () => void;
  onDone: () => void;
}) {
  const [selected, setSelected] = useState<UserRole>(target.role);
  const [saving, setSaving] = useState(false);
  const { addToast } = useToast();

  const handleSave = async () => {
    if (selected === target.role) { onClose(); return; }
    setSaving(true);
    try {
      await userService.changeUserRole(target.id, selected);
      addToast('success', `${target.name}'s role changed to ${ROLE_LABELS[selected]}. Their session has been revoked — they must log in again.`);
      onDone();
      onClose();
    } catch (err: any) {
      addToast('error', err.response?.data?.error?.message || 'Role change failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-sm bg-card border border-border rounded-2xl shadow-xl overflow-hidden">
        <div className="p-6 border-b border-border bg-rose-50/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-600 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="text-base font-bold text-foreground">Assign Role</h3>
              <p className="text-xs text-muted-foreground truncate max-w-[220px]">{target.name} — {target.email}</p>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-3">
          <p className="text-xs text-muted-foreground">
            Changing this role will immediately revoke the user's active session. They will need to log in again to receive their new permissions.
          </p>

          <div className="grid grid-cols-2 gap-2 pt-1">
            {ALL_ROLES.map(role => (
              <button
                key={role}
                onClick={() => setSelected(role)}
                className={cn(
                  'px-3 py-2 rounded-lg text-xs font-semibold border transition-all text-left',
                  selected === role
                    ? 'border-rose-500 bg-rose-50 text-rose-700 shadow-sm'
                    : 'border-border text-muted-foreground hover:border-primary/40 hover:text-foreground'
                )}
              >
                {ROLE_LABELS[role]}
                {target.role === role && (
                  <span className="ml-1 text-[10px] opacity-60">(current)</span>
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="flex gap-3 px-6 pb-6">
          <button onClick={onClose} className="flex-1 px-4 py-2.5 border border-border rounded-lg text-sm font-medium hover:bg-muted transition-all">
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving || selected === target.role}
            className="flex-[2] px-4 py-2.5 bg-rose-600 text-white rounded-lg text-sm font-bold hover:bg-rose-700 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
            Confirm Change
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Users Tab ─────────────────────────────────────────────────────────────────

function UsersTab({ onAssignRole }: { onAssignRole: (u: User) => void }) {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const { addToast } = useToast();

  useEffect(() => {
    userService.getAdminUsers()
      .then(setUsers)
      .catch(() => addToast('error', 'Failed to load users'))
      .finally(() => setLoading(false));
  }, []);

  const filtered = users.filter(u =>
    u.name.toLowerCase().includes(search.toLowerCase()) ||
    u.email.toLowerCase().includes(search.toLowerCase()) ||
    u.role.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search by name, email or role…"
          className="w-full pl-10 pr-4 py-2.5 border border-border rounded-lg text-sm focus:ring-2 focus:ring-primary bg-card"
        />
      </div>

      <div className="bg-card rounded-xl border border-border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-secondary/50 border-b border-border">
              <tr>
                {['User', 'Role', 'Department', 'Status', 'Actions'].map(h => (
                  <th key={h} className="text-left px-6 py-4 text-xs font-semibold text-muted-foreground uppercase whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr><td colSpan={5} className="px-6 py-12 text-center">
                  <Loader2 className="w-7 h-7 text-primary animate-spin mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">Loading users…</p>
                </td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={5} className="px-6 py-12 text-center text-sm text-muted-foreground">No users found.</td></tr>
              ) : filtered.map(u => (
                <tr key={u.id} className="hover:bg-secondary/30 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-xs shrink-0">
                        {u.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-foreground">{u.name}</p>
                        <p className="text-xs text-muted-foreground">{u.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={cn('px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider', ROLE_COLORS[u.role])}>
                      {ROLE_LABELS[u.role]}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-xs text-muted-foreground">{u.department || '—'}</td>
                  <td className="px-6 py-4">
                    {u.isActive
                      ? <span className="flex items-center gap-1 text-xs text-green-600"><CheckCircle2 className="w-3.5 h-3.5" />Active</span>
                      : <span className="flex items-center gap-1 text-xs text-red-500"><Ban className="w-3.5 h-3.5" />Inactive</span>
                    }
                  </td>
                  <td className="px-6 py-4">
                    <button
                      onClick={() => onAssignRole(u)}
                      className="flex items-center gap-1.5 text-xs text-rose-600 font-medium hover:underline"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" /> Assign Role
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ── Audit Log Tab ─────────────────────────────────────────────────────────────

function AuditTab() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const LIMIT = 25;
  const { addToast } = useToast();

  const load = (p: number) => {
    setLoading(true);
    userService.getAuditLogs({ page: p, limit: LIMIT })
      .then(res => { setLogs(res.data); setTotal(res.meta.total); })
      .catch(() => addToast('error', 'Failed to load audit logs'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(page); }, [page]);

  const totalPages = Math.ceil(total / LIMIT);

  return (
    <div className="space-y-4">
      <div className="bg-card rounded-xl border border-border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-secondary/50 border-b border-border">
              <tr>
                {['When', 'Actor', 'Action', 'Target', 'Change', 'IP'].map(h => (
                  <th key={h} className="text-left px-5 py-4 text-xs font-semibold text-muted-foreground uppercase whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr><td colSpan={6} className="px-6 py-12 text-center">
                  <Loader2 className="w-7 h-7 text-primary animate-spin mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">Loading audit logs…</p>
                </td></tr>
              ) : logs.length === 0 ? (
                <tr><td colSpan={6} className="px-6 py-12 text-center text-sm text-muted-foreground">No audit logs yet.</td></tr>
              ) : logs.map(log => (
                <tr key={log.id} className="hover:bg-secondary/30 transition-colors">
                  <td className="px-5 py-3 text-xs text-muted-foreground whitespace-nowrap">
                    {new Date(log.created_at).toLocaleString('en-ET', { dateStyle: 'medium', timeStyle: 'short' })}
                  </td>
                  <td className="px-5 py-3">
                    <p className="text-xs font-medium text-foreground">{log.actor_name}</p>
                    <p className="text-[10px] text-muted-foreground">{log.actor_email}</p>
                  </td>
                  <td className="px-5 py-3">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 uppercase tracking-wider">
                      {log.action.replace(/_/g, ' ')}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    {log.target_name ? (
                      <>
                        <p className="text-xs font-medium text-foreground">{log.target_name}</p>
                        <p className="text-[10px] text-muted-foreground">{log.target_email}</p>
                      </>
                    ) : <span className="text-xs text-muted-foreground">—</span>}
                  </td>
                  <td className="px-5 py-3 text-xs">
                    {log.old_value?.role && log.new_value?.role ? (
                      <span className="flex items-center gap-1 text-muted-foreground">
                        <span className="text-red-500 font-mono">{String(log.old_value.role)}</span>
                        <ArrowUpDown className="w-3 h-3" />
                        <span className="text-green-600 font-mono">{String(log.new_value.role)}</span>
                      </span>
                    ) : <span className="text-muted-foreground">—</span>}
                  </td>
                  <td className="px-5 py-3 text-[10px] text-muted-foreground font-mono">{log.ip_address || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between px-5 py-3 border-t border-border">
            <p className="text-xs text-muted-foreground">{total} total entries</p>
            <div className="flex gap-2">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                className="px-3 py-1 text-xs border border-border rounded-md disabled:opacity-40 hover:bg-muted transition-colors">
                Previous
              </button>
              <span className="px-3 py-1 text-xs text-muted-foreground">Page {page} of {totalPages}</span>
              <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
                className="px-3 py-1 text-xs border border-border rounded-md disabled:opacity-40 hover:bg-muted transition-colors">
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Main Dashboard ────────────────────────────────────────────────────────────

export function AdminDashboard() {
  const location = useLocation();
  const { user } = useAuth();
  const [roleTarget, setRoleTarget] = useState<User | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const section = new URLSearchParams(location.search).get('tab') || 'users';

  const headings: Record<string, { title: string; subtitle: string }> = {
    users: { title: 'User Management', subtitle: 'View all users and assign roles.' },
    audit: { title: 'Audit Log',       subtitle: 'Full history of every role change made by admins.' },
  };
  const { title, subtitle } = headings[section] ?? headings.users;

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-foreground">{title}</h1>
        <p className="text-sm text-muted-foreground mt-1">
          {subtitle}{' '}
          <span className="text-muted-foreground/60">Logged in as <span className="font-medium text-foreground">{user?.name}</span>.</span>
        </p>
      </div>

      {section !== 'audit' && (
        <UsersTab key={reloadKey} onAssignRole={setRoleTarget} />
      )}
      {section === 'audit' && <AuditTab />}

      {/* Role assignment modal */}
      {roleTarget && (
        <RoleModal
          target={roleTarget}
          onClose={() => setRoleTarget(null)}
          onDone={() => setReloadKey(k => k + 1)}
        />
      )}
    </div>
  );
}
