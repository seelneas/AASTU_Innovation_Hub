import api from '@/lib/api';

export interface BudgetRequest {
  id: string;
  project_id: string;
  amount: number;
  justification: string;
  status: 'pending_coordinator' | 'pending_uil' | 'pending_vp' | 'approved' | 'rejected';
  coordinator_id?: string;
  reviewer_id?: string;
  reviewer_feedback?: string;
  created_at: string;
  updated_at: string;
  project_title?: string;
  applicant_name?: string;
}

export const financeService = {
  async getBudgetRequests(): Promise<BudgetRequest[]> {
    const response = await api.get('/finance/budgets');
    return response.data.data;
  },

  async submitBudgetRequest(data: { project_id: string; amount: number; justification: string }): Promise<BudgetRequest> {
    const response = await api.post('/finance/budgets', data);
    return response.data.data;
  },

  async routeBudgetRequest(id: string): Promise<{ data: BudgetRequest; routed_to: 'UIL' | 'VP' }> {
    const response = await api.post(`/finance/budgets/${id}/route`);
    return response.data;
  },

  async evaluateBudgetRequest(id: string, data: { decision: 'approved' | 'rejected'; feedback: string }): Promise<BudgetRequest> {
    const response = await api.post(`/finance/budgets/${id}/evaluate`, data);
    return response.data.data;
  }
};
