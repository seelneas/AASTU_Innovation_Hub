import type { User, Startup, Notification, Competition, BudgetRequest, ProfitReport, Assessment, Meeting, Document, Deadline, IndustryPartner, Testimonial } from '@/types';

export const demoUser: User = {
  id: '1',
  name: 'Abebe Tadesse',
  email: 'abebe.tadesse@aastu.edu.et',
  role: 'innovator',
  avatar: '/success-1.jpg',
  department: 'Software Engineering',
  year: '4th Year',
  college: 'ELEC',
  phone: '+251911234567'
};

export const roleUsers: Record<string, User> = {
  innovator: { ...demoUser, role: 'innovator', name: 'Abebe Tadesse', department: 'Software Engineering', year: '4th Year' },
  mentor: { ...demoUser, role: 'mentor', name: 'Dr. Selam Kebede', department: 'Computer Science', avatar: '/success-3.jpg' },
  coordinator: { ...demoUser, role: 'coordinator', name: 'Dr. Yonas Alemu', department: 'Innovation Office' },
  advisor: { ...demoUser, role: 'advisor', name: 'Prof. Hiowt Lemma', department: 'Business School' },
  uil: { ...demoUser, role: 'uil', name: 'Mrs. Bethlehem Girma', department: 'UIL Office' },
  vp: { ...demoUser, role: 'vp', name: 'Dr. Mekonnen Tesfaye', department: 'VP Academic' },
  president: { ...demoUser, role: 'president', name: 'Prof. Dereje Wolde', department: 'President Office' }
};

export const startups: Startup[] = [
  { id: '1', name: 'AgriTech Solutions', founder_name: 'Abebe Tadesse', email: null, pipeline_stage: 3, pipeline_status: 'competition_ready', is_competition_winner: false, department: 'Software Engineering', advisor_id: '3', advisor_name: null, budget_requested: 45000, budget_approved: 35000, profit_share_total: 0, notes: 'Smart irrigation system for smallholder farmers', created_at: '2025-04-28', updated_at: '2025-04-28', record_type: 'startup' },
  { id: '2', name: 'MediConnect', founder_name: 'Hiwot Girma', email: null, pipeline_stage: 5, pipeline_status: 'business', is_competition_winner: true, department: 'Biotechnology', advisor_id: '3', advisor_name: null, budget_requested: 120000, budget_approved: 100000, profit_share_total: 45000, notes: 'Telemedicine platform for rural healthcare', created_at: '2025-04-25', updated_at: '2025-04-25', record_type: 'startup' },
  { id: '3', name: 'GreenBuild', founder_name: 'Dawit Mekonnen', email: null, pipeline_stage: 2, pipeline_status: 'prototyping', is_competition_winner: false, department: 'Architecture', advisor_id: '4', advisor_name: null, budget_requested: 25000, budget_approved: 0, profit_share_total: 0, notes: 'Sustainable building materials from local waste', created_at: '2025-04-20', updated_at: '2025-04-20', record_type: 'startup' },
  { id: '4', name: 'PowerGrid AI', founder_name: 'Selam Alemu', email: null, pipeline_stage: 6, pipeline_status: 'business', is_competition_winner: true, department: 'Electrical Engineering', advisor_id: '4', advisor_name: null, budget_requested: 85000, budget_approved: 75000, profit_share_total: 78000, notes: 'AI-powered energy distribution optimization', created_at: '2025-04-29', updated_at: '2025-04-29', record_type: 'startup' },
  { id: '5', name: 'EduSpark', founder_name: 'Yonas Bekele', email: null, pipeline_stage: 1, pipeline_status: 'under_review', is_competition_winner: false, department: 'Software Engineering', advisor_id: '5', advisor_name: null, budget_requested: 0, budget_approved: 0, profit_share_total: 0, notes: 'Gamified STEM learning platform for K-12', created_at: '2025-04-18', updated_at: '2025-04-18', record_type: 'startup' },
  { id: '6', name: 'Waste2Wealth', founder_name: 'Tigist Haile', email: null, pipeline_stage: 4, pipeline_status: 'incubating', is_competition_winner: true, department: 'Civil Engineering', advisor_id: '5', advisor_name: null, budget_requested: 150000, budget_approved: 120000, profit_share_total: 0, notes: 'Municipal waste processing and recycling', created_at: '2025-04-22', updated_at: '2025-04-22', record_type: 'startup' },
  { id: '7', name: 'FarmData', founder_name: 'Kebede Asfaw', email: null, pipeline_stage: 0, pipeline_status: 'submitted', is_competition_winner: false, department: 'Mechanical Engineering', advisor_id: null, advisor_name: null, budget_requested: 0, budget_approved: 0, profit_share_total: 0, notes: 'IoT sensors for farm monitoring', created_at: '2025-04-15', updated_at: '2025-04-15', record_type: 'startup' },
  { id: '8', name: 'CraftHub', founder_name: 'Meron Teshome', email: null, pipeline_stage: 7, pipeline_status: 'graduated', is_competition_winner: true, department: 'Architecture', advisor_id: '6', advisor_name: null, budget_requested: 60000, budget_approved: 50000, profit_share_total: 120000, notes: 'Digital marketplace for Ethiopian artisans', created_at: '2025-04-10', updated_at: '2025-04-10', record_type: 'startup' },
  { id: '9', name: 'SolarCharge', founder_name: 'Bereket Alemayehu', email: null, pipeline_stage: 3, pipeline_status: 'competition_ready', is_competition_winner: false, department: 'Electrical Engineering', advisor_id: '6', advisor_name: null, budget_requested: 55000, budget_approved: 45000, profit_share_total: 0, notes: 'Portable solar charging stations', created_at: '2025-04-26', updated_at: '2025-04-26', record_type: 'startup' },
  { id: '10', name: 'HealthBot', founder_name: 'Lidya Tadesse', email: null, pipeline_stage: 2, pipeline_status: 'under_review', is_competition_winner: false, department: 'Biotechnology', advisor_id: '7', advisor_name: null, budget_requested: 35000, budget_approved: 0, profit_share_total: 0, notes: 'AI health assistant for symptom checking', created_at: '2025-04-05', updated_at: '2025-04-05', record_type: 'startup' }
];

