import api from '@/lib/api';

// ── Field / Form config types ─────────────────────────────────────────────────

export interface FieldConfig {
  key: string;
  label: string;
  /** Matches ApplicationFormData keys or 'team_members' / 'gantt_chart' / 'budget_table' */
  type: 'text' | 'email' | 'tel' | 'date' | 'textarea' | 'file' | 'radio' | 'year_select' | 'team_members';
  section: number;   // 1–5
  enabled: boolean;
  required: boolean;
  /** If true the field cannot be toggled off by the coordinator */
  locked_enabled?: boolean;
  /** If true the required flag cannot be cleared */
  locked_required?: boolean;
  placeholder?: string;
  help?: string;
  options?: string[];   // for radio / select
  is_custom?: boolean;  // coordinator-added field
}

export interface ApplicantFormConfig {
  student: FieldConfig[];
  staff: FieldConfig[];
}

// ── Preset application areas (shared with InnovationApplication) ──────────────

export const APPLICATION_AREAS = [
  'Software Engineering',
  'Mechanical Engineering',
  'Electrical Engineering',
  'Civil Engineering',
  'Biomedical Engineering',
  'Chemical Engineering',
  'Industrial Engineering',
  'Architecture',
  'Other',
];

// ── Default field configs (used when a window has no saved config) ────────────

export const DEFAULT_STUDENT_FIELDS: FieldConfig[] = [
  // ── Section 1: Applicant Details ─────────────────────────────────────────
  { key: 'full_name',          label: 'Full Name',           type: 'text',         section: 1, enabled: true, required: true,  locked_enabled: true,  locked_required: true,  placeholder: 'Enter your legal name' },
  { key: 'university_name',    label: 'University Name',     type: 'text',         section: 1, enabled: true, required: true,  placeholder: 'e.g. Addis Ababa Science & Technology University' },
  { key: 'school_college',     label: 'School / College',    type: 'text',         section: 1, enabled: true, required: true,  placeholder: 'e.g. School of Engineering' },
  { key: 'department',         label: 'Department',          type: 'text',         section: 1, enabled: true, required: true,  placeholder: 'e.g. Software Engineering' },
  { key: 'phone_number',       label: 'Phone Number',        type: 'tel',          section: 1, enabled: true, required: true,  locked_enabled: true,  locked_required: true,  placeholder: '+251 9XX XXX XXX' },
  { key: 'email_address',      label: 'Email Address',       type: 'email',        section: 1, enabled: true, required: true,  locked_enabled: true,  locked_required: true,  placeholder: 'you@example.com' },
  { key: 'submission_date',    label: 'Submission Date',     type: 'date',         section: 1, enabled: true, required: true },
  { key: 'year_of_study',      label: 'Year of Study',       type: 'year_select',  section: 1, enabled: true, required: true },
  { key: 'project_title',      label: 'Project Title',       type: 'text',         section: 1, enabled: true, required: true,  locked_enabled: true,  locked_required: true,  placeholder: 'A clear, concise, innovation-focused title' },
  { key: 'team_members',       label: 'Team Members',        type: 'team_members', section: 1, enabled: true, required: false },
  // ── Section 2: Innovation Summary ────────────────────────────────────────
  { key: 'short_summary',           label: 'Short Summary',             type: 'textarea', section: 2, enabled: true, required: true,  placeholder: 'Provide a ~0.5 page summary...' },
  { key: 'background_justification',label: 'Background & Justification',type: 'textarea', section: 2, enabled: true, required: true,  placeholder: 'Describe the problem area, context, need for innovation...' },
  // ── Section 3: Project Objectives ────────────────────────────────────────
  { key: 'general_objective',  label: 'General Objective',   type: 'text',     section: 3, enabled: true, required: true,  placeholder: "One sentence summarising the project's overall intention" },
  { key: 'specific_objectives',label: 'Specific Objectives', type: 'textarea', section: 3, enabled: true, required: true,  placeholder: '• Objective 1\n• Objective 2\n• Objective 3' },
  // ── Section 4: Application Area ───────────────────────────────────────────
  { key: 'application_area',   label: 'Application Area',            type: 'radio',    section: 4, enabled: true, required: true,  locked_enabled: true, locked_required: true, options: APPLICATION_AREAS },
  { key: 'methodology',        label: 'Methodology / Proposed Solution', type: 'textarea', section: 4, enabled: true, required: true,  placeholder: 'Describe your approach...' },
  { key: 'expected_output',    label: 'Expected Output',              type: 'textarea', section: 4, enabled: true, required: true,  placeholder: 'Describe the final product...' },
  // ── Section 5: Timeline & Resources ──────────────────────────────────────
  { key: 'timeline_workplan',  label: 'Timeline / Work Plan', type: 'textarea', section: 5, enabled: true, required: true,  placeholder: 'Outline major tasks and durations...' },
  { key: 'budget_materials',   label: 'Budget & Materials',   type: 'textarea', section: 5, enabled: true, required: true,  placeholder: 'List required materials and estimated costs...' },
  { key: 'gantt_chart',        label: 'Gantt Chart Upload',   type: 'file',     section: 5, enabled: true, required: false },
  { key: 'budget_table',       label: 'Budget Table Upload',  type: 'file',     section: 5, enabled: true, required: false },
];

