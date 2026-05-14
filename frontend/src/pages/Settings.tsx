import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Bell, Palette, Lock, Globe, Eye, EyeOff, CheckCircle2, AlertCircle, Sun, Moon, Monitor } from 'lucide-react';
import { useTheme } from 'next-themes';
import { useAuth } from '@/context/AuthContext';
import { authService } from '@/services/authService';
import { cn } from '@/lib/utils';

// ─── Types ────────────────────────────────────────────────────────────────────

type NotifPrefs = {
  application_updates: boolean;
  status_changes: boolean;
  document_approvals: boolean;
  system_announcements: boolean;
};

const DEFAULT_NOTIF_PREFS: NotifPrefs = {
  application_updates: true,
  status_changes: true,
  document_approvals: true,
  system_announcements: true,
};

const NOTIF_LABELS: { key: keyof NotifPrefs; label: string; description: string }[] = [
  { key: 'application_updates', label: 'Application Updates', description: 'When your application is received or reviewed' },
  { key: 'status_changes', label: 'Status Changes', description: 'Approvals, rejections, and revision requests' },
  { key: 'document_approvals', label: 'Document Approvals', description: 'When uploaded documents are reviewed' },
  { key: 'system_announcements', label: 'System Announcements', description: 'Platform-wide notices and updates' },
];

const STORAGE_NOTIF_KEY = 'aastu_notif_prefs';
const STORAGE_LANG_KEY = 'aastu_language';

// ─── Sub-components ───────────────────────────────────────────────────────────

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-11 items-center rounded-full border-2 border-transparent transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary',
        checked ? 'bg-primary' : 'bg-secondary'
      )}
    >
      <span
        className={cn(
          'inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform',
          checked ? 'translate-x-5' : 'translate-x-1'
        )}
      />
    </button>
  );
}