export const notifications: Notification[] = [
  { id: '1', type: 'info', title: 'Idea Assessment Complete', message: 'Your AgriTech Solutions idea has been assessed. Score: 42/50.', timestamp: '2025-04-28 14:30', read: false, link: '/dashboard/innovator' },
  { id: '2', type: 'success', title: 'Budget Approved', message: 'Your budget request for 35,000 ETB has been approved by UIL.', timestamp: '2025-04-26 09:15', read: false, link: '/dashboard/innovator' },
  { id: '3', type: 'warning', title: 'Deadline Approaching', message: 'Competition registration closes in 2 days.', timestamp: '2025-04-27 16:00', read: true, link: '/dashboard/innovator' },
  { id: '4', type: 'info', title: 'Advisor Assigned', message: 'Prof. Hiowt Lemma has been assigned as your advisor.', timestamp: '2025-04-20 11:30', read: true, link: '/dashboard/innovator' },
  { id: '5', type: 'error', title: 'Document Rejected', message: 'Your prototype document needs revision. See comments.', timestamp: '2025-04-18 10:00', read: true, link: '/dashboard/innovator' },
  { id: '6', type: 'success', title: 'Stage Advanced', message: 'Congratulations! You have advanced to Stage 3: Compete.', timestamp: '2025-04-15 13:45', read: false, link: '/dashboard/innovator' },
  { id: '7', type: 'info', title: 'Meeting Scheduled', message: 'Check-in meeting with Dr. Selam Kebede on May 5, 2025.', timestamp: '2025-04-29 08:00', read: false, link: '/dashboard/mentor' },
  { id: '8', type: 'warning', title: 'Assessment Overdue', message: 'PowerGrid AI assessment is 2 days overdue.', timestamp: '2025-04-28 17:00', read: false, link: '/dashboard/mentor' }
];

export const competitions: Competition[] = [
  { id: '1', name: 'Spring Demo Day 2025', description: null, date: '2025-05-15', max_winners: 10, participant_count: 24, winner_count: 0, winners_selected: false, status: 'upcoming', created_by: '1', participants: [], created_at: '2025-04-01', updated_at: '2025-04-01' },
  { id: '2', name: 'Innovation Challenge Q1', description: null, date: '2025-03-20', max_winners: 5, participant_count: 18, winner_count: 5, winners_selected: true, status: 'completed', created_by: '1', participants: [], created_at: '2025-02-01', updated_at: '2025-03-20' },
  { id: '3', name: 'AgriTech Hackathon', description: null, date: '2025-06-10', max_winners: 3, participant_count: 12, winner_count: 0, winners_selected: false, status: 'upcoming', created_by: '1', participants: [], created_at: '2025-05-01', updated_at: '2025-05-01' },
  { id: '4', name: 'Health Innovation Fair', description: null, date: '2025-04-30', max_winners: 8, participant_count: 20, winner_count: 0, winners_selected: false, status: 'active', created_by: '1', participants: [], created_at: '2025-04-01', updated_at: '2025-04-01' },
  { id: '5', name: 'GreenTech Competition', description: null, date: '2025-02-15', max_winners: 6, participant_count: 15, winner_count: 6, winners_selected: true, status: 'completed', created_by: '1', participants: [], created_at: '2025-01-01', updated_at: '2025-02-15' }
];

