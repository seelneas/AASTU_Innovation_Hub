import { useState, useEffect } from 'react';
import { Loader2, CalendarRange, Plus, Trash2, Lock } from 'lucide-react';
import { createPeriod, type EvaluationRubric, type RubricCriterion, type CreatePeriodPayload } from '@/services/evaluationService';
import { cn } from '@/lib/utils';

interface Props {
  rubrics: EvaluationRubric[];
  onCreated: () => void;
  onCancel: () => void;
}

const QUARTER_LABELS: Record<number, string> = {
  1: 'Q1 — Month 1–3',
  2: 'Q2 — Month 4–6',
  3: 'Q3 — Month 7–9',
  4: 'Q4 — Month 10–12',
};

const QUARTER_DEFAULT_LABELS: Record<number, string> = {
  1: 'Q1 Checkpoint',
  2: 'Q2 Checkpoint',
  3: 'Q3 Checkpoint',
  4: 'Q4 Final Review',
};

export function EvaluationPeriodForm({ rubrics, onCreated, onCancel }: Props) {
  const [phase, setPhase] = useState<'prototyping' | 'incubation'>('prototyping');
  const [quarter, setQuarter] = useState<1 | 2 | 3 | 4 | ''>('');
  const [label, setLabel] = useState('');
  const [rubricId, setRubricId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [criteria, setCriteria] = useState<RubricCriterion[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const filteredRubrics = rubrics.filter(r => r.is_active && r.phase === phase);

  // When a rubric is selected, snapshot its criteria into the local editor
  useEffect(() => {
    if (!rubricId) { setCriteria([]); return; }
    const rubric = rubrics.find(r => r.id === rubricId);
    if (rubric) setCriteria(rubric.criteria.map(c => ({ ...c })));
  }, [rubricId, rubrics]);

  // Auto-fill label when quarter is selected
  useEffect(() => {
    if (quarter) setLabel(QUARTER_DEFAULT_LABELS[quarter]);
  }, [quarter]);

  // When phase changes, clear rubric selection
  useEffect(() => {
    setRubricId('');
    setCriteria([]);
  }, [phase]);

  const totalWeight = criteria.reduce((s, c) => s + (parseFloat(String(c.weight)) || 0), 0);
  const weightOk = criteria.length === 0 || Math.abs(totalWeight - 100) < 0.01;

  const updateCriterion = (idx: number, field: keyof RubricCriterion, value: string | number) =>
    setCriteria(prev => prev.map((c, i) =>
      i === idx ? { ...c, [field]: field === 'weight' ? parseFloat(String(value)) || 0 : value } : c
    ));

  const addCriterion = () =>
    setCriteria(prev => [...prev, { name: '', weight: 0, description: '' }]);

  const removeCriterion = (idx: number) =>
    setCriteria(prev => prev.filter((_, i) => i !== idx));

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
    if (criteria.length > 0 && !weightOk) {
      setError(`Criteria weights must sum to 100%. Current: ${totalWeight.toFixed(1)}%`);
      return;
    }
    if (criteria.some(c => !c.name.trim())) {
      setError('All criteria must have a name.');
      return;
    }

    setSaving(true);
    try {
      const payload: CreatePeriodPayload = {
        label: label.trim(),
        start_date: startDate,
        end_date: endDate,
        phase,
      };
      if (rubricId) payload.rubric_id = rubricId;
      if (quarter) payload.quarter = quarter;
      if (criteria.length > 0) payload.criteria_snapshot = criteria;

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
        {/* Phase + Quarter */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1.5">Phase</label>
            <select
              className="w-full px-3 py-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
              value={phase}
              onChange={e => setPhase(e.target.value as 'prototyping' | 'incubation')}
            >
              <option value="prototyping">Prototyping (12 months)</option>
              <option value="incubation">Incubation (12 months)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1.5">Quarter</label>
            <select
              className="w-full px-3 py-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
              value={quarter}
              onChange={e => setQuarter(e.target.value ? Number(e.target.value) as 1 | 2 | 3 | 4 : '')}
            >
              <option value="">— Not specified —</option>
              {([1, 2, 3, 4] as const).map(q => (
                <option key={q} value={q}>{QUARTER_LABELS[q]}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Label */}
        <div>
          <label className="block text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1.5">Period Label</label>
          <input
            className="w-full px-3 py-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
            placeholder="e.g. Q1 Checkpoint, Mid-Semester Review"
            value={label}
            onChange={e => setLabel(e.target.value)}
          />
        </div>

        {/* Dates */}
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
            <label className="block text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1.5">End Date</label>
            <input
              type="datetime-local"
              className="w-full px-3 py-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
              value={endDate}
              onChange={e => setEndDate(e.target.value)}
            />
          </div>
        </div>

        {/* Base rubric selector */}
        <div>
          <label className="block text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1.5">
            Base Rubric <span className="normal-case font-normal text-muted-foreground">(optional — loads default criteria below)</span>
          </label>
          <select
            className="w-full px-3 py-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
            value={rubricId}
            onChange={e => setRubricId(e.target.value)}
          >
            <option value="">— No base rubric —</option>
            {filteredRubrics.map(r => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
          {filteredRubrics.length === 0 && (
            <p className="text-xs text-amber-600 mt-1">No active {phase} rubrics. Create one first or define criteria manually below.</p>
          )}
        </div>

        {/* Inline criteria editor */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <label className="text-xs font-bold text-muted-foreground uppercase tracking-widest">
                Criteria for this Period
              </label>
              {criteria.length > 0 && (
                <span className={cn(
                  'text-[10px] font-bold px-2 py-0.5 rounded-full',
                  weightOk ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                )}>
                  {totalWeight.toFixed(0)}% / 100%
                </span>
              )}
            </div>
            <button
              onClick={addCriterion}
              className="flex items-center gap-1 text-xs font-bold text-primary hover:text-primary/80 transition"
            >
              <Plus size={13} /> Add
            </button>
          </div>

          {criteria.length === 0 ? (
            <p className="text-xs text-muted-foreground italic py-3 text-center border border-dashed border-border rounded-xl">
              Select a base rubric above or click Add to define criteria manually.
            </p>
          ) : (
            <div className="space-y-2">
              {criteria.map((c, idx) => (
                <div key={idx} className="flex gap-2 items-start">
                  <div className="flex-1 min-w-0">
                    <input
                      className="w-full px-3 py-2 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                      placeholder="Criterion name"
                      value={c.name}
                      onChange={e => updateCriterion(idx, 'name', e.target.value)}
                    />
                  </div>
                  <div className="w-24 shrink-0">
                    <div className="relative">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        className="w-full px-3 py-2 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30 pr-7"
                        placeholder="Wt"
                        value={c.weight || ''}
                        onChange={e => updateCriterion(idx, 'weight', e.target.value)}
                      />
                      <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">%</span>
                    </div>
                  </div>
                  <div className="flex-1 min-w-0">
                    <input
                      className="w-full px-3 py-2 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                      placeholder="Description (optional)"
                      value={c.description || ''}
                      onChange={e => updateCriterion(idx, 'description', e.target.value)}
                    />
                  </div>
                  <button
                    onClick={() => removeCriterion(idx)}
                    disabled={criteria.length <= 1}
                    className="mt-0.5 p-2 rounded-lg hover:bg-red-50 text-muted-foreground hover:text-red-500 transition disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}

          {criteria.length > 0 && (
            <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1">
              <Lock size={11} />
              Criteria are editable until the period starts, then locked for assessment consistency.
            </p>
          )}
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
