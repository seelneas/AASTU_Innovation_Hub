import api from '@/lib/api';
import type { AdvisorInvite, AdvisorProfile, AdvisorConnection } from '@/types';

// ── Coordinator ───────────────────────────────────────────────────────────────

export async function generateInvite(email?: string, expires_in_days = 7): Promise<AdvisorInvite> {
  const res = await api.post('/advisor/invite', { email, expires_in_days });
  return res.data.data;
}

export async function listInvites(): Promise<AdvisorInvite[]> {
  const res = await api.get('/advisor/invites');
  return res.data.data;
}

// ── Public: invite token validation & registration ────────────────────────────

export async function validateInviteToken(token: string): Promise<{ email: string | null; expires_at: string }> {
  const res = await api.get(`/advisor/invite/validate/${token}`);
  return res.data.data;
}

export async function registerViaInvite(payload: {
  token: string;
  full_name: string;
  email: string;
  password: string;
  department?: string;
  phone?: string;
  institution?: string;
}) {
  const res = await api.post('/advisor/register', payload);
  return res.data;
}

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

// ── Innovator: View and respond to advisor-initiated requests ─────────────────

export async function getAdvisorOffers(): Promise<AdvisorConnection[]> {
  const res = await api.get('/advisor/connections/offers');
  return res.data.data;
}

export async function respondToAdvisorOffer(id: string, status: 'accepted' | 'declined'): Promise<AdvisorConnection> {
  const res = await api.patch(`/advisor/connections/${id}/respond`, { status });
  return res.data.data;
}