export const budgetRequests: BudgetRequest[] = [
  { id: '1', amount: 45000, category: 'Equipment & Prototyping', description: 'AgriTech Solutions — Recommended', status: 'approved', requested_at: '2025-04-20', coordinator_forwarded_at: null },
  { id: '2', amount: 120000, category: 'Software Development', description: 'MediConnect — Recommended with conditions', status: 'approved', requested_at: '2025-04-15', coordinator_forwarded_at: null },
  { id: '3', amount: 25000, category: 'Materials Research', description: 'GreenBuild', status: 'pending', requested_at: '2025-04-22', coordinator_forwarded_at: null },
  { id: '4', amount: 150000, category: 'Infrastructure Setup', description: 'Waste2Wealth — Needs VP approval', status: 'forwarded_vp', requested_at: '2025-04-18', coordinator_forwarded_at: '2025-04-19' },
  { id: '5', amount: 85000, category: 'Cloud Computing & AI', description: 'PowerGrid AI — Recommended', status: 'approved', requested_at: '2025-04-10', coordinator_forwarded_at: null },
  { id: '6', amount: 55000, category: 'Solar Components', description: 'SolarCharge', status: 'pending', requested_at: '2025-04-25', coordinator_forwarded_at: null }
];

export const profitShareReports: ProfitReport[] = [
  { id: '1', startup_id: '2', startup_name: 'MediConnect', founder_name: 'Hiwot Girma', pipeline_stage: 5, quarter: 'Q1', year: 2025, revenue: 250000, profit: 125000, university_share: 12500, submitted_by_name: null, submitted_at: '2025-04-05', verified_at: null },
  { id: '2', startup_id: '2', startup_name: 'MediConnect', founder_name: 'Hiwot Girma', pipeline_stage: 5, quarter: 'Q4', year: 2024, revenue: 220000, profit: 110000, university_share: 11000, submitted_by_name: null, submitted_at: '2025-01-10', verified_at: null },
  { id: '3', startup_id: '4', startup_name: 'PowerGrid AI', founder_name: 'Selam Alemu', pipeline_stage: 6, quarter: 'Q1', year: 2025, revenue: 180000, profit: 90000, university_share: 9000, submitted_by_name: null, submitted_at: '2025-04-08', verified_at: null },
  { id: '4', startup_id: '8', startup_name: 'CraftHub', founder_name: 'Meron Teshome', pipeline_stage: 7, quarter: 'Q1', year: 2025, revenue: 300000, profit: 150000, university_share: 15000, submitted_by_name: null, submitted_at: '2025-04-01', verified_at: null },
  { id: '5', startup_id: '4', startup_name: 'PowerGrid AI', founder_name: 'Selam Alemu', pipeline_stage: 6, quarter: 'Q4', year: 2024, revenue: 150000, profit: 75000, university_share: 7500, submitted_by_name: null, submitted_at: '2025-01-15', verified_at: null },
  { id: '6', startup_id: '8', startup_name: 'CraftHub', founder_name: 'Meron Teshome', pipeline_stage: 7, quarter: 'Q4', year: 2024, revenue: 280000, profit: 140000, university_share: 14000, submitted_by_name: null, submitted_at: '2025-01-08', verified_at: null }
];

