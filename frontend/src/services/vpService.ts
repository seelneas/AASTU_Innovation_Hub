import api from '@/lib/api';

export interface VPMetrics {
  active_startups: number;
  graduated_count: number;
  total_profit_share_etb: number;
  total_approved_grants_etb: number;
  active_incubation_cohorts: number;
  startups_graduated: number;
}

export interface PipelineStageCount {
  stage: string;
  stage_num: number;
  count: number;
}

export interface QuarterlyProfitPoint {
  quarter: string;
  amount: number;
}

export interface MonthlyGrantPoint {
  month: string;
  month_key: string;
  requests: number;
  approved_etb: number;
}

export interface GrantStatusBreakdown {
  pending_vp: number;
  pending_uil: number;
  approved: number;
  rejected: number;
}

export interface VPDashboardStats {
  metrics: VPMetrics;
  pipeline_distribution: PipelineStageCount[];
  monthly_grant_activity: MonthlyGrantPoint[];
  grant_status_breakdown: GrantStatusBreakdown;
  quarterly_profit_trend: QuarterlyProfitPoint[];
}

export interface ProfitReportRow {
  id: string;
  startup_name: string;
  quarter: string;
  revenue: number;
  profit: number;
  university_share: number;
  submitted_at: string;
  verified_at: string | null;
  submitted_by: string | null;
}

export interface IncubationStartup {
  id: string;
  startup_name: string;
  founder_name: string;
  department: string | null;
  is_winner: boolean;
  grant_total: number;
  incubation_end_date: string | null;
  entered_incubation_at: string;
  days_remaining: number | null;
}

export interface ActiveCohort {
  competition_id: string | null;
  competition_name: string;
  incubation_duration_months: number | null;
  startups: IncubationStartup[];
}

export interface GraduatedStartupRow {
  id: string;
  startup_name: string;
  founder_name: string;
  department: string | null;
  is_winner: boolean;
  grant_total: number;
  competition_name: string;
  incubation_duration_months: number | null;
  graduated_at: string | null;
}

export interface IncubationCohorts {
  active_cohorts: ActiveCohort[];
  graduated_cohorts: GraduatedStartupRow[];
}

export const vpService = {
  async getDashboardStats(): Promise<VPDashboardStats> {
    const res = await api.get('/vp/dashboard-stats');
    return res.data.data;
  },

  async getProfitReports(): Promise<ProfitReportRow[]> {
    const res = await api.get('/vp/profit-reports');
    return res.data.data;
  },

  async getIncubationCohorts(): Promise<IncubationCohorts> {
    const res = await api.get('/vp/incubation-cohorts');
    return res.data.data;
  },
};
