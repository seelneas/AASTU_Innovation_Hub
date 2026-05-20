import api from '@/lib/api';
import type {
  InvestorApplication,
  InvestorApplicationStatus,
  InvestorCompany,
  InvestorInterest,
  InvestorInterestStatus,
  StartupForInvestor,
} from '@/types';

// ── Public: submit investor application (no auth needed) ──────────────────────

export async function submitInvestorApplication(
  formData: FormData
): Promise<{ id: string; status: string }> {
  const res = await api.post('/investor/apply', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data.data;
}

// ── INV: company profile ──────────────────────────────────────────────────────

export async function getMyCompany(): Promise<InvestorCompany> {
  const res = await api.get('/investor/me/company');
  return res.data.data;
}

export async function updateMyCompany(
  payload: Partial<Pick<InvestorCompany, 'description' | 'country' | 'city' | 'website_url' | 'investment_focus'>>
): Promise<InvestorCompany> {
  const res = await api.put('/investor/me/company', payload);
  return res.data.data;
}

// ── INV: browse startups seeking investment ───────────────────────────────────

export async function browseInvestableStartups(params?: {
  stage?: number;
}): Promise<StartupForInvestor[]> {
  const res = await api.get('/investor/startups', { params });
  return res.data.data;
}

// ── INV: investment interests ─────────────────────────────────────────────────

export async function expressInterest(payload: {
  startup_id: string;
  interest_type: string;
  message?: string;
  investment_range?: string;
}): Promise<InvestorInterest> {
  const res = await api.post('/investor/interests', payload);
  return res.data.data;
}

export async function getMyInterests(): Promise<InvestorInterest[]> {
  const res = await api.get('/investor/interests');
  return res.data.data;
}

export async function getInterestDetail(id: string): Promise<InvestorInterest> {
  const res = await api.get(`/investor/interests/${id}`);
  return res.data.data;
}

// ── UIL: investor applications ────────────────────────────────────────────────

export async function listInvestorApplications(params?: {
  status?: InvestorApplicationStatus;
  search?: string;
}): Promise<InvestorApplication[]> {
  const res = await api.get('/uil/investor-applications', { params });
  return res.data.data;
}

export async function getInvestorApplicationDetail(id: string): Promise<InvestorApplication> {
  const res = await api.get(`/uil/investor-applications/${id}`);
  return res.data.data;
}

export async function reviewInvestorApplication(
  id: string,
  payload: {
    status: 'approved' | 'rejected' | 'under_review';
    reviewer_notes?: string;
  }
): Promise<{ id: string; status: string; created_user_id: string | null }> {
  const res = await api.patch(`/uil/investor-applications/${id}/review`, payload);
  return res.data.data;
}

// ── UIL: investor interests ───────────────────────────────────────────────────

export async function listAllInvestorInterests(params?: {
  status?: InvestorInterestStatus;
}): Promise<InvestorInterest[]> {
  const res = await api.get('/uil/investor-interests', { params });
  return res.data.data;
}

export async function updateInvestorInterestStatus(
  id: string,
  payload: { status: InvestorInterestStatus; uil_notes?: string }
): Promise<InvestorInterest> {
  const res = await api.patch(`/uil/investor-interests/${id}`, payload);
  return res.data.data;
}

// ── Coordinator: toggle seeking_investment flag ───────────────────────────────

export async function toggleSeekingInvestment(
  startupId: string,
  seeking: boolean
): Promise<{ id: string; name: string; seeking_investment: boolean }> {
  const res = await api.patch(`/coordinator/startups/${startupId}/seeking-investment`, {
    seeking_investment: seeking,
  });
  return res.data.data;
}
