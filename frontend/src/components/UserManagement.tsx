import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus, Search, UserPlus, Mail, Phone, Building2, ShieldCheck,
  X, Loader2, Edit2, CheckCircle2, AlertTriangle, Ban, Clock, Copy, KeyRound
} from 'lucide-react';
import { userService } from '@/services/userService';
import type { User, UserRole } from '@/types';
import { useToast } from '@/hooks/useToast';
import { cn } from '@/lib/utils';

// ── Status helpers ────────────────────────────────────────────────────────────

type UserStatus = 'active' | 'inactive' | 'pending_verification' | 'needs_password_change';

function getUserStatus(u: User): UserStatus {
  if (!u.isActive) return 'inactive';
  if (!u.isVerified) return 'pending_verification';
  if (u.mustChangePassword) return 'needs_password_change';
  return 'active';
}

const STATUS_CONFIG: Record<UserStatus, { label: string; icon: React.ElementType; cls: string; dot: string }> = {
  active:                  { label: 'Active',               icon: CheckCircle2,   cls: 'text-green-600',  dot: 'bg-green-500' },
  inactive:                { label: 'Inactive',             icon: Ban,            cls: 'text-red-500',    dot: 'bg-red-500' },
  pending_verification:    { label: 'Pending Verification', icon: Clock,          cls: 'text-amber-600',  dot: 'bg-amber-500' },
  needs_password_change:   { label: 'Needs Password Reset', icon: AlertTriangle,  cls: 'text-orange-500', dot: 'bg-orange-400' },
};

/*
  Status transition rules:
  ─────────────────────────────────────────────────────────────────
  pending_verification  → active           : user completes OTP flow (system only)
  active                → inactive         : coordinator deactivates account
  inactive              → active           : coordinator reactivates account
  active                → needs_password_change : coordinator resets password
  needs_password_change → active           : user logs in and sets a new password (system only)
  ─────────────────────────────────────────────────────────────────
  Coordinator can manually trigger: deactivate / reactivate / reset password.
*/

const ROLE_LABELS: Record<UserRole, string> = {
  innovator: 'Innovator', mentor: 'Mentor', coordinator: 'Coordinator',
  advisor: 'Advisor', uil: 'UIL Manager', vp: 'Vice President', president: 'President',
  investor: 'Investor',
};

const ROLE_COLORS: Record<UserRole, string> = {
  innovator:   'bg-blue-100 text-blue-700',
  mentor:      'bg-amber-100 text-amber-700',
  coordinator: 'bg-primary/10 text-primary',
  advisor:     'bg-purple-100 text-purple-700',
  uil:         'bg-orange-100 text-orange-700',
  vp:          'bg-red-100 text-red-700',
  president:   'bg-indigo-100 text-indigo-700',
  investor:    'bg-green-100 text-green-700',
};

const ALL_ROLES: { value: UserRole; label: string }[] = [
  { value: 'innovator',   label: 'Innovator' },
  { value: 'mentor',      label: 'Mentor' },
  { value: 'coordinator', label: 'Coordinator' },
  { value: 'advisor',     label: 'Advisor' },
  { value: 'uil',         label: 'UIL Manager' },
  { value: 'vp',          label: 'Vice President' },
  { value: 'president',   label: 'President' },
];

// Roles the coordinator can create (innovators self-register, coordinators are seeded)
const CREATABLE_ROLES: { value: UserRole; label: string }[] = [
  { value: 'mentor',    label: 'Mentor' },
  { value: 'advisor',   label: 'Advisor' },
  { value: 'uil',       label: 'UIL Manager' },
  { value: 'vp',        label: 'Vice President' },
  { value: 'president', label: 'President' },
];

// ── Create modal ──────────────────────────────────────────────────────────────

function CreateUserModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [form, setForm] = useState({ name: '', email: '', role: 'mentor' as UserRole, department: '', phone: '' });
  const [submitting, setSubmitting] = useState(false);
  const [tempPassword, setTempPassword] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const { addToast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await userService.createUser({ ...form, college: 'AASTU' });
      setTempPassword(res.temporaryPassword ?? null);
      onCreated();
    } catch (err: any) {
      addToast('error', err.response?.data?.error?.message || 'Failed to create user');
    } finally {
      setSubmitting(false);
    }
  };

  const copyPassword = () => {
    if (tempPassword) {
      navigator.clipboard.writeText(tempPassword);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (tempPassword) {
    return (
      <ModalShell title="Account Created" subtitle="Share the temporary password with the user" icon={<KeyRound className="w-5 h-5 text-white" />} onClose={onClose}>
        <div className="p-6 space-y-4">
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-800">
            The user must change this password on first login.
          </div>
          <div className="flex items-center gap-2">
            <code className="flex-1 bg-muted rounded-md px-4 py-3 text-sm font-mono tracking-wider border border-border">
              {tempPassword}
            </code>
            <button type="button" onClick={copyPassword}
              className="flex items-center gap-1.5 px-3 py-2 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors">
              <Copy className="w-4 h-4" />
              {copied ? 'Copied!' : 'Copy'}
            </button>
          </div>
          <button type="button" onClick={onClose}
            className="w-full py-2 rounded-md border border-border text-sm font-medium hover:bg-muted transition-colors">
            Done
          </button>
        </div>
      </ModalShell>
    );
  }

  return (
    <ModalShell title="Create User Account" subtitle="Coordinator creates accounts for staff roles. Innovators self-register." icon={<UserPlus className="w-5 h-5 text-white" />} onClose={onClose}>
      <form onSubmit={handleSubmit} className="p-6 space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <Field className="col-span-2" label="Full Name">
            <input required value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              className={inputCls} placeholder="e.g. Dr. Abebe Tadesse" />
          </Field>
          <Field label="Email Address">
            <div className="relative">
              <Mail className={iconCls} />
              <input required type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                className={cn(inputCls, 'pl-10')} placeholder="user@aastu.edu.et" />
            </div>
          </Field>
          <Field label="Phone Number">
            <div className="relative">
              <Phone className={iconCls} />
              <input value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
                className={cn(inputCls, 'pl-10')} placeholder="+251..." />
            </div>
          </Field>
          <Field label="User Role">
            <div className="relative">
              <ShieldCheck className={iconCls} />
              <select value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value as UserRole }))}
                className={cn(inputCls, 'pl-10 appearance-none')}>
                {CREATABLE_ROLES.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
              </select>
            </div>
          </Field>
          <Field label="Department">
            <div className="relative">
              <Building2 className={iconCls} />
              <input value={form.department} onChange={e => setForm(f => ({ ...f, department: e.target.value }))}
                className={cn(inputCls, 'pl-10')} placeholder="e.g. Electrical Eng." />
            </div>
          </Field>
        </div>
        <p className="text-xs text-muted-foreground">A secure temporary password will be generated automatically.</p>
        <ModalActions onCancel={onClose} submitLabel="Create Account" submitting={submitting} />
      </form>
    </ModalShell>
  );
}

// ── Edit modal ────────────────────────────────────────────────────────────────

