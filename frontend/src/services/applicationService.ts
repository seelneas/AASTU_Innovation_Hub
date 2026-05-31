import api from '@/lib/api';

export interface TeamMember {
  name: string;
  role: string;
}

export interface ApplicationFormData {
  applicant_type: string;
  full_name: string;
  school_college: string;
  department: string;
  phone_number: string;
  email_address: string;
  submission_date: string;
  year_of_study: string;
  project_title: string;
  short_summary: string;
  background_justification: string;
  general_objective: string;
  specific_objectives: string;
  application_area: string;
  methodology: string;
  expected_output: string;
  timeline_workplan: string;
  budget_materials: string;
  confirmation_checked: boolean;
  gantt_chart?: File | null;
  budget_table?: File | null;
  team_members?: TeamMember[];
}

export interface ApplicationSummary {
  id: string;
  project_title: string;
  full_name?: string;
  status: string;
  submission_date: string;
  created_at: string;
  updated_at: string;
  last_completed_step?: number;
  resubmission_count?: number;
  assigned_mentor_id?: string | null;
  assigned_mentor_name?: string | null;
  startup_id?: string | null;
  startup_name?: string | null;
  pipeline_stage?: number | null;
  pipeline_status?: string | null;
  is_competition_winner?: boolean | null;
}

export interface ApplicationDetail extends ApplicationFormData {
  id: string;
  user_id: string;
  status: string;
  reviewer_notes: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  gantt_chart_path: string | null;
  gantt_chart_original_name: string | null;
  budget_table_path: string | null;
  budget_table_original_name: string | null;
  last_completed_step: number;
  resubmission_count: number;
  assigned_mentor_id: string | null;
  assigned_mentor_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface DashboardStats {
  applications: {
    stats: {
      total_applications: string;
      submitted: string;
      under_review: string;
      approved: string;
      rejected: string;
      revision_requested: string;
      drafts: string;
    };
    recent: ApplicationSummary[];
  };
  notifications: {
    unread_count: number;
    recent: Array<{
      id: string;
      type: 'success' | 'error' | 'warning' | 'info';
      title: string;
      message: string;
      link: string | null;
      is_read: boolean;
      created_at: string;
    }>;
  };
}

function buildFormData(data: Partial<ApplicationFormData>, extra?: Record<string, string>): FormData {
  const formData = new FormData();

  const textFields = [
    'applicant_type',
    'full_name', 'school_college', 'department',
    'phone_number', 'email_address', 'submission_date', 'year_of_study',
    'project_title', 'short_summary', 'background_justification',
    'general_objective', 'specific_objectives', 'application_area',
    'methodology', 'expected_output', 'timeline_workplan', 'budget_materials'
  ] as const;

  for (const field of textFields) {
    if (data[field] !== undefined && data[field] !== null) {
      formData.append(field, data[field] as string);
    }
  }

  if (data.confirmation_checked !== undefined) {
    formData.append('confirmation_checked', String(data.confirmation_checked));
  }

  if (data.gantt_chart) {
    formData.append('gantt_chart', data.gantt_chart);
  }
  if (data.budget_table) {
    formData.append('budget_table', data.budget_table);
  }
  if (data.team_members && data.team_members.length > 0) {
    formData.append('team_members', JSON.stringify(data.team_members));
  }

  if (extra) {
    Object.entries(extra).forEach(([key, val]) => formData.append(key, val));
  }

  return formData;
}

export interface MentorStats {
  stats: {
    pending: string;
    under_review: string;
    approved: string;
    rejected: string;
    revision_requested: string;
  };
  recent_pending: ApplicationListItem[];
  recent_reviewed: Array<{
    id: string;
    project_title: string;
    full_name: string;
    department: string;
    status: string;
    reviewed_at: string;
    reviewer_notes: string | null;
  }>;
  notifications: {
    unread_count: number;
    recent: Array<{
      id: string;
      type: 'success' | 'error' | 'warning' | 'info';
      title: string;
      message: string;
      link: string | null;
      is_read: boolean;
      created_at: string;
    }>;
  };
}

export interface ApplicationListItem {
  id: string;
  project_title: string;
  full_name: string;
  department: string;
  university_name: string;
  status: string;
  submission_date: string;
  created_at: string;
  applicant_email: string;
  year_of_study?: string;
  resubmission_count?: number;
  assigned_at?: string;
  application_area?: string;
}

export const applicationService = {
  async submitApplication(data: ApplicationFormData, draftId?: string, onUploadProgress?: (pct: number) => void): Promise<any> {
    const extra: Record<string, string> = {};
    if (draftId) extra.draft_id = draftId;
    const formData = buildFormData(data, extra);

    const response = await api.post('/applications', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: onUploadProgress
        ? (e) => { if (e.total) onUploadProgress(Math.round((e.loaded / e.total) * 100)); }
        : undefined,
    });
    return response.data;
  },

