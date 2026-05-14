export type UserRole = 'innovator' | 'mentor' | 'coordinator' | 'advisor' | 'uil' | 'vp' | 'president';

// Backend Role Mapping
export const ROLE_MAP: Record<string, UserRole> = {
  'STU': 'innovator',
  'MTR': 'mentor',
  'CRD': 'coordinator',
  'ADV': 'advisor',
  'UIL': 'uil',
  'VP': 'vp',
  'PRES': 'president'
};

export const REVERSE_ROLE_MAP: Record<UserRole, string> = {
  'innovator': 'STU',
  'mentor': 'MTR',
  'coordinator': 'CRD',
  'advisor': 'ADV',
  'uil': 'UIL',
  'vp': 'VP',
  'president': 'PRES'
};

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar?: string;
  department?: string;
  year?: string;
  college?: string;
  phone?: string;
  isVerified?: boolean;
  isActive?: boolean;
  mustChangePassword?: boolean;
  lastLoginAt?: string | null;
}


export interface AuthResponse {
  success: boolean;
  message?: string;
  data: {
    access_token: string;
    refresh_token: string;
    expires_in: number;
    token_type: string;
    user: {
      id: string;
      email: string;
      full_name: string;
      role: string;
      is_verified: boolean;
    };
  };
}

export type StartupStage = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type PipelineStatus =
  | 'submitted' | 'under_review' | 'approved'
  | 'prototyping' | 'competition_ready' | 'competition_winner'
  | 'proposal_review' | 'incubating' | 'business' | 'graduated';

export interface Startup {
  id: string;
  name: string;
  founder_name: string;
  department: string | null;
  email: string | null;
  pipeline_stage: number;
  pipeline_status: PipelineStatus;
  is_competition_winner: boolean;
  advisor_id: string | null;
  advisor_name: string | null;
  budget_requested: number | null;
  budget_approved: number | null;
  profit_share_total: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
  record_type: 'startup' | 'application';
}

export interface Notification {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  link?: string;
}

export interface CompetitionParticipant {
  competition_id: string;
  startup_id: string;
  startup_name: string;
  founder_name: string;
  is_winner: boolean;
}

export interface Competition {
  id: string;
  name: string;
  description: string | null;
  date: string;
  max_winners: number;
  participant_count: number;
  winner_count: number;
  winners_selected: boolean;
  status: 'upcoming' | 'active' | 'completed';
  created_by: string;
  participants: CompetitionParticipant[];
  created_at: string;
  updated_at: string;
}

export interface BudgetRequest {
  id: string;
  amount: number;
  category: string;
  description: string | null;
  status: 'pending' | 'forwarded_uil' | 'forwarded_vp' | 'approved' | 'rejected';
  requested_at: string;
  coordinator_forwarded_at: string | null;
}

export interface ProfitReport {
  id: string;
  startup_id: string;
  startup_name: string;
  founder_name: string;
  pipeline_stage: number;
  quarter: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  year: number;
  revenue: number;
  profit: number;
  university_share: number;
  submitted_by_name: string | null;
  submitted_at: string;
  verified_at: string | null;
}

export interface Assessment {
  id: string;
  startupId: string;
  startupName: string;
  idea: string;
  submittedDate: string;
  urgency: 'overdue' | 'due-today' | 'upcoming';
  status: 'pending' | 'completed';
  scores?: Record<string, number>;
  verdict?: 'approve' | 'revise' | 'reject';
  feedback?: string;
}

export interface Meeting {
  id: string;
  title: string;
  date: string;
  time: string;
  location: string;
  attendees: string[];
  status: 'scheduled' | 'completed' | 'cancelled';
}

export interface Document {
  id: string;
  name: string;
  type: string;
  status: 'pending' | 'approved' | 'rejected';
  uploadedAt: string;
  size: string;
}

export interface Deadline {
  id: string;
  title: string;
  date: string;
  type: 'submission' | 'review' | 'meeting' | 'payment';
  priority: 'high' | 'medium' | 'low';
}

