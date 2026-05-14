import { useState, useEffect } from 'react';
import { Loader2, Save, Plus, X, Linkedin, Building2, Briefcase } from 'lucide-react';
import { getMyAdvisorProfile, updateMyAdvisorProfile } from '@/services/advisorService';
import type { AdvisorProfile as AdvisorProfileType } from '@/types';
import { cn } from '@/lib/utils';

export function AdvisorProfile() {
  const [profile, setProfile] = useState<Partial<AdvisorProfileType>>({
    bio: '',
    expertise_areas: [],
    linkedin_url: '',
    institution: '',
    years_experience: 0,
    is_available: true,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [newTag, setNewTag] = useState('');

  useEffect(() => {
    getMyAdvisorProfile()
      .then(p => setProfile(p))
      .catch(() => {/* profile may not exist yet */})
      .finally(() => setLoading(false));
  }, []);

  const addTag = () => {
    const tag = newTag.trim();
    if (!tag) return;
    setProfile(prev => ({ ...prev, expertise_areas: [...(prev.expertise_areas || []), tag] }));
    setNewTag('');
  };

  const removeTag = (idx: number) => {
    setProfile(prev => ({ ...prev, expertise_areas: prev.expertise_areas?.filter((_, i) => i !== idx) }));
  };

  const handleSave = async () => {
    setSaving(true);
    setSaved(false);
    setError('');
    try {
      const updated = await updateMyAdvisorProfile(profile);
      setProfile(updated);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (e: unknown) {
      setError((e as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message || 'Failed to save profile.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header card */}
      <div className="bg-primary rounded-2xl p-6 text-primary-foreground relative overflow-hidden">
        <div className="absolute top-0 right-0 w-40 h-40 bg-white/10 rounded-full -mr-20 -mt-20" />
        <div className="relative z-10">
          <div className="w-14 h-14 bg-white/20 rounded-2xl flex items-center justify-center text-2xl font-black mb-3">
            {(profile.full_name || 'AD').slice(0, 2).toUpperCase()}
          </div>
          <h1 className="text-xl font-bold">{profile.full_name || 'My Profile'}</h1>
          <p className="text-primary-foreground/70 text-sm">{profile.email}</p>
        </div>
      </div>

      <div className="bg-card border border-border rounded-2xl p-6 space-y-5">
        {/* Availability toggle */}
        <div className="flex items-center justify-between p-4 rounded-xl bg-secondary/30 border border-border">
          <div>
            <p className="text-sm font-semibold text-foreground">Available for Connections</p>
            <p className="text-xs text-muted-foreground">Innovators can send you connection requests when enabled.</p>
          </div>
          <button
            onClick={() => setProfile(prev => ({ ...prev, is_available: !prev.is_available }))}
            className={cn('relative w-12 h-6 rounded-full transition-colors duration-200',
              profile.is_available ? 'bg-primary' : 'bg-border'
            )}
          >
            <span className={cn('absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-transform duration-200',
              profile.is_available ? 'translate-x-7' : 'translate-x-1'
            )} />
          </button>
        </div>

        {/* Institution */}
        <div>
          <label className="block text-xs font-semibold text-foreground mb-1.5 flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5" /> Institution
          </label>
          <input
            type="text" value={profile.institution || ''}
            onChange={e => setProfile(prev => ({ ...prev, institution: e.target.value }))}
            placeholder="e.g. Addis Ababa University"
            className="w-full px-4 py-2.5 border border-border rounded-xl text-sm text-foreground bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
          />
        </div>

        {/* Years of experience */}
        <div>
          <label className="block text-xs font-semibold text-foreground mb-1.5 flex items-center gap-1.5">
            <Briefcase className="w-3.5 h-3.5" /> Years of Experience
          </label>
          <input
            type="number" min={0} max={60}
            value={profile.years_experience || 0}
            onChange={e => setProfile(prev => ({ ...prev, years_experience: parseInt(e.target.value) || 0 }))}
            className="w-full px-4 py-2.5 border border-border rounded-xl text-sm text-foreground bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
          />
        </div>

        {/* LinkedIn */}
        <div>
          <label className="block text-xs font-semibold text-foreground mb-1.5 flex items-center gap-1.5">
            <Linkedin className="w-3.5 h-3.5" /> LinkedIn URL
          </label>
          <input
            type="url" value={profile.linkedin_url || ''}
            onChange={e => setProfile(prev => ({ ...prev, linkedin_url: e.target.value }))}
            placeholder="https://linkedin.com/in/yourprofile"
            className="w-full px-4 py-2.5 border border-border rounded-xl text-sm text-foreground bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
          />
        </div>

        {/* Bio */}
        <div>
          <label className="block text-xs font-semibold text-foreground mb-1.5">Bio</label>
          <textarea
            value={profile.bio || ''} rows={4}
            onChange={e => setProfile(prev => ({ ...prev, bio: e.target.value }))}
            placeholder="Describe your background, what you can offer startups, and your areas of focus..."
            className="w-full px-4 py-2.5 border border-border rounded-xl text-sm text-foreground bg-background placeholder:text-muted-foreground/50 focus:border-primary focus:ring-2 focus:ring-primary/20 transition resize-none"
          />
        </div>

        {/* Expertise tags */}
        <div>
          <label className="block text-xs font-semibold text-foreground mb-1.5">Expertise Areas</label>
          <div className="flex flex-wrap gap-2 mb-2">
            {(profile.expertise_areas || []).map((tag, i) => (
              <span key={i} className="inline-flex items-center gap-1 px-3 py-1 bg-primary/10 text-primary rounded-full text-xs font-medium">
                {tag}
                <button onClick={() => removeTag(i)} className="hover:text-red-500 transition">
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text" value={newTag}
              onChange={e => setNewTag(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addTag())}
              placeholder="e.g. FinTech, AgriTech, Blockchain..."
              className="flex-1 px-4 py-2 border border-border rounded-xl text-sm text-foreground bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
            />
            <button onClick={addTag}
              className="flex items-center gap-1 px-4 py-2 bg-primary text-primary-foreground rounded-xl text-sm font-bold hover:opacity-90 transition">
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </div>
        </div>

        {error && <p className="text-xs text-red-500">{error}</p>}

        <button onClick={handleSave} disabled={saving}
          className="w-full flex items-center justify-center gap-2 py-3 bg-primary text-primary-foreground rounded-xl text-sm font-bold hover:opacity-90 transition disabled:opacity-40">
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {saved ? 'Saved!' : 'Save Profile'}
        </button>
      </div>
    </div>
  );
}
