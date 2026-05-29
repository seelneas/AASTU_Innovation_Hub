import api from '@/lib/api';

// ── Types ────────────────────────────────────────────────────────────────────

export type PipelineStatus =
  | 'submitted' | 'under_review' | 'approved'           // stages 0–1 (applications)
  | 'prototyping' | 'competition_ready' | 'competition_winner'
  | 'incubating' | 'graduated';

export type CompetitionStatus = 'upcoming' | 'active' | 'completed';
export type BudgetStatus = 'pending' | 'forwarded_uil' | 'forwarded_vp' | 'approved' | 'rejected';

export interface PipelineItem {
  id: string;
  name: string;
  founder_name: string;
  department: string | null;
  application_area: string | null;
  email: string | null;
  pipeline_stage: number;
  pipeline_status: PipelineStatus;
  is_competition_winner: boolean;
  advisor_id: string | null;
  advisor_name: string | null;
  budget_requested: number | null;
  budget_approved: number | null;
  profit_share_total: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
  record_type: 'startup' | 'application';
  seeking_investment?: boolean;
}

export interface CompetitionParticipant {
  competition_id: string;
  startup_id: string;
  startup_name: string;
  founder_name: string;
  is_winner: boolean;
}

export interface Competition {
  id: string;
  name: string;
  description: string | null;
  date: string;
  max_winners: number;
  grant_limit: number;
  incubation_duration_months: number;
  status: CompetitionStatus;
  created_by: string;
  winners_selected: boolean;
  participant_count: number;
  winner_count: number;
  participants: CompetitionParticipant[];
  created_at: string;
  updated_at: string;
}

export interface BudgetRequest {
  id: string;
  amount: number;
  category: string;
  description: string | null;
  status: BudgetStatus;
  requested_at: string;
  coordinator_forwarded_at: string | null;
}


export interface AdvisorWithStartups {
  id: string;
  full_name: string;
  email: string;
  department: string | null;
  assigned_startups: number;
  startups: Array<{ id: string; name: string; pipeline_stage: number }>;
}

export interface AdvisorAssignmentRequest {
  id: string;
  startup_id: string;
  innovator_id: string;
  startup_name: string;
  startup_department: string | null;
  pipeline_stage: number;
  pipeline_status: string;
  innovator_name: string;
  innovator_email: string;
  message: string | null;
  status: 'pending' | 'fulfilled' | 'dismissed';
  rejection_count: number;
  fulfilled_by: string | null;
  fulfilled_by_name: string | null;
  fulfilled_at: string | null;
  created_at: string;
  connection_history: Array<{ advisor_name: string; status: string; created_at: string }> | null;
}


export interface CoordinatorStats {
  total_startups: string;
  stage_prototyping: string;
  stage_competition: string;
  stage_incubating: string;
  stage_graduated: string;
  active_competitions: number;
}

export interface DashboardStatsResponse {
  stats: CoordinatorStats;
  recent_activity: PipelineItem[];
}

// ── Service ──────────────────────────────────────────────────────────────────

export const coordinatorService = {
  async getDashboardStats(): Promise<DashboardStatsResponse> {
    const res = await api.get('/coordinator/dashboard-stats');
    return res.data.data;
  },

  async getPipeline(params?: { stage?: string; search?: string; page?: number }): Promise<PipelineItem[]> {
    const res = await api.get('/coordinator/pipeline', { params });
    return res.data.data;
  },

  async createStartup(applicationId: string): Promise<PipelineItem> {
    const res = await api.post('/coordinator/startups', { application_id: applicationId });
    return res.data.data;
  },

  async advanceStage(id: string, notes?: string): Promise<PipelineItem> {
    const res = await api.patch(`/coordinator/startups/${id}/advance`, { notes });
    return res.data.data;
  },

  async graduateStartup(id: string, notes?: string): Promise<PipelineItem> {
    const res = await api.patch(`/coordinator/startups/${id}/graduate`, { notes });
    return res.data.data;
  },

  async getCompetitions(): Promise<Competition[]> {
    const res = await api.get('/coordinator/competitions');
    return res.data.data;
  },

  async createCompetition(data: {
    name: string;
    description?: string;
    date: string;
    max_winners: number;
    grant_limit?: number;
    incubation_duration_months?: number;
  }): Promise<Competition> {
    const res = await api.post('/coordinator/competitions', data);
    return res.data.data;
  },

  async updateCompetition(competitionId: string, data: { name?: string; description?: string; date?: string; max_winners?: number; incubation_duration_months?: number }): Promise<Competition> {
    const res = await api.patch(`/coordinator/competitions/${competitionId}`, data);
    return res.data.data;
  },

  async deleteCompetition(competitionId: string): Promise<void> {
    await api.delete(`/coordinator/competitions/${competitionId}`);
  },

  async setCompetitionGrantLimit(competitionId: string, grant_limit: number): Promise<Competition> {
    const res = await api.patch(`/coordinator/competitions/${competitionId}/grant-limit`, { grant_limit });
    return res.data.data;
  },

  async addParticipant(competitionId: string, startupId: string, force = false): Promise<{ eligible: boolean }> {
    const res = await api.patch(`/coordinator/competitions/${competitionId}/add-participant`, { startup_id: startupId, force });
    return res.data;
  },

  async selectWinners(competitionId: string, winnerIds: string[]): Promise<void> {
    await api.patch(`/coordinator/competitions/${competitionId}/select-winners`, { winner_ids: winnerIds });
  },

  async getAdvisors(): Promise<AdvisorWithStartups[]> {
    const res = await api.get('/coordinator/advisors');
    return res.data.data;
  },

  async assignAdvisor(startupId: string, advisorId: string, requestId?: string): Promise<PipelineItem> {
    const res = await api.post('/coordinator/advisors/assign', { startup_id: startupId, advisor_id: advisorId, request_id: requestId });
    return res.data.data;
  },

  async unassignAdvisor(startupId: string): Promise<void> {
    await api.post('/coordinator/advisors/unassign', { startup_id: startupId });
  },

  async getAdvisorAssignmentRequests(status = 'pending'): Promise<AdvisorAssignmentRequest[]> {
    const res = await api.get('/coordinator/advisor-assignment-requests', { params: { status } });
    return res.data.data;
  },

  async dismissAdvisorAssignmentRequest(id: string): Promise<void> {
    await api.patch(`/coordinator/advisor-assignment-requests/${id}/dismiss`);
  },

};
