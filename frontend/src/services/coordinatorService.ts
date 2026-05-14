import api from '@/lib/api';

// ── Types ────────────────────────────────────────────────────────────────────

export type PipelineStatus =
  | 'submitted' | 'under_review' | 'approved'           // stages 0–1 (applications)
  | 'prototyping' | 'competition_ready' | 'competition_winner'
  | 'proposal_review' | 'incubating' | 'business' | 'graduated';

export type CompetitionStatus = 'upcoming' | 'active' | 'completed';
export type BudgetStatus = 'pending' | 'forwarded_uil' | 'forwarded_vp' | 'approved' | 'rejected';

export interface PipelineItem {
  id: string;
  name: string;
  founder_name: string;
  department: string | null;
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

export interface ProposalStartup {
  id: string;
  name: string;
  founder_name: string;
  department: string | null;
  email: string | null;
  pipeline_stage: number;
  pipeline_status: PipelineStatus;
  budget_requested: number | null;
  budget_approved: number | null;
  notes: string | null;
  updated_at: string;
  budget_requests: BudgetRequest[];
}

export interface AdvisorWithStartups {
  id: string;
  full_name: string;
  email: string;
  department: string | null;
  assigned_startups: number;
  startups: Array<{ id: string; name: string; pipeline_stage: number }>;
}

export interface ProfitReport {
  id: string;
  startup_id: string;
  startup_name: string;
  founder_name: string;
  pipeline_stage: number;
  quarter: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  year: number;
  revenue: number;
  profit: number;
  university_share: number;
  submitted_by: string | null;
  submitted_by_name: string | null;
  submitted_at: string;
  verified_by: string | null;
  verified_at: string | null;
}

export interface CoordinatorStats {
  total_startups: string;
  stage_prototyping: string;
  stage_competition: string;
  stage_proposal: string;
  stage_incubating: string;
  stage_business: string;
  stage_graduated: string;
  pending_budgets: number;
  active_competitions: number;
  total_profit_share: number;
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
  }): Promise<Competition> {
    const res = await api.post('/coordinator/competitions', data);
    return res.data.data;
  },

  async addParticipant(competitionId: string, startupId: string): Promise<void> {
    await api.patch(`/coordinator/competitions/${competitionId}/add-participant`, { startup_id: startupId });
  },

  async selectWinners(competitionId: string, winnerIds: string[]): Promise<void> {
    await api.patch(`/coordinator/competitions/${competitionId}/select-winners`, { winner_ids: winnerIds });
  },

  async getProposals(): Promise<ProposalStartup[]> {
    const res = await api.get('/coordinator/proposals');
    return res.data.data;
  },

  async createBudgetRequest(data: {
    startup_id: string;
    amount: number;
    category: string;
    description?: string;
  }): Promise<BudgetRequest> {
    const res = await api.post('/coordinator/budget-requests', data);
    return res.data.data;
  },

  async forwardBudgetRequest(id: string, notes?: string): Promise<{ data: BudgetRequest; forwarded_to: string }> {
    const res = await api.patch(`/coordinator/budget-requests/${id}/forward`, { coordinator_notes: notes });
    return { data: res.data.data, forwarded_to: res.data.forwarded_to };
  },

  async getAdvisors(): Promise<AdvisorWithStartups[]> {
    const res = await api.get('/coordinator/advisors');
    return res.data.data;
  },

  async assignAdvisor(startupId: string, advisorId: string): Promise<PipelineItem> {
    const res = await api.post('/coordinator/advisors/assign', { startup_id: startupId, advisor_id: advisorId });
    return res.data.data;
  },

  async unassignAdvisor(startupId: string): Promise<void> {
    await api.post('/coordinator/advisors/unassign', { startup_id: startupId });
  },

  async getProfitReports(): Promise<{ data: ProfitReport[]; totals: { total_revenue: string; total_profit: string; total_university_share: string } }> {
    const res = await api.get('/coordinator/profit-reports');
    return { data: res.data.data, totals: res.data.totals };
  },
};
