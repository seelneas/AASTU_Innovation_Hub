import { useState } from 'react';
import { motion } from 'framer-motion';
import { Bell, Palette, Lock, Globe, Eye, EyeOff } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Settings() {
  const [activeTab, setActiveTab] = useState('notifications');
  const [passwords, setPasswords] = useState({ current: '', new: '', confirm: '' });
  const [showPassword, setShowPassword] = useState(false);

  const tabs = [
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'appearance', label: 'Appearance', icon: Palette },
    { id: 'password', label: 'Password', icon: Lock },
    { id: 'language', label: 'Language', icon: Globe }
  ];

  const notificationSettings = [
    { label: 'Deadline Reminders', email: true, push: true },
    { label: 'Assessment Updates', email: true, push: false },
    { label: 'New Messages', email: false, push: true },
    { label: 'System Announcements', email: true, push: true },
    { label: 'Budget Approvals', email: true, push: false }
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
              activeTab === t.id ? 'bg-primary text-white' : 'text-muted-foreground hover:bg-primary/10'
            )}
          >
            <t.icon className="w-4 h-4" /> {t.label}
          </button>
        ))}
      </div>

      {activeTab === 'notifications' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="bg-card rounded-xl border border-border p-6">
          <h3 className="font-semibold text-foreground mb-4">Notification Preferences</h3>
          <div className="space-y-4">
            {notificationSettings.map((setting, i) => (
              <div key={i} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <span className="text-sm text-foreground">{setting.label}</span>
                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                    <input type="checkbox" defaultChecked={setting.email} className="w-4 h-4 rounded border-border text-primary focus:ring-primary" />
                    Email
                  </label>
                  <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                    <input type="checkbox" defaultChecked={setting.push} className="w-4 h-4 rounded border-border text-primary focus:ring-primary" />
                    Push
                  </label>
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {activeTab === 'appearance' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="bg-card rounded-xl border border-border p-6">
          <h3 className="font-semibold text-foreground mb-4">Appearance</h3>
          <div className="space-y-3">
            {['Light', 'Dark', 'System Default'].map((theme) => (
              <label key={theme} className="flex items-center gap-3 p-3 border border-border rounded-lg cursor-pointer hover:bg-secondary transition-colors">
                <input type="radio" name="theme" defaultChecked={theme === 'Light'} className="w-4 h-4 text-primary focus:ring-primary" />
                <span className="text-sm text-foreground">{theme}</span>
              </label>
            ))}
          </div>
        </motion.div>
      )}

      {activeTab === 'password' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="bg-card rounded-xl border border-border p-6">
          <h3 className="font-semibold text-foreground mb-4">Change Password</h3>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">Current Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={passwords.current}
                  onChange={e => setPasswords(p => ({ ...p, current: e.target.value }))}
                  className="w-full px-4 py-2.5 border border-border rounded-lg text-sm focus:ring-2 focus:ring-primary pr-10"
                />
                <button onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2">
                  {showPassword ? <EyeOff className="w-4 h-4 text-muted-foreground" /> : <Eye className="w-4 h-4 text-muted-foreground" />}
                </button>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">New Password</label>
              <input
                type="password"
                value={passwords.new}
                onChange={e => setPasswords(p => ({ ...p, new: e.target.value }))}
                className="w-full px-4 py-2.5 border border-border rounded-lg text-sm focus:ring-2 focus:ring-primary"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">Confirm Password</label>
              <input
                type="password"
                value={passwords.confirm}
                onChange={e => setPasswords(p => ({ ...p, confirm: e.target.value }))}
                className="w-full px-4 py-2.5 border border-border rounded-lg text-sm focus:ring-2 focus:ring-primary"
              />
            </div>
            <button className="px-6 py-2.5 bg-primary text-white rounded-lg hover:bg-primary transition-colors">
              Update Password
            </button>
          </div>
        </motion.div>
      )}

      {activeTab === 'language' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="bg-card rounded-xl border border-border p-6">
          <h3 className="font-semibold text-foreground mb-4">Language</h3>
          <div className="space-y-3">
            {['English', 'Amharic'].map((lang) => (
              <label key={lang} className="flex items-center gap-3 p-3 border border-border rounded-lg cursor-pointer hover:bg-secondary transition-colors">
                <input type="radio" name="language" defaultChecked={lang === 'English'} className="w-4 h-4 text-primary focus:ring-primary" />
                <span className="text-sm text-foreground">{lang}</span>
              </label>
            ))}
          </div>
        </motion.div>
      )}
    </div>
  );
}