export const assessments: Assessment[] = [
  { id: '1', startupId: '1', startupName: 'AgriTech Solutions', idea: 'Smart irrigation for smallholder farmers', submittedDate: '2025-04-20', urgency: 'upcoming', status: 'pending' },
  { id: '2', startupId: '5', startupName: 'EduSpark', idea: 'Gamified STEM learning platform', submittedDate: '2025-04-18', urgency: 'due-today', status: 'pending' },
  { id: '3', startupId: '10', startupName: 'HealthBot', idea: 'AI health assistant', submittedDate: '2025-04-05', urgency: 'overdue', status: 'pending' },
  { id: '4', startupId: '7', startupName: 'FarmData', idea: 'IoT sensors for farms', submittedDate: '2025-04-15', urgency: 'upcoming', status: 'completed', scores: { problemClarity: 8, solutionViability: 7, marketPotential: 6, technicalFeasibility: 7, teamCapability: 8 }, verdict: 'approve', feedback: 'Strong idea with clear market need. Team has technical capability.' },
  { id: '5', startupId: '3', startupName: 'GreenBuild', idea: 'Sustainable building materials', submittedDate: '2025-04-10', urgency: 'upcoming', status: 'completed', scores: { problemClarity: 7, solutionViability: 6, marketPotential: 7, technicalFeasibility: 5, teamCapability: 7 }, verdict: 'revise', feedback: 'Technical feasibility needs more validation. Revise with lab test results.' }
];

export const meetings: Meeting[] = [
  { id: '1', title: 'Weekly Check-in: AgriTech', date: '2025-05-05', time: '10:00 AM', location: 'Innovation Lab Room 302', attendees: ['Dr. Selam Kebede', 'Abebe Tadesse'], status: 'scheduled' },
  { id: '2', title: 'Mentor Sync: MediConnect', date: '2025-05-03', time: '02:00 PM', location: 'Virtual (Zoom)', attendees: ['Dr. Selam Kebede', 'Hiwot Girma'], status: 'scheduled' },
  { id: '3', title: 'Assessment Review: GreenBuild', date: '2025-04-25', time: '11:00 AM', location: 'Conference Room A', attendees: ['Prof. Hiowt Lemma', 'Dawit Mekonnen'], status: 'completed' },
  { id: '4', title: 'Budget Discussion: Waste2Wealth', date: '2025-04-28', time: '09:30 AM', location: 'UIL Office', attendees: ['Mrs. Bethlehem Girma', 'Tigist Haile'], status: 'completed' },
  { id: '5', title: 'Demo Day Prep: SolarCharge', date: '2025-05-10', time: '03:00 PM', location: 'Main Auditorium', attendees: ['Prof. Hiowt Lemma', 'Bereket Alemayehu'], status: 'scheduled' }
];

export const documents: Document[] = [
  { id: '1', name: 'Idea Submission - AgriTech.pdf', type: 'PDF', status: 'approved', uploadedAt: '2025-04-15', size: '2.4 MB' },
  { id: '2', name: 'Prototype Report v1.docx', type: 'DOCX', status: 'rejected', uploadedAt: '2025-04-18', size: '1.8 MB' },
  { id: '3', name: 'Competition Pitch Deck.pptx', type: 'PPTX', status: 'pending', uploadedAt: '2025-04-22', size: '5.2 MB' },
  { id: '4', name: 'Budget Breakdown.xlsx', type: 'XLSX', status: 'approved', uploadedAt: '2025-04-20', size: '156 KB' },
  { id: '5', name: 'Team CVs.pdf', type: 'PDF', status: 'approved', uploadedAt: '2025-04-12', size: '890 KB' }
];

export const deadlines: Deadline[] = [
  { id: '1', title: 'Competition Registration', date: '2025-05-01', type: 'submission', priority: 'high' },
  { id: '2', title: 'Prototype Demo', date: '2025-05-10', type: 'review', priority: 'high' },
  { id: '3', title: 'Advisor Check-in', date: '2025-05-05', type: 'meeting', priority: 'medium' },
  { id: '4', title: 'Budget Report Q2', date: '2025-06-01', type: 'payment', priority: 'medium' }
];

export const industryPartners: IndustryPartner[] = [
  { id: '1', name: 'TechCorp Ethiopia', sector: 'Technology', contact: '+251911111111', email: 'partnerships@techcorp.et', status: 'active' },
  { id: '2', name: 'AgriGreen PLC', sector: 'Agriculture', contact: '+251922222222', email: 'info@agrigreen.et', status: 'active' },
  { id: '3', name: 'EthioHealth Systems', sector: 'Healthcare', contact: '+251933333333', email: 'contact@ethiohealth.et', status: 'active' },
  { id: '4', name: 'GreenEnergy Co', sector: 'Energy', contact: '+251944444444', email: 'hello@greenenergy.et', status: 'active' },
  { id: '5', name: 'BuildRight Construction', sector: 'Construction', contact: '+251955555555', email: 'sales@buildright.et', status: 'inactive' }
];

