import api from '@/lib/api';

export interface Partner {
  id: string;
  name: string;
  sector: string;
  contact: string;
  email: string;
  status: 'active' | 'inactive';
}

export interface Introduction {
  id: string;
  startup_name: string;
  partner_name: string;
  sector: string;
  status: 'proposed' | 'meeting_scheduled' | 'deal_in_progress' | 'partnership_formed';
  notes: string;
  date: string;
  startup_id: string;
  partner_id: string;
}

export interface IncubatingStartup {
  id: string;
  name: string;
  department: string;
}

export async function getPartners(): Promise<Partner[]> {
  const res = await api.get('/uil/partners');
  return res.data.data;
}

export async function addPartner(payload: {
  name: string;
  sector: string;
  contact_phone?: string;
  email?: string;
}): Promise<Partner> {
  const res = await api.post('/uil/partners', payload);
  return res.data.data;
}

export async function getIntroductions(): Promise<Introduction[]> {
  const res = await api.get('/uil/introductions');
  return res.data.data;
}

export async function addIntroduction(payload: {
  startup_id: string;
  partner_id: string;
  notes?: string;
}): Promise<Introduction> {
  const res = await api.post('/uil/introductions', payload);
  return res.data.data;
}

export async function updateIntroductionStatus(
  id: string,
  status: Introduction['status'],
  notes?: string
): Promise<Introduction> {
  const res = await api.patch(`/uil/introductions/${id}/status`, { status, notes });
  return res.data.data;
}

export async function getIncubatingStartups(): Promise<IncubatingStartup[]> {
  const res = await api.get('/uil/incubating-startups');
  return res.data.data;
}
