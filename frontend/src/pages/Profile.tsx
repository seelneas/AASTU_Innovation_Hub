import { useState } from 'react';
import { motion } from 'framer-motion';
import { User, Mail, Phone, Building2, GraduationCap, ShieldCheck, CheckCircle2, AlertCircle } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { userService } from '@/services/userService';
import { cn } from '@/lib/utils';

const ROLE_LABELS: Record<string, string> = {
  innovator: 'Student / Innovator',
  mentor: 'Mentor',
  coordinator: 'Coordinator',
  advisor: 'Advisor',
  uil: 'UIL Officer',
  vp: 'Vice President',
  president: 'President',
};

function ReadOnlyField({ label, value, icon: Icon }: { label: string; value?: string; icon: React.ElementType }) {
  return (
    <div>
      <label className="block text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1.5">
        {label}
      </label>
      <div className="flex items-center gap-2.5 px-4 py-2.5 bg-secondary/50 border border-border rounded-lg text-sm text-foreground">
        <Icon className="w-4 h-4 text-muted-foreground shrink-0" />
        <span>{value || <span className="text-muted-foreground italic">Not set</span>}</span>
      </div>
    </div>
  );
}

export function Profile() {
  const { user, refreshUser } = useAuth();
  const [editMode, setEditMode] = useState(false);
  const [form, setForm] = useState({ name: user?.name || '', phone: user?.phone || '' });
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const handleEdit = () => {
    setForm({ name: user?.name || '', phone: user?.phone || '' });
    setFeedback(null);
    setEditMode(true);
  };

  const handleCancel = () => {
    setForm({ name: user?.name || '', phone: user?.phone || '' });
    setFeedback(null);
    setEditMode(false);
  };

  const handleSave = async () => {
    if (!form.name.trim()) {
      setFeedback({ type: 'error', message: 'Full name cannot be empty.' });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      await userService.updateMe({ full_name: form.name.trim(), phone: form.phone.trim() || undefined });
      await refreshUser();
      setFeedback({ type: 'success', message: 'Profile updated successfully.' });
      setEditMode(false);
    } catch {
      setFeedback({ type: 'error', message: 'Failed to save changes. Please try again.' });
    } finally {
      setSaving(false);
    }
  };

  const initials = user?.name
    ? user.name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()
    : '?';

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <h2 className="text-2xl font-bold text-foreground">Profile</h2>

      {/* Header Card */}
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

      {/* Personal Information */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="bg-card rounded-xl border border-border p-6"
      >
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-semibold text-foreground">Personal Information</h3>
          {!editMode && (
            <button onClick={handleEdit} className="text-sm text-primary hover:underline font-medium">
              Edit
            </button>
          )}
        </div>

        {feedback && (
          <div className={cn(
            'flex items-center gap-2 px-4 py-3 rounded-lg text-sm mb-4',
            feedback.type === 'success'
              ? 'bg-green-500/10 text-green-700 dark:text-green-400 border border-green-500/20'
              : 'bg-red-500/10 text-red-700 dark:text-red-400 border border-red-500/20'
          )}>
            {feedback.type === 'success'
              ? <CheckCircle2 className="w-4 h-4 shrink-0" />
              : <AlertCircle className="w-4 h-4 shrink-0" />}
            {feedback.message}
          </div>
        )}

        <div className="grid sm:grid-cols-2 gap-4">
          {/* Editable: Full Name */}
          <div>
            <label className="block text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1.5">
              Full Name
            </label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input
                value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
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

          {/* Read-only: Email */}
          <ReadOnlyField label="Email" value={user?.email} icon={Mail} />

          {/* Editable: Phone */}
          <div>
            <label className="block text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1.5">
              Phone
            </label>
            <div className="relative">
              <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input
                value={form.phone}
                onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
                disabled={!editMode}
                placeholder={editMode ? 'Enter phone number' : undefined}
                className={cn(
                  'w-full pl-9 pr-4 py-2.5 border border-border rounded-lg text-sm transition-colors',
                  editMode
                    ? 'bg-card focus:outline-none focus:ring-2 focus:ring-primary'
                    : 'bg-secondary/50 text-foreground cursor-default'
                )}
              />
            </div>
          </div>

          {/* Read-only: College */}
          <ReadOnlyField label="College" value={user?.college} icon={Building2} />

          {/* Read-only: Department */}
          <ReadOnlyField label="Department" value={user?.department} icon={GraduationCap} />
        </div>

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
    </div>
  );
}
