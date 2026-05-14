import api from '@/lib/api';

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
  created_at: string;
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
}

export interface DemoResultPayload {
  startup_id: string;
  rank?: number;
  total_score?: number;
  judge_notes?: string;
  is_winner: boolean;
}

export const listEvents = (phase?: string): Promise<{ data: EventItem[] }> =>
  api.get('/events', { params: phase ? { phase } : {} }).then(r => r.data);

export const createEvent = (payload: CreateEventPayload): Promise<{ data: EventItem }> =>
  api.post('/events', payload).then(r => r.data);

export const getEvent = (id: string): Promise<{ data: EventItem & { registrations: { user_id: string; full_name: string; email: string; role: string }[] } }> =>
  api.get(`/events/${id}`).then(r => r.data);

export const registerForEvent = (id: string): Promise<{ success: boolean }> =>
  api.post(`/events/${id}/register`).then(r => r.data);

export const cancelRegistration = (id: string): Promise<{ success: boolean }> =>
  api.delete(`/events/${id}/register`).then(r => r.data);

export const submitDemoResults = (id: string, results: DemoResultPayload[]): Promise<{ success: boolean; winners_count: number }> =>
  api.patch(`/events/${id}/demo-results`, { results }).then(r => r.data);

export const getDemoResults = (id: string): Promise<{ data: DemoResult[] }> =>
  api.get(`/events/${id}/demo-results`).then(r => r.data);
