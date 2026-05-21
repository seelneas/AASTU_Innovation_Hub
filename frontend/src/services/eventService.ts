import api from '@/lib/api';

export type EventAudienceMode = 'mandatory' | 'optional';
export type AttendanceStatus = 'present' | 'absent' | 'excused';

export interface EventItem {
  id: string;
  title: string;
  description: string | null;
  event_type: 'training' | 'workshop' | 'demo_day' | 'competition' | 'other';
  phase: 'prototyping' | 'incubation';
  date: string;
  location: string | null;
  organizer_id: string;
  organizer_name: string | null;
  max_attendees: number | null;
  is_demo_day: boolean;
  rubric_id: string | null;
  rubric_name: string | null;
  registration_count: number;
  mandatory_count?: number;
  present_count?: number;
  audience_mode: EventAudienceMode;
  pipeline_stages: number[];
  requires_bus: boolean;
  created_at: string;
  is_mandatory_for_me?: boolean;
  is_registered?: boolean;
  my_registration_id?: string | null;
  my_registration_type?: string | null;
  my_rsvp_status?: string | null;
  my_needs_bus?: boolean;
  my_contact_phone?: string | null;
  my_acknowledged_at?: string | null;
  my_attendance_status?: AttendanceStatus | null;
}

export interface AttendanceRosterEntry {
  user_id: string;
  startup_id: string | null;
  startup_name: string | null;
  full_name: string;
  email: string;
  pipeline_stage: number | null;
  pipeline_stage_label?: string;
  registration_type: 'mandatory' | 'rsvp';
  rsvp_status: string;
  needs_bus: boolean;
  contact_phone: string | null;
  acknowledged_at: string | null;
  attendance_status: AttendanceStatus | null;
  on_bus: boolean | null;
  called: boolean;
  notes: string | null;
  checked_in_at: string | null;
}

export interface DemoResult {
  startup_id: string;
  startup_name: string;
  founder_name: string;
  department: string;
  rank: number | null;
  total_score: number | null;
  judge_notes: string | null;
  is_winner: boolean;
}

export interface CreateEventPayload {
  title: string;
  description?: string;
  event_type: EventItem['event_type'];
  phase: EventItem['phase'];
  date: string;
  location?: string;
  max_attendees?: number;
  is_demo_day?: boolean;
  rubric_id?: string;
  audience_mode?: EventAudienceMode;
  pipeline_stages?: number[];
  requires_bus?: boolean;
}

export interface DemoResultPayload {
  startup_id: string;
  rank?: number;
  total_score?: number;
  judge_notes?: string;
  is_winner: boolean;
}

export interface RegisterEventPayload {
  needs_bus?: boolean;
  contact_phone?: string;
}

export interface AttendanceUpdateRecord {
  startup_id?: string | null;
  user_id: string;
  status: AttendanceStatus;
  needs_bus?: boolean;
  on_bus?: boolean | null;
  called?: boolean;
  notes?: string;
}

export const PIPELINE_STAGE_OPTIONS = [
  { value: 2, label: 'Stage 2 — Prototyping' },
  { value: 3, label: 'Stage 3 — Competition' },
  { value: 4, label: 'Stage 4 — Incubation' },
  { value: 5, label: 'Stage 5 — Graduated' },
] as const;

export const listEvents = (phase?: string): Promise<{ data: EventItem[] }> =>
  api.get('/events', { params: phase ? { phase } : {} }).then(r => r.data);

export const createEvent = (payload: CreateEventPayload): Promise<{ data: EventItem }> =>
  api.post('/events', payload).then(r => r.data);

export const getEvent = (id: string): Promise<{ data: EventItem & { registrations: unknown[] } }> =>
  api.get(`/events/${id}`).then(r => r.data);

export const registerForEvent = (id: string, payload?: RegisterEventPayload): Promise<{ success: boolean }> =>
  api.post(`/events/${id}/register`, payload || {}).then(r => r.data);

export const cancelRegistration = (id: string): Promise<{ success: boolean }> =>
  api.delete(`/events/${id}/register`).then(r => r.data);

export const acknowledgeEvent = (id: string): Promise<{ success: boolean }> =>
  api.post(`/events/${id}/acknowledge`).then(r => r.data);

export const getAttendanceRoster = (id: string): Promise<{ data: { event: EventItem; roster: AttendanceRosterEntry[] } }> =>
  api.get(`/events/${id}/attendance-roster`).then(r => r.data);

export const updateAttendance = (id: string, records: AttendanceUpdateRecord[]): Promise<{ success: boolean }> =>
  api.patch(`/events/${id}/attendance`, { records }).then(r => r.data);

export const submitDemoResults = (id: string, results: DemoResultPayload[]): Promise<{ success: boolean; winners_count: number }> =>
  api.patch(`/events/${id}/demo-results`, { results }).then(r => r.data);

export const getDemoResults = (id: string): Promise<{ data: DemoResult[] }> =>
  api.get(`/events/${id}/demo-results`).then(r => r.data);
