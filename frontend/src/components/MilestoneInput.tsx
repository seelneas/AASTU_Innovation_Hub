import { useState } from 'react';
import { Loader2, Target, Pencil } from 'lucide-react';
import { setMilestone, type StartupMilestone } from '@/services/evaluationService';

interface Props {
  periodId: string;
  periodLabel: string;
  existing: StartupMilestone | null;
  onSaved: (milestone: StartupMilestone) => void;
  disabled?: boolean;
}

export function MilestoneInput({ periodId, periodLabel, existing, onSaved, disabled }: Props) {
  const [editing, setEditing] = useState(!existing);
  const [value, setValue] = useState(existing?.planned_deliverable ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSave = async () => {
    setError('');
    if (!value.trim()) {
      setError('Please describe your planned deliverable.');
      return;
    }
    setSaving(true);
    try {
      const result = await setMilestone(periodId, { planned_deliverable: value.trim() });
      onSaved(result.data);
      setEditing(false);
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Failed to save milestone.');
    } finally {
      setSaving(false);
    }
  };

  if (!editing && existing) {
    return (
      <div className="bg-secondary/20 border border-border rounded-2xl p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex gap-2 min-w-0">
            <Target size={16} className="text-primary mt-0.5 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1">Your Milestone — {periodLabel}</p>
              <p className="text-sm text-foreground">{existing.planned_deliverable}</p>
            </div>
          </div>
          {!disabled && (
            <button
              onClick={() => setEditing(true)}
              className="shrink-0 p-1.5 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg transition"
              title="Edit milestone"
            >
              <Pencil size={13} />
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-secondary/20 border border-border rounded-2xl p-4 space-y-3">
      <div className="flex items-center gap-2">
        <Target size={15} className="text-primary" />
        <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">
          {existing ? 'Edit Your Milestone' : 'Set Your Milestone'} — {periodLabel}
        </p>
      </div>

      <textarea
        rows={3}
        className="w-full px-3 py-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
        placeholder="What do you plan to deliver or achieve this period? Be specific to your project (e.g. 'Complete embedded sensor firmware and basic data logging', 'Deploy working MVP with user auth')…"
        value={value}
        onChange={e => setValue(e.target.value)}
        disabled={disabled}
      />

      {error && <p className="text-xs text-red-600">{error}</p>}

      <div className="flex gap-2 justify-end">
        {existing && (
          <button onClick={() => { setEditing(false); setValue(existing.planned_deliverable); }} className="px-4 py-1.5 text-xs font-bold border border-border rounded-lg hover:bg-background transition">
            Cancel
          </button>
        )}
        <button
          onClick={handleSave}
          disabled={saving || disabled}
          className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition disabled:opacity-60"
        >
          {saving ? <Loader2 size={12} className="animate-spin" /> : <Target size={12} />}
          Save Milestone
        </button>
      </div>
    </div>
  );
}
