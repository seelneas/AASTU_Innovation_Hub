import api from '@/lib/api';

export interface ApplicationWindow {
  id: string;
  open_date: string;
  close_date: string | null;
  max_projects: number | null;
  is_active: boolean;
  created_by: string;
  created_by_name: string | null;
  created_at: string;
  updated_at: string;
  submission_count: number;
}

export interface MentorAssignment {
  application_id: string;
  project_title: string;
  applicant_name: string;
  department: string;
  application_status: string;
  resubmission_count: number;
  submitted_at: string;
  assignment_id: string | null;
  mentor_id: string | null;
  mentor_name: string | null;
  mentor_email: string | null;
  mentor_department: string | null;
  mentor_load: number;
  assigned_at: string | null;
}

export interface MentorOption {
  id: string;
  full_name: string;
  email: string;
  department: string | null;
  current_load: number;
}

export interface CreateWindowPayload {
  open_date: string;
  close_date?: string;
  max_projects?: number;
}

export const getApplicationWindow = (): Promise<{ data: ApplicationWindow | null }> =>
  api.get('/coordinator/application-window').then(r => r.data);

export const createApplicationWindow = (payload: CreateWindowPayload): Promise<{ data: ApplicationWindow }> =>
  api.post('/coordinator/application-window', payload).then(r => r.data);

export const closeApplicationWindow = (): Promise<{ data: ApplicationWindow }> =>
  api.patch('/coordinator/application-window/close').then(r => r.data);

export const getMentorAssignments = (): Promise<{ data: MentorAssignment[]; mentors: MentorOption[] }> =>
  api.get('/coordinator/mentor-assignments').then(r => r.data);

export const reassignMentor = (applicationId: string, mentorId: string): Promise<{ success: boolean }> =>
  api.patch(`/coordinator/mentor-assignments/${applicationId}`, { mentor_id: mentorId }).then(r => r.data);

export const checkApplicationWindow = (): Promise<{ data: ApplicationWindow | null }> =>
  api.get('/coordinator/application-window').then(r => r.data);

export interface WindowStatus {
  open: boolean;
  reason?: string;
  window?: ApplicationWindow;
}

export const getWindowStatus = (): Promise<{ success: boolean; data: WindowStatus }> =>
  api.get('/applications/window-status').then(r => r.data);
