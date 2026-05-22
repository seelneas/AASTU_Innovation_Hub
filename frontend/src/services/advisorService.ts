import api from '@/lib/api';
import type { AdvisorProfile, AdvisorConnection } from '@/types';

// ── Advisor Profile ───────────────────────────────────────────────────────────

export async function getMyAdvisorProfile(): Promise<AdvisorProfile> {
  const res = await api.get('/advisor/profile');
  return res.data.data;
}

export async function updateMyAdvisorProfile(payload: Partial<AdvisorProfile>): Promise<AdvisorProfile> {
  const res = await api.put('/advisor/profile', payload);
  return res.data.data;
}

// ── Browse ────────────────────────────────────────────────────────────────────

export async function listAvailableAdvisors(params?: { department?: string; expertise?: string }): Promise<AdvisorProfile[]> {
  const res = await api.get('/advisor/available', { params });
  return res.data.data;
}

// ── Connections ───────────────────────────────────────────────────────────────

export async function requestConnection(advisor_id: string, message?: string): Promise<AdvisorConnection> {
  const res = await api.post('/advisor/connections/request', { advisor_id, message });
  return res.data.data;
}

export async function getIncomingConnections(): Promise<AdvisorConnection[]> {
  const res = await api.get('/advisor/connections/incoming');
  return res.data.data;
}

export async function respondConnection(id: string, status: 'accepted' | 'declined'): Promise<AdvisorConnection> {
  const res = await api.patch(`/advisor/connections/${id}`, { status });
  return res.data.data;
}

export async function getMyConnections(): Promise<AdvisorConnection[]> {
  const res = await api.get('/advisor/connections/mine');
  return res.data.data;
}

export async function getAdvisorStartups() {
  const res = await api.get('/advisor/my-startups');
  return res.data.data;
}

// ── Advisor: Browse & self-request incubation projects ────────────────────────

export async function browseIncubationProjects(): Promise<import('@/types').IncubationProject[]> {
  const res = await api.get('/advisor/projects');
  return res.data.data;
}

export async function requestToAdvise(startup_id: string, message?: string): Promise<AdvisorConnection> {
  const res = await api.post('/advisor/connections/offer', { startup_id, message });
  return res.data.data;
}

// ── Meetings ──────────────────────────────────────────────────────────────────

export interface AdvisorMeeting {
  id: string;
  advisor_id: string;
  startup_id: string;
  title: string;
  description: string | null;
  scheduled_at: string;
  duration_minutes: number;
  location: string | null;
  status: 'scheduled' | 'completed' | 'cancelled';
  created_at: string;
}

export async function scheduleMeeting(data: {
  startup_id: string;
  title: string;
  description?: string;
  scheduled_at: string;
  duration_minutes: number;
  location?: string;
}): Promise<AdvisorMeeting> {
  const res = await api.post('/advisor/meetings', data);
  return res.data.data;
}

export async function getMeetings(startupId: string): Promise<AdvisorMeeting[]> {
  const res = await api.get('/advisor/meetings', { params: { startup_id: startupId } });
  return res.data.data;
}

export async function cancelMeeting(meetingId: string): Promise<AdvisorMeeting> {
  const res = await api.patch(`/advisor/meetings/${meetingId}/cancel`);
  return res.data.data;
}

export async function getStartupMeetings(startupId: string): Promise<AdvisorMeeting[]> {
  const res = await api.get('/advisor/meetings/my-startup', { params: { startup_id: startupId } });
  return res.data.data;
}

// ── Innovator: View and respond to advisor-initiated requests ─────────────────

export async function getAdvisorOffers(): Promise<AdvisorConnection[]> {
  const res = await api.get('/advisor/connections/offers');
  return res.data.data;
}

export async function respondToAdvisorOffer(id: string, status: 'accepted' | 'declined'): Promise<AdvisorConnection> {
  const res = await api.patch(`/advisor/connections/${id}/respond`, { status });
  return res.data.data;
}
