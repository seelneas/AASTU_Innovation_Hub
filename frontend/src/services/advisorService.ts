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

// ── Resource Library ──────────────────────────────────────────────────────────

export interface AdvisorResource {
  id: string;
  advisor_id: string;
  startup_id: string;
  title: string;
  description: string | null;
  resource_type: 'video' | 'document' | 'video_link';
  file_url: string | null;
  file_name: string | null;
  file_size_bytes: number | null;
  video_url: string | null;
  advisor_name?: string;
  startup_name?: string;
  created_at: string;
}

export async function uploadResource(data: {
  startup_id: string;
  title: string;
  description?: string;
  resource_type: 'video' | 'document';
  file: File;
}): Promise<AdvisorResource> {
  const form = new FormData();
  form.append('startup_id', data.startup_id);
  form.append('title', data.title);
  if (data.description) form.append('description', data.description);
  form.append('resource_type', data.resource_type);
  form.append('file', data.file);
  const res = await api.post('/advisor/resources', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data.data;
}

export async function getAdvisorResources(startupId?: string): Promise<AdvisorResource[]> {
  const res = await api.get('/advisor/resources', { params: startupId ? { startup_id: startupId } : {} });
  return res.data.data;
}

export async function addVideoLink(data: {
  startup_id: string;
  title: string;
  description?: string;
  video_url: string;
}): Promise<AdvisorResource> {
  const res = await api.post('/advisor/resources/link', data);
  return res.data.data;
}

export async function deleteResource(id: string): Promise<void> {
  await api.delete(`/advisor/resources/${id}`);
}

export async function getStartupResources(startupId: string): Promise<AdvisorResource[]> {
  const res = await api.get('/advisor/resources/startup', { params: { startup_id: startupId } });
  return res.data.data;
}

// ── Coordinator Help Request ──────────────────────────────────────────────────

export interface AssignmentRequest {
  id: string;
  startup_id: string;
  innovator_id: string;
  message: string | null;
  status: 'pending' | 'fulfilled' | 'dismissed';
  rejection_count: number;
  fulfilled_by: string | null;
  fulfilled_by_name: string | null;
  fulfilled_at: string | null;
  created_at: string;
}

export async function requestCoordinatorHelp(message?: string): Promise<AssignmentRequest> {
  const res = await api.post('/advisor/assignment-request', { message });
  return res.data.data;
}

export async function getMyAssignmentRequest(): Promise<AssignmentRequest | null> {
  const res = await api.get('/advisor/assignment-request/mine');
  return res.data.data;
}

// ── BD Document Reviews ───────────────────────────────────────────────────────

export interface BdReviewComment {
  id: string;
  review_id: string;
  author_id: string;
  author_role: 'innovator' | 'advisor';
  comment: string;
  file_url: string | null;
  file_name: string | null;
  created_at: string;
}

export interface BdDocumentReview {
  id: string;
  startup_id: string;
  innovator_id: string;
  advisor_id: string | null;
  title: string;
  description: string | null;
  file_url: string;
  file_name: string;
  file_size_bytes: number | null;
  status: 'pending' | 'in_review' | 'reviewed' | 'revision_requested';
  submitted_at: string;
  updated_at: string;
  advisor_name?: string;
  startup_name?: string;
  innovator_name?: string;
  comments: BdReviewComment[];
}

export async function submitDocumentReview(data: {
  startup_id: string;
  title: string;
  description?: string;
  file: File;
}): Promise<BdDocumentReview> {
  const form = new FormData();
  form.append('startup_id', data.startup_id);
  form.append('title', data.title);
  if (data.description) form.append('description', data.description);
  form.append('file', data.file);
  const res = await api.post('/advisor/bd-reviews', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data.data;
}

export async function getMyReviewSubmissions(startupId: string): Promise<BdDocumentReview[]> {
  const res = await api.get('/advisor/bd-reviews/mine', { params: { startup_id: startupId } });
  return res.data.data;
}

export async function replyToReview(reviewId: string, comment: string, file?: File): Promise<BdReviewComment> {
  const form = new FormData();
  form.append('comment', comment);
  if (file) form.append('file', file);
  const res = await api.post(`/advisor/bd-reviews/${reviewId}/reply`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data.data;
}

export async function getReviewSubmissions(startupId?: string): Promise<BdDocumentReview[]> {
  const res = await api.get('/advisor/bd-reviews', { params: startupId ? { startup_id: startupId } : {} });
  return res.data.data;
}

export async function commentOnReview(
  reviewId: string,
  comment: string,
  status?: 'in_review' | 'reviewed' | 'revision_requested',
  file?: File,
): Promise<BdReviewComment> {
  const form = new FormData();
  form.append('comment', comment);
  if (status) form.append('status', status);
  if (file) form.append('file', file);
  const res = await api.post(`/advisor/bd-reviews/${reviewId}/comment`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data.data;
}