export const testimonials: Testimonial[] = [
  { id: '1', quote: 'The mentorship I received transformed my thesis into a profitable agritech startup. The structured pipeline helped me focus on what matters most.', author: 'Abebe Tadesse', role: 'Co-founder', company: 'AgriTech Solutions', avatar: '/success-1.jpg', type: 'innovator' },
  { id: '2', quote: 'Seeing innovators evolve from idea to revenue-generating business is incredibly rewarding. AASTU IIC has created a world-class ecosystem.', author: 'Dr. Selam Kebede', role: 'Faculty Mentor', company: 'AASTU Computer Science', avatar: '/success-2.jpg', type: 'mentor' },
  { id: '3', quote: 'AASTU startups bring fresh innovation to the Ethiopian market. We have partnered with three graduates and look forward to more.', author: 'Kidus Mekonnen', role: 'Partnership Director', company: 'TechCorp Ethiopia', avatar: '/success-3.jpg', type: 'industry' }
];

export const advisors = [
  { id: '3', name: 'Prof. Hiowt Lemma', department: 'Business School', email: 'hiowt.lemma@aastu.edu.et', assignedStartups: 3 },
  { id: '4', name: 'Dr. Ashenafi Bekele', department: 'Electrical Engineering', email: 'ashenafi.b@aastu.edu.et', assignedStartups: 2 },
  { id: '5', name: 'Prof. Tigest Alemayehu', department: 'Biotechnology', email: 'tigest.a@aastu.edu.et', assignedStartups: 2 },
  { id: '6', name: 'Dr. Yonas Haile', department: 'Architecture', email: 'yonas.h@aastu.edu.et', assignedStartups: 2 },
  { id: '7', name: 'Prof. Mekdes Teshome', department: 'Mechanical Engineering', email: 'mekdes.t@aastu.edu.et', assignedStartups: 1 }
];

export const quarterlyData = [
  { quarter: 'Q1 2023', startupsEntered: 8, graduated: 2, profitShare: 15000, successRate: 65 },
  { quarter: 'Q2 2023', startupsEntered: 12, graduated: 3, profitShare: 28000, successRate: 70 },
  { quarter: 'Q3 2023', startupsEntered: 10, graduated: 2, profitShare: 22000, successRate: 68 },
  { quarter: 'Q4 2023', startupsEntered: 15, graduated: 5, profitShare: 45000, successRate: 75 },
  { quarter: 'Q1 2024', startupsEntered: 14, graduated: 4, profitShare: 38000, successRate: 72 },
  { quarter: 'Q2 2024', startupsEntered: 18, graduated: 6, profitShare: 62000, successRate: 78 },
  { quarter: 'Q3 2024', startupsEntered: 16, graduated: 5, profitShare: 55000, successRate: 80 },
  { quarter: 'Q4 2024', startupsEntered: 20, graduated: 8, profitShare: 78000, successRate: 82 },
  { quarter: 'Q1 2025', startupsEntered: 22, graduated: 7, profitShare: 85000, successRate: 85 }
];

export const pipelineDistribution = [
  { stage: 'Submit', count: 12, label: 'Idea Submission' },
  { stage: 'Assess', count: 8, label: 'Assessment' },
  { stage: 'Prototype', count: 10, label: 'Prototyping' },
  { stage: 'Compete', count: 6, label: 'Competition' },
  { stage: 'Incubate', count: 5, label: 'Incubation' },
  { stage: 'Business', count: 4, label: 'Business Launch' },
  { stage: 'Revenue', count: 3, label: 'Revenue Stage' },
  { stage: 'Exit', count: 2, label: 'Graduation' }
];

export const profitShareByQuarter = [
  { quarter: 'Q1 2023', amount: 15000 },
  { quarter: 'Q2 2023', amount: 28000 },
  { quarter: 'Q3 2023', amount: 22000 },
  { quarter: 'Q4 2023', amount: 45000 },
  { quarter: 'Q1 2024', amount: 38000 },
  { quarter: 'Q2 2024', amount: 62000 },
  { quarter: 'Q3 2024', amount: 55000 },
  { quarter: 'Q4 2024', amount: 78000 },
  { quarter: 'Q1 2025', amount: 85000 }
];

export const stageNames = [
  'Submit Idea',
  'Assessment',
  'Prototype',
  'Competition',
  'Incubation',
  'Business Launch',
  'Revenue Stage',
  'Graduation'
];

export const stageActions = [
  'Submit Your Idea',
  'View Assessment',
  'Update Prototype',
  'Register for Competition',
  'Submit Proposal',
  'View Business Plan',
  'Report Revenue',
  'View Certificate'
];
