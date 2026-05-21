import api from '@/lib/api';

export type AuditTier = 'Strong' | 'Promising' | 'Needs Revision' | 'Weak';

export interface SectionScoreDetail {
  score: number;
  rationale: string;
}

export interface MentorSectionScores {
  innovation_summary: SectionScoreDetail;
  objectives: SectionScoreDetail;
  application_methodology: SectionScoreDetail;
  timeline_resources: SectionScoreDetail;
}

export interface SimilarProject {
  title: string;
  url: string;
  snippet: string;
  relevance: 'high' | 'medium' | 'low';
}

export interface SavedAuditResponse {
  audit: InnovationAuditResult | null;
  assessed_at: string | null;
  created_at?: string | null;
}

export interface InnovationAuditResult {
  tier: AuditTier;
  assessed_at?: string;
  section_scores: MentorSectionScores;
  strengths: string[];
  concerns: string[];
  missing_elements: string[];
  suggested_reviewer_notes: string;
  novelty_summary: string;
  scores: {
    originality: number;
    business_demand: number;
    technical_feasibility: number;
  };
  overall_score: number;
  similar_projects: SimilarProject[];
  originality_analysis: string;
  market_analysis: string;
  feasibility_analysis: string;
  suggested_decision: string;
  decision_rationale: string;
}

/** Mentor application AI review (innovation audit). */
export const aiService = {
  getSavedAudit: async (applicationId: string): Promise<SavedAuditResponse> => {
    const res = await api.get(`/ai/audit/${applicationId}`);
    return res.data.data as SavedAuditResponse;
  },

  runAudit: async (applicationId: string): Promise<InnovationAuditResult> => {
    const res = await api.post('/ai/audit', { application_id: applicationId }, { timeout: 120000 });
    return res.data.data as InnovationAuditResult;
  },

  guideChat: async (
    message: string,
    history: { role: 'user' | 'assistant'; content: string }[] = []
  ): Promise<string> => {
    const res = await api.post(
      '/ai/guide/chat',
      { message, history },
      { timeout: 90000 }
    );
    return res.data.data.reply as string;
  },
};
