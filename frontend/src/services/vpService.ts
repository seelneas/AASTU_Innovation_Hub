import api from '@/lib/api';

export interface VPMetrics {
  active_startups: number;
  graduated_count: number;
  total_profit_share_etb: number;
  total_approved_grants_etb: number;
  active_incubation_cohorts: number;
  startups_generating_revenue: number;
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

export interface VPDashboardStats {
  metrics: VPMetrics;
  pipeline_distribution: PipelineStageCount[];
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

export const vpService = {
  async getDashboardStats(): Promise<VPDashboardStats> {
    const res = await api.get('/vp/dashboard-stats');
    return res.data.data;
  },

  async getProfitReports(): Promise<ProfitReportRow[]> {
    const res = await api.get('/vp/profit-reports');
    return res.data.data;
  },
};
