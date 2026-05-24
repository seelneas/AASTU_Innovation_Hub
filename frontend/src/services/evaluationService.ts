import api from '@/lib/api';

export interface RubricCriterion {
  name: string;
  weight: number;
  description?: string;
}

export interface EvaluationRubric {
  id: string;
  name: string;
  phase: 'prototyping' | 'incubation';
  criteria: RubricCriterion[];
  created_by: string;
  created_by_name: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ScoreEntry {
  criterion_name: string;
  score: number; // 1-5
  comment?: string;
}

export interface RubricAssessment {
  id: string;
  rubric_id: string;
  rubric_name: string;
  phase: string;
  startup_id: string;
  mentor_id: string;
  mentor_name: string;
  period_label: string;
  scores: ScoreEntry[];
  weighted_score: number;
  overall_comment: string | null;
  submitted_at: string;
  evaluation_period_id: string | null;
  progress_report_id: string | null;
}

export interface CreateRubricPayload {
  name: string;
  phase: 'prototyping' | 'incubation';
  criteria: RubricCriterion[];
}

export interface SubmitAssessmentPayload {
  startup_id: string;
  period_label: string;
  scores: ScoreEntry[];
  overall_comment?: string;
  evaluation_period_id?: string;
  progress_report_id?: string;
}

export interface EvaluationPeriod {
  id: string;
  label: string;
  rubric_id: string | null;
  rubric_name: string | null;
  start_date: string;
  end_date: string;
  phase: 'prototyping' | 'incubation';
  quarter: 1 | 2 | 3 | 4 | null;
  cycle_id: string | null;
  criteria_snapshot: RubricCriterion[] | null;
  is_locked: boolean;
  is_active: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
  total_mentors: number;
  submitted_assessments: number;
}

export interface StartupMilestone {
  id: string;
  evaluation_period_id: string;
  startup_id: string;
  planned_deliverable: string;
  created_at: string;
  updated_at: string;
}

export interface ProgressReport {
  id: string;
  evaluation_period_id: string;
  startup_id: string;
  submitted_by: string;
  completed: string;
  blockers: string | null;
  next_steps: string | null;
  submitted_at: string;
}

export interface PeriodStatus {
  milestone: StartupMilestone | null;
  progress_report: ProgressReport | null;
}

export interface DetailedAssessment extends RubricAssessment {
  rubric_criteria: RubricCriterion[];
  effective_criteria: RubricCriterion[];
  evaluation_period_id: string | null;
  ep_label: string | null;
  start_date: string | null;
  end_date: string | null;
  quarter: 1 | 2 | 3 | 4 | null;
}

export interface ComplianceRow {
  mentor_id: string;
  mentor_name: string;
  startup_id: string;
  startup_name: string;
  founder_name: string;
  progress_report_id: string | null;
  report_submitted_at: string | null;
  assessment_id: string | null;
  weighted_score: number | null;
  assessment_submitted_at: string | null;
}

export interface PendingEval {
  startup_id: string;
  startup_name: string;
  founder_name: string;
  department: string;
  progress_report_id: string;
  completed: string;
  blockers: string | null;
  next_steps: string | null;
  report_submitted_at: string;
  planned_deliverable: string | null;
}

export interface CreatePeriodPayload {
  label: string;
  rubric_id?: string;
  start_date: string;
  end_date: string;
  phase?: 'prototyping' | 'incubation';
  quarter?: 1 | 2 | 3 | 4;
  criteria_snapshot?: RubricCriterion[];
}

export interface UpdatePeriodPayload {
  label?: string;
  rubric_id?: string;
  criteria_snapshot?: RubricCriterion[];
}

export interface ProgressReportPayload {
  completed: string;
  blockers?: string;
  next_steps?: string;
}

export const listRubrics = (phase?: string): Promise<{ data: EvaluationRubric[] }> =>
  api.get('/evaluation/rubrics', { params: phase ? { phase } : {} }).then(r => r.data);

export const createRubric = (payload: CreateRubricPayload): Promise<{ data: EvaluationRubric }> =>
  api.post('/evaluation/rubrics', payload).then(r => r.data);

export const getRubric = (id: string): Promise<{ data: EvaluationRubric }> =>
  api.get(`/evaluation/rubrics/${id}`).then(r => r.data);

export const updateRubric = (id: string, payload: Partial<EvaluationRubric>): Promise<{ data: EvaluationRubric }> =>
  api.patch(`/evaluation/rubrics/${id}`, payload).then(r => r.data);

export const submitAssessment = (rubricId: string, payload: SubmitAssessmentPayload): Promise<{ data: RubricAssessment }> =>
  api.post(`/evaluation/rubrics/${rubricId}/assess`, payload).then(r => r.data);

export interface MentorStartup {
  id: string;
  name: string;
  founder_name: string;
  department: string;
  pipeline_stage: number;
  pipeline_status: string;
}

export const getMyStartups = (): Promise<{ data: MentorStartup[] }> =>
  api.get('/evaluation/my-startups').then(r => r.data);

export interface MentorStartupActionSummary {
  id: string;
  name: string;
  founder_name: string;
  department: string;
  pipeline_stage: number;
  pipeline_status: string;
  actions: {
    evaluations: number;
    documents: number;
    grants: number;
    resources: number;
    award_letters: number;
  };
  total: number;
}

export interface MentorActionSummaryResponse {
  applications_pending: number;
  startups: MentorStartupActionSummary[];
  totals: {
    evaluations: number;
    documents: number;
    grants: number;
    resources: number;
    award_letters: number;
    startups: number;
  };
}

export const getMentorActionSummary = (): Promise<{ data: MentorActionSummaryResponse }> =>
  api.get('/evaluation/mentor-action-summary').then(r => r.data);

export const getAssessments = (startupId: string): Promise<{ data: RubricAssessment[] }> =>
  api.get(`/evaluation/startups/${startupId}/assessments`).then(r => r.data);

export const getProgress = (startupId: string): Promise<{ data: { period_label: string; weighted_score: number; submitted_at: string; rubric_name: string; mentor_name: string }[] }> =>
  api.get(`/evaluation/startups/${startupId}/progress`).then(r => r.data);

// ── Evaluation Periods ────────────────────────────────────────────────────────

export const listPeriods = (phase?: string): Promise<{ data: EvaluationPeriod[] }> =>
  api.get('/evaluation/periods', { params: phase ? { phase } : {} }).then(r => r.data);

export const createPeriod = (payload: CreatePeriodPayload): Promise<{ data: EvaluationPeriod }> =>
  api.post('/evaluation/periods', payload).then(r => r.data);

export const updatePeriod = (periodId: string, payload: UpdatePeriodPayload): Promise<{ data: EvaluationPeriod }> =>
  api.patch(`/evaluation/periods/${periodId}`, payload).then(r => r.data);

export const getPeriodCompliance = (periodId: string): Promise<{ data: ComplianceRow[] }> =>
  api.get(`/evaluation/periods/${periodId}/compliance`).then(r => r.data);

export const getPeriodPendingEvaluations = (periodId: string): Promise<{ data: PendingEval[] }> =>
  api.get(`/evaluation/periods/${periodId}/pending`).then(r => r.data);

// ── Innovator: Milestones & Progress Reports ──────────────────────────────────

export const setMilestone = (periodId: string, payload: { planned_deliverable: string }): Promise<{ data: StartupMilestone }> =>
  api.post(`/evaluation/periods/${periodId}/milestones`, payload).then(r => r.data);

export const submitProgressReport = (periodId: string, payload: ProgressReportPayload): Promise<{ data: ProgressReport }> =>
  api.post(`/evaluation/periods/${periodId}/progress-report`, payload).then(r => r.data);

export const getMyPeriodStatus = (periodId: string): Promise<{ data: PeriodStatus }> =>
  api.get(`/evaluation/periods/${periodId}/my-status`).then(r => r.data);

export const getMyAssessmentDetail = (): Promise<{ data: DetailedAssessment[] }> =>
  api.get('/evaluation/my-assessments').then(r => r.data);

export interface MyProgressReport {
  id: string;
  evaluation_period_id: string;
  startup_id: string;
  submitted_by: string;
  completed: string;
  blockers: string | null;
  next_steps: string | null;
  submitted_at: string;
  period_label: string;
  quarter: 1 | 2 | 3 | 4 | null;
  cycle_id: string | null;
  start_date: string;
  end_date: string;
}

export const getMyProgressReports = (): Promise<{ data: MyProgressReport[] }> =>
  api.get('/evaluation/my-progress-reports').then(r => r.data);

// ── Evaluation Cycles ─────────────────────────────────────────────────────────

export interface EvaluationCycle {
  id: string;
  label: string;
  phase: 'prototyping' | 'incubation';
  passing_mark: number;
  start_date: string;
  created_by: string;
  created_at: string;
  updated_at: string;
  period_count: number;
  completed_periods: number;
  startups_evaluated: number;
}

export interface CycleEligibilityRow {
  startup_id: string;
  startup_name: string;
  founder_name: string;
  department: string;
  pipeline_stage: number;
  periods_evaluated: number;
  avg_score: number | null;
  passing_mark: number;
  is_eligible: boolean;
}

export interface CycleEligibilityResponse {
  cycle: EvaluationCycle;
  total_periods: number;
  eligibility: CycleEligibilityRow[];
}

export interface CreateCyclePayload {
  label: string;
  phase?: 'prototyping' | 'incubation';
  passing_mark: number;
  start_date: string;
  rubric_id?: string;
}

export const createCycle = (payload: CreateCyclePayload): Promise<{ data: EvaluationCycle }> =>
  api.post('/evaluation/cycles', payload).then(r => r.data);

export const listCycles = (phase?: string): Promise<{ data: EvaluationCycle[] }> =>
  api.get('/evaluation/cycles', { params: phase ? { phase } : {} }).then(r => r.data);

export const getCycleEligibility = (cycleId: string): Promise<{ data: CycleEligibilityResponse }> =>
  api.get(`/evaluation/cycles/${cycleId}/eligibility`).then(r => r.data);

// ── Application-stage evaluation (pre-approval) ───────────────────────────────

export interface ApplicationCriterion {
  name: string;
  max_score: number;
}

export interface ApplicationEvaluationScore {
  criterion: string;
  score: number;
  max_score: number;
}

export interface ApplicationEvaluation {
  id: string;
  application_id: string;
  mentor_id: string;
  mentor_name: string;
  assigned_area: string;
  scores: ApplicationEvaluationScore[];
  total_score: number;
  general_comment: string | null;
  submitted_at: string;
}

export interface ApplicationEvaluationsResponse {
  data: ApplicationEvaluation[];
  aggregate: {
    total_evaluations: number;
    total_assigned: number;
    average_score: string | null;
  };
}

export const getApplicationEvaluationCriteria = (): Promise<{ data: ApplicationCriterion[] }> =>
  api.get('/evaluation/criteria').then(r => r.data);

export const submitApplicationEvaluation = (
  applicationId: string,
  payload: { scores: Record<string, number>; general_comment?: string }
): Promise<{ success: boolean; message: string; data: { application_id: string; total_score: number; evaluations_in: number; evaluations_needed: number } }> =>
  api.post(`/evaluation/applications/${applicationId}/evaluate`, payload).then(r => r.data);

export const getApplicationEvaluations = (
  applicationId: string
): Promise<ApplicationEvaluationsResponse> =>
  api.get(`/evaluation/applications/${applicationId}/evaluations`).then(r => r.data);

export const getMyAssignedApplications = (): Promise<{ data: any[] }> =>
  api.get('/evaluation/my-assigned-applications').then(r => r.data);

// ── Coordinator: evaluation score overview + journey mentor assignment ─────────

export interface EvaluatorScore {
  mentor_id: string;
  mentor_name: string;
  total_score: number;
  submitted_at: string;
}

export interface AppScoreRow {
  application_id: string;
  project_title: string;
  applicant_name: string;
  department: string;
  status: string;
  created_at: string;
  passing_mark: number;
  startup_id: string | null;
  journey_mentor_id: string | null;
  journey_mentor_name: string | null;
  evaluations: EvaluatorScore[];
  total_assigned: number;
  total_evaluated: number;
  average_score: string | null;
}

export const getApplicationScoreOverview = (): Promise<{ data: AppScoreRow[] }> =>
  api.get('/evaluation/coordinator/application-scores').then(r => r.data);

export const assignJourneyMentor = (
  applicationId: string,
  mentorId: string
): Promise<{ success: boolean; message: string; data: { startup_id: string; mentor_id: string; mentor_name: string } }> =>
  api.post(`/evaluation/applications/${applicationId}/assign-journey-mentor`, { mentor_id: mentorId }).then(r => r.data);
