import api from '@/lib/api';
import type { IncubationDocument, DocType, ProposalComment, AwardLetter, AwardLetterPrefill } from '@/types';

export async function getDocuments(startupId: string): Promise<IncubationDocument[]> {
  const res = await api.get(`/incubation/documents/${startupId}`);
  return res.data.data;
}

export async function saveDocument(startupId: string, docType: DocType, form_data: Record<string, unknown>): Promise<IncubationDocument> {
  const res = await api.put(`/incubation/documents/${startupId}/${docType}`, { form_data });
  return res.data.data;
}

export async function submitDocument(startupId: string, docType: DocType): Promise<IncubationDocument> {
  const res = await api.post(`/incubation/documents/${startupId}/${docType}/submit`);
  return res.data.data;
}

export async function signDocument(startupId: string, docType: DocType, signature_data: string): Promise<IncubationDocument> {
  const res = await api.patch(`/incubation/documents/${startupId}/${docType}/sign`, { signature_data });
  return res.data.data;
}

export async function reviewDocument(
  id: string,
  status: 'approved' | 'revision_requested' | 'rejected',
  mentor_comments?: string
): Promise<IncubationDocument> {
  const res = await api.patch(`/incubation/documents/${id}/review`, { status, mentor_comments });
  return res.data.data;
}

export async function getMentorReviewQueue(): Promise<(IncubationDocument & { startup_name: string })[]> {
  const res = await api.get('/incubation/review-queue');
  return res.data.data;
}

export async function getMentorReviewedDocs(): Promise<(IncubationDocument & { startup_name: string; innovator_name?: string })[]> {
  const res = await api.get('/incubation/reviewed-docs');
  return res.data.data;
}

export async function getMentorCompletedAgreements(): Promise<(IncubationDocument & { startup_name: string; startup_id: string; innovator_name?: string })[]> {
  const res = await api.get('/incubation/completed-agreements');
  return res.data.data;
}

export async function getPendingAgreementLetters(): Promise<(IncubationDocument & { startup_name: string; startup_id: string })[]> {
  const res = await api.get('/incubation/agreement-letters/pending-signature');
  return res.data.data;
}

export interface MentorAgreementStartup {
  startup_id: string;
  startup_name: string;
  innovator_name: string;
  proposal_status: string | null;
  budget_status: string | null;
  agreement_status: string | null;
  agreement_form_data: string | null;
}

export async function getMentorAgreementStartups(): Promise<MentorAgreementStartup[]> {
  const res = await api.get('/incubation/mentor-agreement-startups');
  return res.data.data;
}

export async function mentorGenerateAgreementLetter(startupId: string, formData: Record<string, unknown>): Promise<IncubationDocument> {
  const res = await api.post(`/incubation/documents/${startupId}/agreement-letter/mentor-generate`, { form_data: formData });
  return res.data.data;
}

// ── Agreement Letter PDF flow ─────────────────────────────────────────────────

function getAuthToken(): string {
  return localStorage.getItem('aastu_access_token') || sessionStorage.getItem('aastu_access_token') || '';
}

export function getAgreementPdfUrl(startupId: string): string {
  const token = getAuthToken();
  return `${api.defaults.baseURL}/incubation/documents/${startupId}/agreement/pdf?token=${encodeURIComponent(token)}`;
}

export async function uploadAgreementPdf(startupId: string, file: File): Promise<IncubationDocument> {
  const body = new FormData();
  body.append('agreement_pdf', file);
  const res = await api.post(`/incubation/documents/${startupId}/agreement/upload-pdf`, body, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data.data;
}

// ── Detailed Proposal PDF flow ────────────────────────────────────────────────

export function getProposalTemplatePath(): string {
  return `${api.defaults.baseURL}/incubation/template/proposal`;
}

export function getProposalPdfUrl(startupId: string): string {
  const token = getAuthToken();
  return `${api.defaults.baseURL}/incubation/documents/${startupId}/proposal/pdf?token=${encodeURIComponent(token)}`;
}

export async function uploadProposalPdf(startupId: string, file: File): Promise<IncubationDocument> {
  const body = new FormData();
  body.append('proposal_pdf', file);
  const res = await api.post(`/incubation/documents/${startupId}/proposal/upload`, body, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data.data;
}

export async function submitProposalToAdvisor(startupId: string): Promise<IncubationDocument> {
  const res = await api.post(`/incubation/documents/${startupId}/proposal/submit-to-advisor`);
  return res.data.data;
}

export async function saveAdvisorComments(
  startupId: string,
  comments: Pick<ProposalComment, 'section' | 'text'>[]
): Promise<IncubationDocument> {
  const res = await api.patch(`/incubation/documents/${startupId}/proposal/comments`, { comments });
  return res.data.data;
}

// ── Award Letter ──────────────────────────────────────────────────────────────

export async function getAwardLetterPrefill(startupId: string): Promise<AwardLetterPrefill> {
  const res = await api.get(`/incubation/documents/${startupId}/award-letter/prefill`);
  return res.data.data;
}

export async function issueAwardLetter(
  startupId: string,
  form_data: Record<string, unknown>
): Promise<AwardLetter> {
  const res = await api.post(`/incubation/documents/${startupId}/award-letter`, { form_data });
  return res.data.data;
}

export async function getAwardLetter(startupId: string): Promise<AwardLetter> {
  const res = await api.get(`/incubation/documents/${startupId}/award-letter`);
  return res.data.data;
}

export async function getAllAwardLetters(): Promise<(AwardLetter & { startup_name: string; startup_id: string; innovator_name: string })[]> {
  const res = await api.get('/incubation/award-letters');
  return res.data.data;
}

export function getAwardLetterPdfUrl(startupId: string): string {
  const token = getAuthToken();
  return `${api.defaults.baseURL}/incubation/documents/${startupId}/award-letter/pdf?token=${encodeURIComponent(token)}`;
}

/** Fetch any PDF endpoint via axios (auth header) and return a same-origin blob URL safe for iframes. */
export async function fetchPdfBlobUrl(endpoint: string): Promise<string> {
  const res = await api.get(endpoint, { responseType: 'blob' });
  return URL.createObjectURL(res.data);
}
