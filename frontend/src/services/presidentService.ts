import api from '@/lib/api';

export interface ImpactMetrics {
  startups_graduated: number;
  profit_to_university_etb: number;
  total_jobs_created: number;
  total_startups: number;
  business_stage_plus: number;
}

export interface PipelineStageCount {
  stage: string;
  stage_num: number;
  count: number;
}

export interface OverviewStats {
  impact_metrics: ImpactMetrics;
  pipeline_distribution: PipelineStageCount[];
}

export interface QuarterlySnapshot {
  quarter: string;
  startupsEntered: number;
  graduated: number;
  profitShare: number;
  successRate: number;
}

export interface SuccessStory {
  id: string;
  name: string;
  founder: string;
  department: string;
  jobs_created: number;
  revenue: string;
  revenueRaw: number;
  desc: string;
  image: string;
}

export interface Testimonial {
  id: string;
  quote: string;
  author: string;
  role: string;
  company: string;
  avatar: string;
  type: 'innovator' | 'mentor' | 'industry';
}

export interface GraduatedStartupDetail {
  id: string;
  startup_name: string;
  founder_name: string;
  department: string | null;
  jobs_created: number;
  is_winner: boolean;
  grant_total: number;
  graduated_at: string | null;
  description: string;
}

export interface GraduatedCohort {
  competition_id: string | null;
  competition_name: string;
  competition_date: string | null;
  incubation_duration_months: number | null;
  total_graduated: number;
  winners_graduated: number;
  first_graduated_at: string | null;
  last_graduated_at: string | null;
  startups: GraduatedStartupDetail[];
}

export interface UpcomingGraduate {
  id: string;
  startup_name: string;
  founder_name: string;
  department: string | null;
  is_winner: boolean;
  competition_name: string;
  incubation_duration_months: number | null;
  incubation_end_date: string | null;
  days_remaining: number | null;
}

export interface GraduationCohorts {
  graduated_cohorts: GraduatedCohort[];
  upcoming_graduates: UpcomingGraduate[];
}

export const presidentService = {
  async getOverviewStats(): Promise<OverviewStats> {
    const res = await api.get('/president/overview-stats');
    return res.data.data;
  },

  async getQuarterlyPerformance(): Promise<QuarterlySnapshot[]> {
    const res = await api.get('/president/quarterly-performance');
    return res.data.data;
  },

  async getSuccessStories(): Promise<SuccessStory[]> {
    const res = await api.get('/president/success-stories');
    return res.data.data;
  },

  async getGraduationCohorts(): Promise<GraduationCohorts> {
    const res = await api.get('/president/graduation-cohorts');
    return res.data.data;
  },

  async getTestimonials(): Promise<Testimonial[]> {
    const res = await api.get('/president/testimonials');
    return res.data.data;
  },
};
