import api from '@/lib/api';

export interface ScrapedOpportunity {
  title: string;
  type: 'hackathon' | 'grant' | 'competition' | 'conference' | 'other';
  description: string;
  deadline: string | null;
  url: string;
  source: string;
  relevance_score: number;
}

export interface PublishedOpportunity {
  id: string;
  title: string;
  description: string | null;
  type: 'hackathon' | 'grant' | 'competition' | 'conference' | 'other';
  deadline: string | null;
  url: string | null;
  source: string | null;
  posted_by: string | null;
  posted_by_name: string | null;
  created_at: string;
}

export interface ScrapeResult {
  opportunities: ScrapedOpportunity[];
  total: number;
}

export interface PublishPayload {
  title: string;
  description: string;
  type: string;
  deadline: string | null;
  url: string;
  source: string;
}

export async function scrapeOpportunities(keywords?: string[]): Promise<{ data: ScrapeResult }> {
  const params = keywords?.length ? `?keywords=${keywords.join(',')}` : '';
  const res = await api.get(`/opportunities/scrape${params}`);
  return res.data;
}

export async function listOpportunities(): Promise<{ data: PublishedOpportunity[] }> {
  const res = await api.get('/opportunities');
  return res.data;
}

export async function publishOpportunity(payload: PublishPayload) {
  const res = await api.post('/opportunities/publish', payload);
  return res.data;
}

export async function deleteOpportunity(id: string) {
  const res = await api.delete(`/opportunities/${id}`);
  return res.data;
}