function EditUserModal({ user, onClose, onUpdated }: { user: User; onClose: () => void; onUpdated: () => void }) {
  const [form, setForm] = useState({
    name: user.name,
    role: user.role,
    college: user.college || '',
    department: user.department || '',
    phone: user.phone || '',
    isActive: user.isActive ?? true,
    resetPassword: false,
    password: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const { addToast } = useToast();
  const status = getUserStatus(user);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await userService.updateUser(user.id, form);
      addToast('success', `${form.name} updated successfully.`);
      onUpdated();
      onClose();
    } catch (err: any) {
      addToast('error', err.response?.data?.error?.message || 'Failed to update user');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell title="Edit User" subtitle={user.email} icon={<Edit2 className="w-5 h-5 text-white" />} onClose={onClose}>
      <form onSubmit={handleSubmit} className="p-6 space-y-4">

        {/* Current status banner */}
        <div className={cn('flex items-center gap-2 px-3 py-2 rounded-lg text-sm', statusBannerCls(status))}>
          {(() => { const Ic = STATUS_CONFIG[status].icon; return <Ic className="w-4 h-4 shrink-0" />; })()}
          <span className="font-medium">Current status: {STATUS_CONFIG[status].label}</span>
          {status === 'pending_verification' && <span className="text-xs opacity-70 ml-1">— awaiting OTP completion</span>}
          {status === 'needs_password_change' && <span className="text-xs opacity-70 ml-1">— password reset pending</span>}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Field className="col-span-2" label="Full Name">
            <input required value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              className={inputCls} />
          </Field>
          <Field label="Role">
            <div className="relative">
              <ShieldCheck className={iconCls} />
              <select value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value as UserRole }))}
                className={cn(inputCls, 'pl-10 appearance-none')}>
                {ALL_ROLES.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
              </select>
            </div>
          </Field>
          <Field label="Phone">
            <div className="relative">
              <Phone className={iconCls} />
              <input value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
                className={cn(inputCls, 'pl-10')} placeholder="+251..." />
            </div>
          </Field>
          <Field className="col-span-2" label="Department">
            <div className="relative">
              <Building2 className={iconCls} />
              <input value={form.department} onChange={e => setForm(f => ({ ...f, department: e.target.value }))}
                className={cn(inputCls, 'pl-10')} placeholder="e.g. Electrical Eng." />
            </div>
          </Field>
        </div>

        {/* Account actions */}
        <div className="space-y-3 pt-2 border-t border-border">
          <p className="text-xs font-semibold text-muted-foreground uppercase">Account Actions</p>

          <label className="flex items-center gap-3 cursor-pointer">
            <div className={cn('relative w-10 h-5 rounded-full transition-colors shrink-0', form.isActive ? 'bg-green-500' : 'bg-muted')}
              onClick={() => setForm(f => ({ ...f, isActive: !f.isActive }))}>
              <div className={cn('absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform', form.isActive ? 'left-5' : 'left-0.5')} />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">{form.isActive ? 'Account Active' : 'Account Inactive'}</p>
              <p className="text-xs text-muted-foreground">{form.isActive ? 'User can log in normally' : 'User is blocked from logging in'}</p>
            </div>
          </label>

          <label className="flex items-center gap-3 cursor-pointer">
            <input type="checkbox" checked={form.resetPassword} onChange={e => setForm(f => ({ ...f, resetPassword: e.target.checked }))}
              className="w-4 h-4 rounded border-border accent-primary" />
            <div>
              <p className="text-sm font-medium text-foreground">Reset Password</p>
              <p className="text-xs text-muted-foreground">Sets a new temporary password — user must change on next login</p>
            </div>
          </label>

          {form.resetPassword && (
            <Field label="New Temporary Password">
              <input type="password" value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                className={inputCls} placeholder="Leave empty → AASTU_Temporary_123!" />
            </Field>
          )}
        </div>

        <ModalActions onCancel={onClose} submitLabel="Save Changes" submitting={submitting} />
      </form>
    </ModalShell>
  );
}

// ── Shared UI primitives ──────────────────────────────────────────────────────

const inputCls = 'w-full px-4 py-2.5 bg-background border border-border rounded-lg text-sm focus:ring-2 focus:ring-primary transition-all';
const iconCls = 'absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none';

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1.5 ml-1">{label}</label>
      {children}
    </div>
  );
}

function ModalActions({ onCancel, submitLabel, submitting }: { onCancel: () => void; submitLabel: string; submitting: boolean }) {
  return (
    <div className="flex gap-3 pt-4 border-t border-border">
      <button type="button" onClick={onCancel}
        className="flex-1 px-4 py-2.5 border border-border rounded-lg text-sm font-medium hover:bg-muted transition-all">
        Cancel
      </button>
      <button type="submit" disabled={submitting}
        className="flex-[2] px-4 py-2.5 bg-primary text-white rounded-lg text-sm font-bold hover:bg-primary/90 transition-all flex items-center justify-center gap-2 shadow-lg shadow-primary/20">
        {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
        {submitLabel}
      </button>
    </div>
  );
}

function ModalShell({ title, subtitle, icon, onClose, children }: { title: string; subtitle: string; icon: React.ReactNode; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
        className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={onClose} />
      <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }}
        className="relative w-full max-w-lg bg-card border border-border rounded-2xl shadow-xl overflow-hidden max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b border-border bg-secondary/30 sticky top-0 z-10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center shrink-0">{icon}</div>
            <div>
              <h3 className="text-lg font-bold text-foreground">{title}</h3>
              <p className="text-xs text-muted-foreground truncate max-w-[260px]">{subtitle}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-muted rounded-full transition-colors shrink-0">
            <X className="w-5 h-5 text-muted-foreground" />
          </button>
        </div>
        {children}
      </motion.div>
    </div>
  );
}

