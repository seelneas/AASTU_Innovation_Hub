import api from '@/lib/api';
import type { GrantSummary, GrantRequest, GrantEvidence } from '@/types';

export async function getGrants(startupId: string): Promise<GrantSummary> {
  const res = await api.get(`/grants/${startupId}`);
  return res.data.data;
}

export async function createGrantRequest(
  startupId: string,
  payload: { amount: number; purpose: string; budget_breakdown?: unknown }
): Promise<GrantRequest> {
  const res = await api.post(`/grants/${startupId}/request`, payload);
  return res.data.data;
}

export async function forwardGrant(id: string): Promise<GrantRequest> {
  const res = await api.patch(`/grants/${id}/forward`);
  return res.data.data;
}

export async function approveGrant(
  id: string,
  status: 'approved' | 'rejected',
  approver_notes?: string
): Promise<GrantRequest> {
  const res = await api.patch(`/grants/${id}/approve`, { status, approver_notes });
  return res.data.data;
}

export async function getPendingGrants(): Promise<GrantRequest[]> {
  const res = await api.get('/grants/pending');
  return res.data.data;
}

export async function getAllGrants(): Promise<GrantRequest[]> {
  const res = await api.get('/grants/all');
  return res.data.data;
}


export async function submitEvidence(
  requestId: string,
  formData: FormData
): Promise<GrantEvidence> {
  const res = await api.post(`/grants/${requestId}/evidence`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data.data;
}

export function evidenceFileUrl(evidenceId: string, fileIndex: number): string {
  return `/api/v1/grants/evidence/${evidenceId}/file/${fileIndex}`;
}

export async function getEvidence(requestId: string): Promise<GrantEvidence[]> {
  const res = await api.get(`/grants/${requestId}/evidence`);
  return res.data.data;
}

export interface StartupProfile {
  id: string;
  name: string;
  founder_name: string;
  department: string | null;
  email: string | null;
  pipeline_stage: number;
  pipeline_status: string;
  is_competition_winner: boolean;
  budget_requested: number | null;
  budget_approved: number | null;
  grant_total: number | null;
  grant_used: number | null;
  profit_share_total: number;
  notes: string | null;
  advisor_name: string | null;
  advisor_email: string | null;
  created_at: string;
  grant_history: Array<{
    id: string;
    amount: number;
    purpose: string;
    status: string;
    created_at: string;
    approved_at: string | null;
    approver_notes: string | null;
    approver_name: string | null;
  }>;
}

export async function getStartupProfile(startupId: string): Promise<StartupProfile> {
  const res = await api.get(`/grants/startup-profile/${startupId}`);
  return res.data.data;
}

export async function getMentorEvidenceQueue(): Promise<GrantEvidence[]> {
  const res = await api.get('/grants/evidence-queue');
  return res.data.data;
}

export async function getMentorCompletedEvidence(): Promise<GrantEvidence[]> {
  const res = await api.get('/grants/evidence-completed');
  return res.data.data;
}

export async function verifyEvidence(evidenceId: string, status: 'verified' | 'rejected'): Promise<GrantEvidence> {
  const res = await api.patch(`/grants/evidence/${evidenceId}/verify`, { status });
  return res.data.data;
}
