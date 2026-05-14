import { useState } from 'react';
import { Plus, Trash2, Loader2, CheckCircle2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { createRubric, updateRubric, type EvaluationRubric, type RubricCriterion } from '@/services/evaluationService';

interface Props {
  existing?: EvaluationRubric;
  onSaved: (rubric: EvaluationRubric) => void;
  onCancel: () => void;
}

const EMPTY_CRITERION: RubricCriterion = { name: '', weight: 0, description: '' };

export function RubricBuilder({ existing, onSaved, onCancel }: Props) {
  const [name, setName] = useState(existing?.name ?? '');
  const [phase, setPhase] = useState<'prototyping' | 'incubation'>(existing?.phase ?? 'prototyping');
  const [criteria, setCriteria] = useState<RubricCriterion[]>(
    existing?.criteria?.length ? existing.criteria : [{ ...EMPTY_CRITERION }]
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const totalWeight = criteria.reduce((s, c) => s + (parseFloat(String(c.weight)) || 0), 0);
  const weightOk = Math.abs(totalWeight - 100) < 0.01;

  const addCriterion = () => setCriteria(prev => [...prev, { ...EMPTY_CRITERION }]);

  const removeCriterion = (idx: number) =>
    setCriteria(prev => prev.filter((_, i) => i !== idx));

  const updateCriterion = (idx: number, field: keyof RubricCriterion, value: string | number) =>
    setCriteria(prev => prev.map((c, i) => i === idx ? { ...c, [field]: field === 'weight' ? parseFloat(String(value)) || 0 : value } : c));

  const handleSave = async () => {
    setError('');
    if (!name.trim()) { setError('Rubric name is required.'); return; }
    if (criteria.some(c => !c.name.trim())) { setError('All criteria must have a name.'); return; }
    if (!weightOk) { setError(`Weights must sum to 100. Current: ${totalWeight.toFixed(1)}`); return; }

    setSaving(true);
    try {
      let result: EvaluationRubric;
      if (existing) {
        const res = await updateRubric(existing.id, { name, criteria });
        result = res.data;
      } else {
        const res = await createRubric({ name, phase, criteria });
        result = res.data;
      }
      onSaved(result);
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Failed to save rubric.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header fields */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1.5">Rubric Name</label>
          <input
            className="w-full px-3 py-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
            placeholder="e.g. Prototyping Q1 Rubric"
            value={name}
            onChange={e => setName(e.target.value)}
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1.5">Phase</label>
          <select
            className="w-full px-3 py-2.5 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
            value={phase}
            onChange={e => setPhase(e.target.value as 'prototyping' | 'incubation')}
            disabled={!!existing}
          >
            <option value="prototyping">Prototyping</option>
            <option value="incubation">Incubation</option>
          </select>
        </div>
      </div>

      {/* Criteria rows */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <label className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Criteria</label>
          <span className={cn(
            'text-xs font-bold px-2 py-0.5 rounded-full',
            weightOk ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
          )}>
            {totalWeight.toFixed(0)}% / 100%
          </span>
        </div>

        <div className="space-y-2">
          {criteria.map((c, idx) => (
            <div key={idx} className="flex gap-2 items-start">
              <div className="flex-1 min-w-0">
                <input
                  className="w-full px-3 py-2 text-sm border border-border rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-primary/30"
                  placeholder="Criterion name (e.g. Innovation)"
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
                    placeholder="Wt%"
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
                <Trash2 size={15} />
              </button>
            </div>
          ))}
        </div>

        <button
          onClick={addCriterion}
          className="mt-3 flex items-center gap-1.5 text-xs font-bold text-primary hover:text-primary/80 transition"
        >
          <Plus size={14} /> Add Criterion
        </button>
      </div>

      {error && (
        <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-3">{error}</p>
      )}

      <div className="flex gap-3 justify-end pt-2">
        <button
          onClick={onCancel}
          className="px-5 py-2 text-sm font-bold border border-border rounded-xl hover:bg-secondary transition"
        >
          Cancel
        </button>
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 px-5 py-2 text-sm font-bold bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 transition disabled:opacity-60"
        >
          {saving ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
          {existing ? 'Save Changes' : 'Create Rubric'}
        </button>
      </div>
    </div>
  );
}
