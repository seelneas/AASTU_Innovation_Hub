import type { User, Startup, Notification, Competition, BudgetRequest, ProfitShareReport, Assessment, Meeting, Document, Deadline, IndustryPartner, Testimonial } from '@/types';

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
  { id: '1', name: 'AgriTech Solutions', founder: 'Abebe Tadesse', founderId: '1', stage: 3, status: 'in-progress', department: 'Software Engineering', lastActivity: '2025-04-28', description: 'Smart irrigation system for smallholder farmers', advisorId: '3', budgetRequested: 45000, budgetApproved: 35000, profitShareTotal: 0 },
  { id: '2', name: 'MediConnect', founder: 'Hiwot Girma', founderId: '2', stage: 5, status: 'approved', department: 'Biotechnology', lastActivity: '2025-04-25', description: 'Telemedicine platform for rural healthcare', advisorId: '3', budgetRequested: 120000, budgetApproved: 100000, profitShareTotal: 45000 },
  { id: '3', name: 'GreenBuild', founder: 'Dawit Mekonnen', founderId: '3', stage: 2, status: 'pending', department: 'Architecture', lastActivity: '2025-04-20', description: 'Sustainable building materials from local waste', advisorId: '4', budgetRequested: 25000, budgetApproved: 0, profitShareTotal: 0 },
  { id: '4', name: 'PowerGrid AI', founder: 'Selam Alemu', founderId: '4', stage: 6, status: 'approved', department: 'Electrical Engineering', lastActivity: '2025-04-29', description: 'AI-powered energy distribution optimization', advisorId: '4', budgetRequested: 85000, budgetApproved: 75000, profitShareTotal: 78000 },
  { id: '5', name: 'EduSpark', founder: 'Yonas Bekele', founderId: '5', stage: 1, status: 'in-progress', department: 'Software Engineering', lastActivity: '2025-04-18', description: 'Gamified STEM learning platform for K-12', advisorId: '5', budgetRequested: 0, budgetApproved: 0, profitShareTotal: 0 },
  { id: '6', name: 'Waste2Wealth', founder: 'Tigist Haile', founderId: '6', stage: 4, status: 'approved', department: 'Civil Engineering', lastActivity: '2025-04-22', description: 'Municipal waste processing and recycling', advisorId: '5', budgetRequested: 150000, budgetApproved: 120000, profitShareTotal: 0 },
  { id: '7', name: 'FarmData', founder: 'Kebede Asfaw', founderId: '7', stage: 0, status: 'pending', department: 'Mechanical Engineering', lastActivity: '2025-04-15', description: 'IoT sensors for farm monitoring', advisorId: '', budgetRequested: 0, budgetApproved: 0, profitShareTotal: 0 },
  { id: '8', name: 'CraftHub', founder: 'Meron Teshome', founderId: '8', stage: 7, status: 'approved', department: 'Architecture', lastActivity: '2025-04-10', description: 'Digital marketplace for Ethiopian artisans', advisorId: '6', budgetRequested: 60000, budgetApproved: 50000, profitShareTotal: 120000 },
  { id: '9', name: 'SolarCharge', founder: 'Bereket Alemayehu', founderId: '9', stage: 3, status: 'in-progress', department: 'Electrical Engineering', lastActivity: '2025-04-26', description: 'Portable solar charging stations', advisorId: '6', budgetRequested: 55000, budgetApproved: 45000, profitShareTotal: 0 },
  { id: '10', name: 'HealthBot', founder: 'Lidya Tadesse', founderId: '10', stage: 2, status: 'overdue', department: 'Biotechnology', lastActivity: '2025-04-05', description: 'AI health assistant for symptom checking', advisorId: '7', budgetRequested: 35000, budgetApproved: 0, profitShareTotal: 0 }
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
  { id: '1', name: 'Spring Demo Day 2025', date: '2025-05-15', maxWinners: 10, participants: 24, winnersSelected: false, status: 'upcoming' },
  { id: '2', name: 'Innovation Challenge Q1', date: '2025-03-20', maxWinners: 5, participants: 18, winnersSelected: true, status: 'completed' },
  { id: '3', name: 'AgriTech Hackathon', date: '2025-06-10', maxWinners: 3, participants: 12, winnersSelected: false, status: 'upcoming' },
  { id: '4', name: 'Health Innovation Fair', date: '2025-04-30', maxWinners: 8, participants: 20, winnersSelected: false, status: 'active' },
  { id: '5', name: 'GreenTech Competition', date: '2025-02-15', maxWinners: 6, participants: 15, winnersSelected: true, status: 'completed' }
];

export const budgetRequests: BudgetRequest[] = [
  { id: '1', startupId: '1', startupName: 'AgriTech Solutions', amount: 45000, category: 'Equipment & Prototyping', requestedDate: '2025-04-20', status: 'approved', uilRecommendation: 'Recommended' },
  { id: '2', startupId: '2', startupName: 'MediConnect', amount: 120000, category: 'Software Development', requestedDate: '2025-04-15', status: 'approved', uilRecommendation: 'Recommended with conditions' },
  { id: '3', startupId: '3', startupName: 'GreenBuild', amount: 25000, category: 'Materials Research', requestedDate: '2025-04-22', status: 'pending' },
  { id: '4', startupId: '6', startupName: 'Waste2Wealth', amount: 150000, category: 'Infrastructure Setup', requestedDate: '2025-04-18', status: 'pending', uilRecommendation: 'Needs VP approval' },
  { id: '5', startupId: '4', startupName: 'PowerGrid AI', amount: 85000, category: 'Cloud Computing & AI', requestedDate: '2025-04-10', status: 'approved', uilRecommendation: 'Recommended' },
  { id: '6', startupId: '9', startupName: 'SolarCharge', amount: 55000, category: 'Solar Components', requestedDate: '2025-04-25', status: 'pending' }
];

export const profitShareReports: ProfitShareReport[] = [
  { id: '1', startupId: '2', quarter: 'Q1', year: 2025, revenue: 250000, profit: 125000, universityShare: 12500, submittedAt: '2025-04-05' },
  { id: '2', startupId: '2', quarter: 'Q4', year: 2024, revenue: 220000, profit: 110000, universityShare: 11000, submittedAt: '2025-01-10' },
  { id: '3', startupId: '4', quarter: 'Q1', year: 2025, revenue: 180000, profit: 90000, universityShare: 9000, submittedAt: '2025-04-08' },
  { id: '4', startupId: '8', quarter: 'Q1', year: 2025, revenue: 300000, profit: 150000, universityShare: 15000, submittedAt: '2025-04-01' },
  { id: '5', startupId: '4', quarter: 'Q4', year: 2024, revenue: 150000, profit: 75000, universityShare: 7500, submittedAt: '2025-01-15' },
  { id: '6', startupId: '8', quarter: 'Q4', year: 2024, revenue: 280000, profit: 140000, universityShare: 14000, submittedAt: '2025-01-08' }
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