function PasswordField({
  label,
  value,
  onChange,
  show,
  onToggleShow,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  show: boolean;
  onToggleShow: () => void;
  placeholder?: string;
}) {
  return (
    <div>
      <label className="block text-sm font-medium text-foreground mb-1.5">{label}</label>
      <div className="relative">
        <input
          type={show ? 'text' : 'password'}
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full px-4 py-2.5 pr-10 border border-border rounded-lg text-sm bg-card focus:outline-none focus:ring-2 focus:ring-primary transition-colors"
        />
        <button
          type="button"
          onClick={onToggleShow}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
        >
          {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export function Settings() {
  const { logout } = useAuth();
  const { theme, setTheme } = useTheme();

  const [activeTab, setActiveTab] = useState('appearance');

  // Password tab state
  const [passwords, setPasswords] = useState({ current: '', new: '', confirm: '' });
  const [show, setShow] = useState({ current: false, new: false, confirm: false });
  const [pwSaving, setPwSaving] = useState(false);
  const [pwFeedback, setPwFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Notification prefs (localStorage)
  const [notifPrefs, setNotifPrefs] = useState<NotifPrefs>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_NOTIF_KEY);
      return stored ? { ...DEFAULT_NOTIF_PREFS, ...JSON.parse(stored) } : DEFAULT_NOTIF_PREFS;
    } catch {
      return DEFAULT_NOTIF_PREFS;
    }
  });
  const [notifSaved, setNotifSaved] = useState(false);

  // Language (localStorage)
  const [language, setLanguage] = useState<string>(() => localStorage.getItem(STORAGE_LANG_KEY) || 'en');
  const [langSaved, setLangSaved] = useState(false);

  // Persist notif prefs whenever they change
  useEffect(() => {
    localStorage.setItem(STORAGE_NOTIF_KEY, JSON.stringify(notifPrefs));
  }, [notifPrefs]);

  const handleNotifToggle = (key: keyof NotifPrefs, value: boolean) => {
    setNotifPrefs(prev => ({ ...prev, [key]: value }));
    setNotifSaved(false);
  };

  const saveNotifPrefs = () => {
    localStorage.setItem(STORAGE_NOTIF_KEY, JSON.stringify(notifPrefs));
    setNotifSaved(true);
    setTimeout(() => setNotifSaved(false), 2500);
  };

  const saveLanguage = (lang: string) => {
    setLanguage(lang);
    localStorage.setItem(STORAGE_LANG_KEY, lang);
    setLangSaved(true);
    setTimeout(() => setLangSaved(false), 2500);
  };

  const handlePasswordChange = async () => {
    setPwFeedback(null);

    if (!passwords.current || !passwords.new || !passwords.confirm) {
      setPwFeedback({ type: 'error', message: 'All fields are required.' });
      return;
    }
    if (passwords.new.length < 8) {
      setPwFeedback({ type: 'error', message: 'New password must be at least 8 characters.' });
      return;
    }
    if (passwords.new !== passwords.confirm) {
      setPwFeedback({ type: 'error', message: 'New passwords do not match.' });
      return;
    }
    if (passwords.current === passwords.new) {
      setPwFeedback({ type: 'error', message: 'New password must be different from your current password.' });
      return;
    }

    setPwSaving(true);
    try {
      await authService.changePassword({
        current_password: passwords.current,
        new_password: passwords.new,
        confirm_password: passwords.confirm,
      });
      setPwFeedback({ type: 'success', message: 'Password changed. Logging you out for security…' });
      setPasswords({ current: '', new: '', confirm: '' });
      setTimeout(() => logout(), 2500);
    } catch (err: any) {
      const msg = err?.response?.data?.error?.message || 'Failed to change password. Please try again.';
      setPwFeedback({ type: 'error', message: msg });
    } finally {
      setPwSaving(false);
    }
  };

  const tabs = [
    { id: 'appearance', label: 'Appearance', icon: Palette },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'password', label: 'Password', icon: Lock },
    { id: 'language', label: 'Language', icon: Globe },
  ];

  const themeOptions = [
    { value: 'light', label: 'Light', icon: Sun, description: 'Clean white background' },
    { value: 'dark', label: 'Dark', icon: Moon, description: 'Easy on the eyes' },
    { value: 'system', label: 'System Default', icon: Monitor, description: 'Follows your OS setting' },
  ];

  const languages = [
    { value: 'en', label: 'English', available: true },
    { value: 'am', label: 'Amharic (አማርኛ)', available: false },
  ];

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <h2 className="text-2xl font-bold text-foreground">Settings</h2>

      {/* Tabs */}
      <div className="flex gap-1 bg-card rounded-xl border border-border p-1 overflow-x-auto">
        {tabs.map(t => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            className={cn(
              'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap',
              activeTab === t.id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-primary/10 hover:text-foreground'
            )}
          >
            <t.icon className="w-4 h-4" /> {t.label}
          </button>
        ))}
      </div>

      {/* Appearance */}
      {activeTab === 'appearance' && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-card rounded-xl border border-border p-6">
          <h3 className="font-semibold text-foreground mb-1">Appearance</h3>
          <p className="text-sm text-muted-foreground mb-5">Choose how the interface looks to you.</p>
          <div className="grid sm:grid-cols-3 gap-3">
            {themeOptions.map(opt => (
              <button
                key={opt.value}
                onClick={() => setTheme(opt.value)}
                className={cn(
                  'flex flex-col items-center gap-3 p-4 border-2 rounded-xl transition-all text-left',
                  theme === opt.value
                    ? 'border-primary bg-primary/10'
                    : 'border-border hover:border-primary/40 hover:bg-secondary/50'
                )}
              >
                <div className={cn(
                  'w-10 h-10 rounded-full flex items-center justify-center',
                  theme === opt.value ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground'
                )}>
                  <opt.icon className="w-5 h-5" />
                </div>
                <div className="text-center">
                  <p className={cn('text-sm font-semibold', theme === opt.value ? 'text-primary' : 'text-foreground')}>
                    {opt.label}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">{opt.description}</p>
                </div>
                {theme === opt.value && (
                  <CheckCircle2 className="w-4 h-4 text-primary" />
                )}
              </button>
            ))}
          </div>
        </motion.div>
      )}

      {/* Notifications */}
      {activeTab === 'notifications' && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-card rounded-xl border border-border p-6">
          <h3 className="font-semibold text-foreground mb-1">Notification Preferences</h3>
          <p className="text-sm text-muted-foreground mb-5">Choose which in-app notifications you receive.</p>
          <div className="space-y-3">
            {NOTIF_LABELS.map(({ key, label, description }) => (
              <div key={key} className="flex items-center justify-between p-4 bg-secondary/50 border border-border rounded-lg">
                <div>
                  <p className="text-sm font-medium text-foreground">{label}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
                </div>
                <Toggle checked={notifPrefs[key]} onChange={v => handleNotifToggle(key, v)} />
              </div>
            ))}
          </div>
          <div className="mt-5 flex items-center justify-end gap-3">
            {notifSaved && (
              <span className="flex items-center gap-1.5 text-sm text-green-600 dark:text-green-400">
                <CheckCircle2 className="w-4 h-4" /> Saved
              </span>
            )}
            <button
              onClick={saveNotifPrefs}
              className="px-5 py-2 text-sm text-primary-foreground bg-primary rounded-lg hover:bg-primary/90 transition-colors"
            >
              Save Preferences
            </button>
          </div>
        </motion.div>
      )}

      {/* Password */}
      {activeTab === 'password' && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-card rounded-xl border border-border p-6">
          <h3 className="font-semibold text-foreground mb-1">Change Password</h3>
          <p className="text-sm text-muted-foreground mb-5">You'll be signed out after a successful change.</p>

          {pwFeedback && (
            <div className={cn(
              'flex items-center gap-2 px-4 py-3 rounded-lg text-sm mb-5',
              pwFeedback.type === 'success'
                ? 'bg-green-500/10 text-green-700 dark:text-green-400 border border-green-500/20'
                : 'bg-red-500/10 text-red-700 dark:text-red-400 border border-red-500/20'
            )}>
              {pwFeedback.type === 'success'
                ? <CheckCircle2 className="w-4 h-4 shrink-0" />
                : <AlertCircle className="w-4 h-4 shrink-0" />}
              {pwFeedback.message}
            </div>
          )}

          <div className="space-y-4">
            <PasswordField
              label="Current Password"
              value={passwords.current}
              onChange={v => setPasswords(p => ({ ...p, current: v }))}
              show={show.current}
              onToggleShow={() => setShow(s => ({ ...s, current: !s.current }))}
            />
            <PasswordField
              label="New Password"
              value={passwords.new}
              onChange={v => setPasswords(p => ({ ...p, new: v }))}
              show={show.new}
              onToggleShow={() => setShow(s => ({ ...s, new: !s.new }))}
              placeholder="Min. 8 characters"
            />
            <PasswordField
              label="Confirm New Password"
              value={passwords.confirm}
              onChange={v => setPasswords(p => ({ ...p, confirm: v }))}
              show={show.confirm}
              onToggleShow={() => setShow(s => ({ ...s, confirm: !s.confirm }))}
            />
          </div>

          <div className="mt-5">
            <button
              onClick={handlePasswordChange}
              disabled={pwSaving}
              className="px-6 py-2.5 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-60 min-w-[160px]"
            >
              {pwSaving ? 'Updating…' : 'Update Password'}
            </button>
          </div>
        </motion.div>
      )}

      {/* Language */}
      {activeTab === 'language' && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-card rounded-xl border border-border p-6">
          <h3 className="font-semibold text-foreground mb-1">Language</h3>
          <p className="text-sm text-muted-foreground mb-5">Select your preferred display language.</p>
          <div className="space-y-3">
            {languages.map(lang => (
              <label
                key={lang.value}
                className={cn(
                  'flex items-center justify-between p-4 border-2 rounded-lg transition-all',
                  !lang.available
                    ? 'border-border opacity-50 cursor-not-allowed'
                    : language === lang.value
                      ? 'border-primary bg-primary/10 cursor-pointer'
                      : 'border-border hover:border-primary/40 hover:bg-secondary/50 cursor-pointer'
                )}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="language"
                    value={lang.value}
                    checked={language === lang.value}
                    disabled={!lang.available}
                    onChange={() => lang.available && saveLanguage(lang.value)}
                    className="w-4 h-4 text-primary focus:ring-primary"
                  />
                  <span className={cn('text-sm font-medium', language === lang.value && lang.available ? 'text-primary' : 'text-foreground')}>
                    {lang.label}
                  </span>
                </div>
                {!lang.available && (
                  <span className="text-xs px-2 py-0.5 bg-secondary rounded-full text-muted-foreground">Coming soon</span>
                )}
                {lang.available && language === lang.value && (
                  <CheckCircle2 className="w-4 h-4 text-primary" />
                )}
              </label>
            ))}
          </div>
          {langSaved && (
            <p className="flex items-center gap-1.5 text-sm text-green-600 dark:text-green-400 mt-4">
              <CheckCircle2 className="w-4 h-4" /> Language preference saved.
            </p>
          )}
        </motion.div>
      )}
    </div>
  );
}
