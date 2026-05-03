import api from '@/lib/api';

export interface AIAssessmentResponse {
  scores: {
    novelty: number;
    feasibility: number;
    market_potential: number;
    team_capability: number;
  };
  overall_score_out_of_40: number;
  feedback: {
    novelty: string;
    feasibility: string;
    market_potential: string;
    team_capability: string;
  };
  overall_feedback: string;
  recommendation: 'approve' | 'reject' | 'revision_requested';
  error?: string;
}

export interface EvaluationFormData {
  novelty_score: number;
  feasibility_score: number;
  market_potential_score: number;
  team_capability_score: number;
  evaluator_feedback: string;
  ai_score?: number;
  ai_feedback?: string;
  ai_raw_response?: any;
  decision: 'approved' | 'rejected' | 'revision_requested';
}

export const evaluationService = {
  async runAIAssessment(applicationId: string): Promise<AIAssessmentResponse> {
    const response = await api.post(`/evaluations/${applicationId}/ai-assess`);
    return response.data.data;
  },

  async submitEvaluation(applicationId: string, data: EvaluationFormData): Promise<any> {
    const response = await api.post(`/evaluations/${applicationId}`, data);
    return response.data;
  }
};
