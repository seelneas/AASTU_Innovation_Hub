import { useState } from 'react';
import { motion } from 'framer-motion';
import { User, Mail, Phone, Building2, Calendar, Upload, Camera } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/utils';

export function Profile() {
  const { user } = useAuth();
  const [editMode, setEditMode] = useState(false);
  const [form, setForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    department: user?.department || '',
    bio: 'Passionate entrepreneur focused on sustainable technology solutions for Ethiopian agriculture.'
  });

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <h2 className="text-2xl font-bold text-foreground">Profile</h2>

      {/* Header Card */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-card rounded-xl border border-border p-6"
      >
        <div className="flex flex-col md:flex-row items-center gap-6">
          <div className="relative">
            <div className="w-24 h-24 rounded-full bg-primary/10 flex items-center justify-center overflow-hidden">
              {user?.avatar ? (
                <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
              ) : (
                <User className="w-10 h-10 text-primary" />
              )}
            </div>
            <button className="absolute bottom-0 right-0 w-8 h-8 bg-primary rounded-full flex items-center justify-center text-white shadow-md">
              <Camera className="w-4 h-4" />
            </button>
          </div>
          <div className="text-center md:text-left">
            <h3 className="text-xl font-bold text-foreground">{user?.name}</h3>
            <p className="text-sm text-muted-foreground">{user?.department} • {user?.year}</p>
            <p className="text-sm text-primary mt-1">{user?.email}</p>
          </div>
        </div>
      </motion.div>

      {/* Personal Info */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="bg-card rounded-xl border border-border p-6"
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-foreground">Personal Information</h3>
          <button
            onClick={() => setEditMode(!editMode)}
            className="text-sm text-primary hover:underline"
          >
            {editMode ? 'Cancel' : 'Edit'}
          </button>
        </div>
        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-muted-foreground uppercase mb-1.5">Full Name</label>
            <input
              value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              disabled={!editMode}
              className={cn('w-full px-4 py-2.5 border border-border rounded-lg text-sm', editMode && 'focus:ring-2 focus:ring-primary bg-card')}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-muted-foreground uppercase mb-1.5">Email</label>
            <input
              value={form.email}
              onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
              disabled={!editMode}
              className={cn('w-full px-4 py-2.5 border border-border rounded-lg text-sm', editMode && 'focus:ring-2 focus:ring-primary bg-card')}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-muted-foreground uppercase mb-1.5">Phone</label>
            <input
              value={form.phone}
              onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
              disabled={!editMode}
              className={cn('w-full px-4 py-2.5 border border-border rounded-lg text-sm', editMode && 'focus:ring-2 focus:ring-primary bg-card')}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-muted-foreground uppercase mb-1.5">Department</label>
            <input
              value={form.department}
              disabled
              className="w-full px-4 py-2.5 border border-border rounded-lg text-sm bg-gray-50"
            />
          </div>
        </div>
        {editMode && (
          <div className="mt-4 flex justify-end gap-3">
            <button
              onClick={() => setEditMode(false)}
              className="px-4 py-2 text-sm text-muted-foreground border border-border rounded-lg hover:bg-secondary"
            >
              Cancel
            </button>
            <button className="px-4 py-2 text-sm text-white bg-primary rounded-lg hover:bg-primary">
              Save Changes
            </button>
          </div>
        )}
      </motion.div>

      {/* Bio */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="bg-card rounded-xl border border-border p-6"
      >
        <h3 className="font-semibold text-foreground mb-3">Bio</h3>
        <textarea
          value={form.bio}
          onChange={e => setForm(f => ({ ...f, bio: e.target.value }))}
          rows={4}
          className="w-full px-4 py-2.5 border border-border rounded-lg text-sm focus:ring-2 focus:ring-primary resize-none"
        />
        <p className="text-xs text-muted-foreground mt-2">{form.bio.length}/500 characters</p>
      </motion.div>

      {/* Startup Info */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="bg-card rounded-xl border border-border p-6"
      >
        <h3 className="font-semibold text-foreground mb-4">Startup Information</h3>
        <div className="grid md:grid-cols-2 gap-4">
          <div className="p-4 bg-primary/10/50 rounded-lg">
            <p className="text-xs text-muted-foreground uppercase mb-1">Startup Name</p>
            <p className="font-semibold text-foreground">AgriTech Solutions</p>
          </div>
          <div className="p-4 bg-primary/10/50 rounded-lg">
            <p className="text-xs text-muted-foreground uppercase mb-1">Current Stage</p>
            <p className="font-semibold text-primary">Stage 3: Compete</p>
          </div>
          <div className="p-4 bg-primary/10/50 rounded-lg">
            <p className="text-xs text-muted-foreground uppercase mb-1">Founded</p>
            <p className="font-semibold text-foreground">October 2024</p>
          </div>
          <div className="p-4 bg-primary/10/50 rounded-lg">
            <p className="text-xs text-muted-foreground uppercase mb-1">Industry</p>
            <p className="font-semibold text-foreground">AgriTech</p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
