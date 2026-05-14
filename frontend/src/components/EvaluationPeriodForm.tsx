import { useState } from 'react';
import { Loader2, CalendarRange } from 'lucide-react';
import { createPeriod, type EvaluationRubric, type CreatePeriodPayload } from '@/services/evaluationService';

interface Props {
  rubrics: EvaluationRubric[];
  onCreated: () => void;
  onCancel: () => void;
}

export function EvaluationPeriodForm({ rubrics, onCreated, onCancel }: Props) {
  const [label, setLabel] = useState('');
  const [rubricId, setRubricId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async () => {
    setError('');
    if (!label.trim() || !startDate || !endDate) {
      setError('Label, start date, and end date are required.');
      return;
    }
    if (new Date(endDate) <= new Date(startDate)) {
      setError('End date must be after start date.');
      return;
    }
    setSaving(true);
    try {
      const payload: CreatePeriodPayload = {
        label: label.trim(),
        start_date: startDate,
        end_date: endDate,
        phase: 'prototyping',
      };
      if (rubricId) payload.rubric_id = rubricId;
      await createPeriod(payload);
      onCreated();
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Failed to create evaluation period.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-background border border-border rounded-2xl p-6 space-y-5">
      <div className="flex items-center gap-2 mb-1">
        <CalendarRange size={18} className="text-primary" />
        <h3 className="text-sm font-black text-foreground">New Evaluation Period</h3>
      </div>

      <div className="space-y-4">
        <div>
          <label className="block text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1.5">Period Label</label>
          <input
            className="w-full px-3 py-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
            placeholder="e.g. Month 1, Q2 Checkpoint, Mid-Semester Review"
            value={label}
            onChange={e => setLabel(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1.5">Start Date</label>
            <input
              type="datetime-local"
              className="w-full px-3 py-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
              value={startDate}
              onChange={e => setStartDate(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1.5">Deadline (End Date)</label>
            <input
              type="datetime-local"
              className="w-full px-3 py-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
              value={endDate}
              onChange={e => setEndDate(e.target.value)}
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1.5">
            Evaluation Rubric <span className="normal-case font-normal text-muted-foreground">(optional)</span>
          </label>
          <select
            className="w-full px-3 py-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
            value={rubricId}
            onChange={e => setRubricId(e.target.value)}
          >
            <option value="">— No rubric assigned yet —</option>
            {rubrics.filter(r => r.is_active && r.phase === 'prototyping').map(r => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
          <p className="text-xs text-muted-foreground mt-1">Mentors will evaluate against this rubric for this period.</p>
        </div>
      </div>

      {error && (
        <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-3">{error}</p>
      )}

      <div className="flex gap-3 justify-end pt-1">
        <button onClick={onCancel} className="px-5 py-2 text-sm font-bold border border-border rounded-xl hover:bg-secondary transition">
          Cancel
        </button>
        <button
          onClick={handleSubmit}
          disabled={saving}
          className="flex items-center gap-2 px-5 py-2 text-sm font-bold bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 transition disabled:opacity-60"
        >
          {saving ? <Loader2 size={14} className="animate-spin" /> : <CalendarRange size={14} />}
          Create Period
        </button>
      </div>
    </div>
  );
}
