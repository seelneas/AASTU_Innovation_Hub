export type UserRole = 'student' | 'mentor' | 'coordinator' | 'advisor' | 'uil' | 'vp' | 'president';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar?: string;
  department?: string;
  year?: string;
  studentId?: string;
  phone?: string;
}

export type StartupStage = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface Startup {
  id: string;
  name: string;
  founder: string;
  founderId: string;
  stage: StartupStage;
  status: 'pending' | 'approved' | 'rejected' | 'in-progress' | 'overdue';
  department: string;
  lastActivity: string;
  description?: string;
  advisorId?: string;
  budgetRequested?: number;
  budgetApproved?: number;
  profitShareTotal?: number;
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

export interface Competition {
  id: string;
  name: string;
  date: string;
  maxWinners: number;
  participants: number;
  winnersSelected: boolean;
  status: 'upcoming' | 'active' | 'completed';
  rubricWeights?: Record<string, number>;
}

export interface BudgetRequest {
  id: string;
  startupId: string;
  startupName: string;
  amount: number;
  category: string;
  requestedDate: string;
  status: 'pending' | 'approved' | 'rejected';
  uilRecommendation?: string;
}

export interface ProfitShareReport {
  id: string;
  startupId: string;
  quarter: string;
  year: number;
  revenue: number;
  profit: number;
  universityShare: number;
  submittedAt: string;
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
  type: 'student' | 'mentor' | 'industry';
}

export interface NavItem {
  label: string;
  path: string;
  icon: string;
}
