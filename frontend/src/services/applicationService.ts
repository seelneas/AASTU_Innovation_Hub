import api from '@/lib/api';

export interface ApplicationFormData {
  full_name: string;
  university_name: string;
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
  documents: {
    stats: {
      total: string;
      pending: string;
      approved: string;
      rejected: string;
    };
    recent: Array<{
      id: string;
      name: string;
      file_type: string;
      file_size: number;
      status: string;
      uploaded_at: string;
    }>;
  };
}

function buildFormData(data: Partial<ApplicationFormData>, extra?: Record<string, string>): FormData {
  const formData = new FormData();

  const textFields = [
    'full_name', 'university_name', 'school_college', 'department',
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

  if (extra) {
    Object.entries(extra).forEach(([key, val]) => formData.append(key, val));
  }

  return formData;
}

export const applicationService = {
  async submitApplication(data: ApplicationFormData, draftId?: string): Promise<any> {
    const extra: Record<string, string> = {};
    if (draftId) extra.draft_id = draftId;
    const formData = buildFormData(data, extra);

    const response = await api.post('/applications', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  async saveDraft(data: Partial<ApplicationFormData>, lastCompletedStep: number): Promise<any> {
    const formData = buildFormData(data);
    formData.append('last_completed_step', String(lastCompletedStep));

    const response = await api.post('/applications/draft', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  async updateDraft(id: string, data: Partial<ApplicationFormData>, lastCompletedStep: number): Promise<any> {
    const formData = buildFormData(data);
    formData.append('last_completed_step', String(lastCompletedStep));

    const response = await api.put(`/applications/${id}/draft`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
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

  async getAllApplications(status?: string): Promise<{ data: ApplicationSummary[], pagination: any }> {
    const response = await api.get('/applications', { params: { status } });
    return response.data;
  },

  async getApplication(id: string): Promise<ApplicationDetail> {
    const response = await api.get(`/applications/${id}`);
    return response.data.data;
  },

  async getDashboardStats(): Promise<DashboardStats> {
    const response = await api.get('/applications/dashboard-stats');
    return response.data.data;
  },
};
