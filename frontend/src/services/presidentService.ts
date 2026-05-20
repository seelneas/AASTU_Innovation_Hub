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

  async getTestimonials(): Promise<Testimonial[]> {
    const res = await api.get('/president/testimonials');
    return res.data.data;
  },
};
