import api from '@/lib/api';

export interface Project {
  id: string;
  application_id: string;
  student_id: string;
  mentor_id: string | null;
  advisor_id: string | null;
  current_stage: number;
  status: 'active' | 'paused' | 'terminated' | 'graduated';
  project_title: string;
  short_summary: string;
  created_at: string;
  updated_at: string;
  applicant_name?: string;
  department?: string;
  applicant_email?: string;
}

export interface PrototypeLog {
  id: string;
  project_id: string;
  title: string;
  description: string;
  blockers: string;
  month_number: number;
  mentor_feedback: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export const projectService = {
  async getMyProjects(): Promise<Project[]> {
    const response = await api.get('/projects');
    return response.data.data;
  },

  async getProjectById(id: string): Promise<Project> {
    const response = await api.get(`/projects/${id}`);
    return response.data.data;
  },

  async submitPrototypeLog(projectId: string, data: Partial<PrototypeLog>): Promise<PrototypeLog> {
    const response = await api.post(`/projects/${projectId}/prototype-logs`, data);
    return response.data.data;
  },

  async getPrototypeLogs(projectId: string): Promise<PrototypeLog[]> {
    const response = await api.get(`/projects/${projectId}/prototype-logs`);
    return response.data.data;
  }
};
