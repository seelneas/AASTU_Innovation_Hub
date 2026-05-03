import api from '@/lib/api';

export interface Competition {
  id: string;
  name: string;
  date: string;
  status: 'upcoming' | 'active' | 'completed';
  created_at: string;
}

export interface PitchEvaluation {
  id: string;
  project_id: string;
  competition_id: string;
  judge_id: string;
  score: number;
  feedback: string;
}

export const competitionService = {
  async getCompetitions(): Promise<Competition[]> {
    const response = await api.get('/competitions');
    return response.data.data;
  },

  async createCompetition(data: { name: string; date: string }): Promise<Competition> {
    const response = await api.post('/competitions', data);
    return response.data.data;
  },

  async submitPitchScore(competitionId: string, data: { project_id: string; score: number; feedback: string }): Promise<PitchEvaluation> {
    const response = await api.post(`/competitions/${competitionId}/evaluate`, data);
    return response.data.data;
  },

  async finalizeCompetition(competitionId: string, data: { winning_project_ids: string[] }): Promise<any> {
    const response = await api.post(`/competitions/${competitionId}/finalize`, data);
    return response.data;
  }
};