export interface IndustryPartner {
  id: string;
  name: string;
  sector: string;
  contact: string;
  email: string;
  status: 'active' | 'inactive';
  logo?: string;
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

export interface NavItem {
  label: string;
  path: string;
  icon: string;
}

// ── Phase 1: Application Selection ───────────────────────────────────────────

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

// ── Phase 3: Incubation Stage ─────────────────────────────────────────────────

export interface AdvisorInvite {
  id: string;
  token: string;
  email: string | null;
  created_by: string;
  created_by_name: string;
  used_by: string | null;
  used_by_name: string | null;
  used_at: string | null;
  expires_at: string;
  created_at: string;
  invite_url?: string;
}

export interface AdvisorProfile {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  department: string | null;
  bio: string | null;
  expertise_areas: string[];
  linkedin_url: string | null;
  institution: string | null;
  years_experience: number;
  is_available: boolean;
  created_at: string;
  updated_at: string;
}

export interface AdvisorConnection {
  id: string;
  startup_id: string;
  startup_name?: string;
  startup_department?: string;
  advisor_id: string;
  advisor_name?: string;
  advisor_email?: string;
  bio?: string | null;
  expertise_areas?: string[];
  institution?: string | null;
  years_experience?: number;
  linkedin_url?: string | null;
  requested_by: string;
  innovator_name?: string;
  innovator_email?: string;
  status: 'pending' | 'accepted' | 'declined';
  message: string | null;
  responded_at: string | null;
  created_at: string;
}

export type DocType = 'detailed_proposal' | 'agreement_letter' | 'budget_list';
export type DocStatus =
  | 'draft'
  | 'submitted'              // legacy pre-020
  | 'submitted_to_advisor'
  | 'revision_requested'
  | 'advisor_signed'         // legacy pre-020
  | 'advisor_approved'
  | 'sent_to_mentor'
  | 'approved'               // legacy pre-020
  | 'mentor_approved'
  | 'rejected';

export interface ProposalComment {
  id: string;
  section: string;
  text: string;
  created_at: string;
}

export interface IncubationDocument {
  id: string;
  startup_id: string;
  doc_type: DocType;
  status: DocStatus;
  form_data: Record<string, unknown>;
  mentor_comments: string | null;
  mentor_name?: string | null;
  // PDF proposal fields
  pdf_file_path: string | null;
  pdf_original_name: string | null;
  pdf_version: number;
  advisor_pdf_comments: ProposalComment[];
  submitted_to: 'advisor' | 'mentor' | null;
  // Signatures
  advisor_signed: boolean;
  innovator_signed: boolean;
  vp_signed: boolean;
  uil_signed: boolean;
  advisor_signature_data: string | null;
  innovator_signature_data: string | null;
  vp_signature_data: string | null;
  uil_signature_data: string | null;
  mentor_id: string | null;
  mentor_revision_count: number;
  mentor_revision_source: 'advisor' | 'mentor' | null;
  submitted_at: string | null;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
}

export type GrantStatus =
  | 'pending'
  | 'pending_uil'
  | 'pending_vp'
  | 'approved'
  | 'rejected'
  | 'awaiting_evidence'
  | 'evidence_pending'
  | 'evidence_approved';

export interface GrantRequest {
  id: string;
  startup_id: string;
  startup_name?: string;
  startup_department?: string;
  requested_by: string;
  requested_by_name?: string;
  amount: number;
  purpose: string;
  budget_breakdown: unknown | null;
  status: GrantStatus;
  approver_id: string | null;
  approver_name?: string | null;
  approver_notes: string | null;
  approved_at: string | null;
  coordinator_forwarded_at: string | null;
  released_at: string | null;
  created_at: string;
}

export interface GrantSummary {
  startup_id: string;
  grant_total: number;
  grant_used: number;
  grant_remaining: number;
  requests: GrantRequest[];
}

export interface GrantEvidence {
  id: string;
  grant_request_id: string;
  startup_id: string;
  description: string;
  evidence_type: 'receipt' | 'bank_statement' | 'photo' | 'report' | 'other';
  form_data: Record<string, unknown>;
  status: 'pending' | 'verified' | 'rejected';
  verified_by: string | null;
  verified_by_name?: string | null;
  verified_at: string | null;
  submitted_at: string;
  amount?: number;
  purpose?: string;
  startup_name?: string;
}

export interface AwardLetter {
  id: string;
  startup_id: string;
  issued_by: string;
  issued_by_name?: string;
  form_data: Record<string, unknown>;
  pdf_file_path: string | null;
  status: 'issued';
  issued_at: string;
  created_at: string;
  updated_at: string;
}

export interface AwardLetterPrefill {
  recipient_title: string;
  recipient_name: string;
  project_title: string;
  fund_amount: string;
  ref_no: string;
  date: string;
  code_no: string;
}