function statusBannerCls(status: UserStatus): string {
  switch (status) {
    case 'active':               return 'bg-green-50 text-green-700 border border-green-200';
    case 'inactive':             return 'bg-red-50 text-red-700 border border-red-200';
    case 'pending_verification': return 'bg-amber-50 text-amber-700 border border-amber-200';
    case 'needs_password_change':return 'bg-orange-50 text-orange-700 border border-orange-200';
  }
}

// ── Main component ────────────────────────────────────────────────────────────

export function UserManagement() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [editUser, setEditUser] = useState<User | null>(null);
  const { addToast } = useToast();

  const loadUsers = async () => {
    try {
      setLoading(true);
      setUsers(await userService.getAllUsers());
    } catch {
      addToast('error', 'Failed to load users');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadUsers(); }, []);

  const filtered = users.filter(u =>
    u.name.toLowerCase().includes(search.toLowerCase()) ||
    u.email.toLowerCase().includes(search.toLowerCase()) ||
    u.role.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="relative flex-1 w-full max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search by name, email or role…"
            className="w-full pl-10 pr-4 py-2.5 border border-border rounded-lg text-sm focus:ring-2 focus:ring-primary bg-card" />
        </div>
        <button onClick={() => setShowCreate(true)}
          className="px-4 py-2.5 bg-primary text-white rounded-lg hover:bg-primary/90 transition-all flex items-center gap-2 text-sm font-medium whitespace-nowrap">
          <UserPlus className="w-4 h-4" /> Add New User
        </button>
      </div>

      {/* Status legend */}
      <div className="flex flex-wrap gap-3">
        {(Object.entries(STATUS_CONFIG) as [UserStatus, typeof STATUS_CONFIG[UserStatus]][]).map(([key, cfg]) => (
          <div key={key} className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <div className={cn('w-2 h-2 rounded-full', cfg.dot)} />
            {cfg.label}
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="bg-card rounded-xl border border-border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-secondary/50 border-b border-border">
              <tr>
                {['User', 'Role', 'Organization', 'Status', 'Last Login', 'Actions'].map(h => (
                  <th key={h} className="text-left px-6 py-4 text-xs font-semibold text-muted-foreground uppercase whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center">
                    <Loader2 className="w-8 h-8 text-primary animate-spin mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">Loading users…</p>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-sm text-muted-foreground">No users found.</td>
                </tr>
              ) : filtered.map(u => {
                const status = getUserStatus(u);
                const cfg = STATUS_CONFIG[status];
                const Ic = cfg.icon;
                return (
                  <tr key={u.id} className="hover:bg-secondary/30 transition-colors">
                    {/* User */}
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-sm shrink-0">
                          {u.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <p className="text-sm font-medium text-foreground">{u.name}</p>
                          <p className="text-xs text-muted-foreground">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    {/* Role */}
                    <td className="px-6 py-4">
                      <span className={cn('px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider', ROLE_COLORS[u.role])}>
                        {ROLE_LABELS[u.role]}
                      </span>
                    </td>
                    {/* Organization */}
                    <td className="px-6 py-4">
                      <p className="text-xs font-medium text-foreground">{u.college || '—'}</p>
                      <p className="text-[10px] text-muted-foreground">{u.department || '—'}</p>
                    </td>
                    {/* Status */}
                    <td className="px-6 py-4">
                      <div className={cn('flex items-center gap-1.5 text-xs font-medium', cfg.cls)}>
                        <div className={cn('w-1.5 h-1.5 rounded-full shrink-0', cfg.dot)} />
                        <Ic className="w-3.5 h-3.5" />
                        {cfg.label}
                      </div>
                    </td>
                    {/* Last Login */}
                    <td className="px-6 py-4 text-xs text-muted-foreground whitespace-nowrap">
                      {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleDateString('en-ET', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Never'}
                    </td>
                    {/* Actions */}
                    <td className="px-6 py-4">
                      <button onClick={() => setEditUser(u)}
                        className="flex items-center gap-1.5 text-xs text-primary font-medium hover:underline">
                        <Edit2 className="w-3.5 h-3.5" /> Edit
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modals */}
      <AnimatePresence>
        {showCreate && <CreateUserModal onClose={() => setShowCreate(false)} onCreated={loadUsers} />}
        {editUser   && <EditUserModal   user={editUser} onClose={() => setEditUser(null)} onUpdated={loadUsers} />}
      </AnimatePresence>
    </div>
  );
}
