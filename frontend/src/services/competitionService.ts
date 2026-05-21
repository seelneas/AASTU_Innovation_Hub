import api from '@/lib/api';

export interface EligibilityDetail {
  cycle_label: string;
  avg_score: number | null;
  passing_mark: number;
  passed: boolean;
}

export interface InnovatorCompetition {
  id: string;
  name: string;
  description: string | null;
  date: string;
  max_winners: number;
  grant_limit: number;
  status: 'upcoming' | 'active' | 'completed';
  winners_selected: boolean;
  participant_count: number;
  is_registered: boolean;
  is_winner: boolean;
  can_register: boolean;
}

export async function getOpenCompetitions(): Promise<{
  competitions: InnovatorCompetition[];
  startup_id: string | null;
  eligible: boolean;
  eligibility_details: EligibilityDetail[];
}> {
  const res = await api.get('/users/competitions');
  return {
    competitions: res.data.data,
    startup_id: res.data.startup_id,
    eligible: res.data.eligible ?? true,
    eligibility_details: res.data.eligibility_details ?? [],
  };
}

export async function registerForCompetition(competitionId: string): Promise<void> {
  await api.post(`/users/competitions/${competitionId}/register`);
}

export async function unregisterFromCompetition(competitionId: string): Promise<void> {
  await api.delete(`/users/competitions/${competitionId}/register`);
}