export const DEFAULT_STAFF_FIELDS: FieldConfig[] = DEFAULT_STUDENT_FIELDS.filter(
  f => !['school_college', 'department', 'year_of_study'].includes(f.key)
);

export const DEFAULT_FORM_CONFIG: ApplicantFormConfig = {
  student: DEFAULT_STUDENT_FIELDS,
  staff:   DEFAULT_STAFF_FIELDS,
};

// ── Window types ──────────────────────────────────────────────────────────────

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
  student_form_config: FieldConfig[] | null;
  staff_form_config:   FieldConfig[] | null;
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

export interface WindowStatus {
  open: boolean;
  reason?: string;
  window?: ApplicationWindow;
  student_form_config?: FieldConfig[] | null;
  staff_form_config?: FieldConfig[] | null;
}

// ── API calls ─────────────────────────────────────────────────────────────────

export const getApplicationWindow = (): Promise<{ data: ApplicationWindow | null }> =>
  api.get('/coordinator/application-window').then(r => r.data);

export const createApplicationWindow = (payload: CreateWindowPayload): Promise<{ data: ApplicationWindow }> =>
  api.post('/coordinator/application-window', payload).then(r => r.data);

export const closeApplicationWindow = (): Promise<{ data: ApplicationWindow }> =>
  api.patch('/coordinator/application-window/close').then(r => r.data);

export const extendApplicationWindow = (close_date: string): Promise<{ data: ApplicationWindow }> =>
  api.patch('/coordinator/application-window/extend', { close_date }).then(r => r.data);

export const updateFormConfig = (config: Partial<ApplicantFormConfig>): Promise<{ data: ApplicationWindow }> =>
  api.patch('/coordinator/application-window/form-config', {
    student_form_config: config.student ?? null,
    staff_form_config:   config.staff   ?? null,
  }).then(r => r.data);

export const getMentorAssignments = (): Promise<{ data: MentorAssignment[]; mentors: MentorOption[] }> =>
  api.get('/coordinator/mentor-assignments').then(r => r.data);

export const reassignMentor = (applicationId: string, mentorId: string): Promise<{ success: boolean }> =>
  api.patch(`/coordinator/mentor-assignments/${applicationId}`, { mentor_id: mentorId }).then(r => r.data);

export const checkApplicationWindow = (): Promise<{ data: ApplicationWindow | null }> =>
  api.get('/coordinator/application-window').then(r => r.data);

export const getWindowStatus = (): Promise<{ success: boolean; data: WindowStatus }> =>
  api.get('/applications/window-status').then(r => r.data);
