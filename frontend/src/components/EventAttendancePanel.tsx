import { useEffect, useState } from 'react';
import { Loader2, X, Bus, Phone, CheckCircle2, AlertCircle } from 'lucide-react';
import {
  getAttendanceRoster,
  updateAttendance,
  type AttendanceRosterEntry,
  type AttendanceStatus,
  type EventItem,
} from '@/services/eventService';
import { cn } from '@/lib/utils';

type LocalRecord = AttendanceRosterEntry & {
  draft_status: AttendanceStatus;
  draft_on_bus: boolean | null;
  draft_called: boolean;
  draft_notes: string;
};

export function EventAttendancePanel({
  eventId,
  onClose,
}: {
  eventId: string;
  onClose: () => void;
}) {
  const [event, setEvent] = useState<EventItem | null>(null);
  const [roster, setRoster] = useState<LocalRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<'all' | 'bus' | 'missing'>('all');

  useEffect(() => {
    setLoading(true);
    getAttendanceRoster(eventId)
      .then((res) => {
        setEvent(res.data.event);
        setRoster(
          res.data.roster.map((r) => ({
            ...r,
            draft_status: (r.attendance_status as AttendanceStatus) || 'absent',
            draft_on_bus: r.on_bus,
            draft_called: r.called ?? false,
            draft_notes: r.notes || '',
          }))
        );
      })
      .catch(() => setError('Failed to load roster.'))
      .finally(() => setLoading(false));
  }, [eventId]);

  const busCount = roster.filter((r) => r.needs_bus).length;
  const missingCount = roster.filter(
    (r) =>
      r.draft_status === 'absent' ||
      (r.needs_bus && r.draft_on_bus !== true && r.draft_status !== 'excused')
  ).length;

  const filtered = roster.filter((r) => {
    if (filter === 'bus') return r.needs_bus;
    if (filter === 'missing') {
      return (
        r.draft_status === 'absent' ||
        (r.needs_bus && r.draft_on_bus !== true && r.draft_status !== 'excused')
      );
    }
    return true;
  });

  const handleSave = async () => {
    if (roster.length === 0) {
      setError('No one is on the roster for this event yet.');
      return;
    }

    const records = roster
      .filter((r) => r.user_id)
      .map((r) => ({
        startup_id: r.startup_id || undefined,
        user_id: r.user_id,
        status: r.draft_status,
        needs_bus: r.needs_bus,
        on_bus: r.needs_bus ? r.draft_on_bus : null,
        called: r.needs_bus ? r.draft_called : false,
        notes: r.draft_notes || undefined,
      }));

    if (records.length === 0) {
      setError('No registrants to save.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      await updateAttendance(eventId, records);
      onClose();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message;
      setError(msg || 'Failed to save roster.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50">
      <div className="bg-card border border-border w-full sm:max-w-3xl max-h-[90vh] rounded-t-2xl sm:rounded-2xl flex flex-col shadow-xl">
        <div className="flex items-center justify-between p-5 border-b border-border shrink-0">
          <div>
            <h3 className="font-black text-foreground">Roster &amp; bus tracking</h3>
            <p className="text-xs text-muted-foreground mt-0.5 truncate">{event?.title}</p>
            <p className="text-[10px] text-muted-foreground mt-1 max-w-md">
              Mark who was called and boarded the bus. Use Present / Absent for who actually attended.
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-lg hover:bg-secondary">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-border flex gap-2 flex-wrap shrink-0">
          {(['all', 'bus', 'missing'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={cn(
                'text-xs font-bold px-3 py-1.5 rounded-lg border transition',
                filter === f ? 'bg-primary text-primary-foreground border-primary' : 'border-border text-muted-foreground'
              )}
            >
              {f === 'all' ? `All (${roster.length})` : f === 'bus' ? `Bus RSVP (${busCount})` : `Missing (${missingCount})`}
            </button>
          ))}
          <span className="text-xs text-muted-foreground self-center ml-auto">
            {roster.filter((r) => r.draft_status === 'present').length} present
          </span>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="animate-spin text-primary" />
            </div>
          ) : filtered.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">No entries in this view.</p>
          ) : (
            filtered.map((r) => (
              <div key={r.user_id} className="border border-border rounded-xl p-4 space-y-3 bg-secondary/20">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-foreground truncate">
                      {r.startup_name || r.full_name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {r.full_name} · {r.pipeline_stage_label || '—'}
                      {r.registration_type === 'mandatory' && (
                        <span className="ml-1 text-amber-600 font-bold">Required</span>
                      )}
                      {r.rsvp_status === 'confirmed' && (
                        <span className="ml-1 text-green-600 font-bold">RSVP ✓</span>
                      )}
                    </p>
                    {(r.needs_bus || r.contact_phone) && (
                      <div className="flex flex-wrap gap-2 mt-1.5">
                        {r.needs_bus && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-full">
                            <Bus className="w-3 h-3" /> Bus pickup
                          </span>
                        )}
                        {r.contact_phone && (
                          <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
                            <Phone className="w-3 h-3" /> {r.contact_phone}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {r.needs_bus && (
                  <div className="flex flex-wrap gap-3 p-3 rounded-lg bg-primary/5 border border-primary/20 text-xs">
                    <label className="flex items-center gap-2 cursor-pointer font-semibold text-foreground">
                      <input
                        type="checkbox"
                        checked={r.draft_called}
                        onChange={(e) =>
                          setRoster((prev) =>
                            prev.map((x) =>
                              x.user_id === r.user_id ? { ...x, draft_called: e.target.checked } : x
                            )
                          )
                        }
                      />
                      Called
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer font-semibold text-foreground">
                      <input
                        type="checkbox"
                        checked={r.draft_on_bus === true}
                        onChange={(e) =>
                          setRoster((prev) =>
                            prev.map((x) =>
                              x.user_id === r.user_id ? { ...x, draft_on_bus: e.target.checked } : x
                            )
                          )
                        }
                      />
                      On bus
                    </label>
                    {r.draft_called && r.draft_on_bus !== true && (
                      <span className="text-amber-600 font-bold self-center">Awaiting pickup</span>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  <span className="text-[10px] font-bold uppercase text-muted-foreground w-full">Attendance</span>
                  {(['present', 'absent', 'excused'] as AttendanceStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() =>
                        setRoster((prev) =>
                          prev.map((x) => (x.user_id === r.user_id ? { ...x, draft_status: st } : x))
                        )
                      }
                      className={cn(
                        'text-xs font-bold px-3 py-1.5 rounded-lg border capitalize transition',
                        r.draft_status === st
                          ? st === 'present'
                            ? 'bg-green-100 text-green-800 border-green-300 dark:bg-green-950 dark:text-green-300 dark:border-green-800'
                            : st === 'excused'
                              ? 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-800'
                              : 'bg-red-100 text-red-800 border-red-300 dark:bg-red-950 dark:text-red-300 dark:border-red-800'
                          : 'border-border text-muted-foreground'
                      )}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>

        {error && (
          <p className="px-5 text-sm text-destructive flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" /> {error}
          </p>
        )}

        <div className="p-5 border-t border-border flex gap-3 justify-end shrink-0">
          <button type="button" onClick={onClose} className="px-5 py-2 text-sm font-bold border border-border rounded-xl">
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || loading || roster.length === 0}
            className="flex items-center gap-2 px-5 py-2 text-sm font-bold bg-primary text-primary-foreground rounded-xl disabled:opacity-60"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
            Save roster
          </button>
        </div>
      </div>
    </div>
  );
}