  async saveDraft(data: Partial<ApplicationFormData>, lastCompletedStep: number, onUploadProgress?: (pct: number) => void): Promise<any> {
    const formData = buildFormData(data);
    formData.append('last_completed_step', String(lastCompletedStep));

    const response = await api.post('/applications/draft', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: onUploadProgress
        ? (e) => { if (e.total) onUploadProgress(Math.round((e.loaded / e.total) * 100)); }
        : undefined,
    });
    return response.data;
  },

  async updateDraft(id: string, data: Partial<ApplicationFormData>, lastCompletedStep: number, onUploadProgress?: (pct: number) => void): Promise<any> {
    const formData = buildFormData(data);
    formData.append('last_completed_step', String(lastCompletedStep));

    const response = await api.put(`/applications/${id}/draft`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: onUploadProgress
        ? (e) => { if (e.total) onUploadProgress(Math.round((e.loaded / e.total) * 100)); }
        : undefined,
    });
    return response.data;
  },

  async getDraft(): Promise<ApplicationDetail | null> {
    const response = await api.get('/applications/draft');
    return response.data.data;
  },

  async deleteDraft(id: string): Promise<void> {
    await api.delete(`/applications/${id}/draft`);
  },

  async getMyApplications(): Promise<ApplicationSummary[]> {
    const response = await api.get('/applications/my');
    return response.data.data;
  },

  async getApplication(id: string): Promise<ApplicationDetail> {
    const response = await api.get(`/applications/${id}`);
    return response.data.data;
  },

  async getDashboardStats(): Promise<DashboardStats> {
    const response = await api.get('/applications/dashboard-stats');
    return response.data.data;
  },

  async getPendingRevision(): Promise<ApplicationDetail | null> {
    const response = await api.get('/applications/pending-revision');
    return response.data.data;
  },

  async getMentorDashboardStats(): Promise<MentorStats> {
    const response = await api.get('/applications/mentor-stats');
    return response.data.data;
  },

  async getAllApplications(params?: { status?: string; page?: number; limit?: number }): Promise<{ data: ApplicationListItem[]; pagination: { total: number; page: number; limit: number; totalPages: number } }> {
    const response = await api.get('/applications', { params });
    return { data: response.data.data, pagination: response.data.pagination };
  },

  async reviewApplication(id: string, status: string, reviewer_notes: string): Promise<any> {
    const response = await api.patch(`/applications/${id}/status`, { status, reviewer_notes });
    return response.data;
  },

  async resubmitApplication(id: string): Promise<{ status: string; resubmission_count: number; resubmissions_remaining: number }> {
    const response = await api.post(`/applications/${id}/resubmit`);
    return response.data.data;
  },

  async downloadApplicationFile(id: string, fileType: 'gantt_chart' | 'budget_table', filename: string): Promise<void> {
    const response = await api.get(`/applications/${id}/download/${fileType}`, { responseType: 'blob' });
    const url = URL.createObjectURL(response.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  },
};
