import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { DollarSign, CheckCircle2, XCircle, Loader2, FileText } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { financeService } from '@/services/financeService';
import type { BudgetRequest } from '@/services/financeService';
import { cn } from '@/lib/utils';

export function FinanceDashboard() {
  const { user } = useAuth();
  const [requests, setRequests] = useState<BudgetRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [evaluating, setEvaluating] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');

  const fetchRequests = async () => {
    setLoading(true);
    try {
      const data = await financeService.getBudgetRequests();
      setRequests(data || []);
    } catch (error) {
      console.error('Failed to load budget requests:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  const handleEvaluate = async (id: string, decision: 'approved' | 'rejected') => {
    try {
      await financeService.evaluateBudgetRequest(id, { decision, feedback });
      alert(`Budget request ${decision} successfully.`);
      setEvaluating(null);
      setFeedback('');
      fetchRequests();
    } catch (err) {
      console.error(err);
      alert('Failed to evaluate budget request.');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-black text-foreground tracking-tight">Financial Approvals</h1>
        <p className="text-muted-foreground mt-1 flex items-center gap-2">
          {user?.role === 'uil' ? 'University Industry Linkage (Budgets ≤ 100k)' : 'Vice President (Budgets > 100k)'}
        </p>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-card rounded-xl border border-border p-6 shadow-sm flex items-center gap-4"
        >
          <div className="w-12 h-12 rounded-full bg-amber-100 flex items-center justify-center text-amber-700">
            <DollarSign className="w-6 h-6" />
          </div>
          <div>
            <p className="text-sm text-muted-foreground font-medium uppercase tracking-wider">Pending Requests</p>
            <p className="text-3xl font-black text-foreground">{requests.filter(r => r.status.includes('pending')).length}</p>
          </div>
        </motion.div>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="bg-card rounded-xl border border-border overflow-hidden shadow-sm"
      >
        <div className="p-6 border-b border-border">
          <h3 className="font-bold text-foreground flex items-center gap-2">
            <FileText className="w-5 h-5 text-primary" /> Review Queue
          </h3>
        </div>
        
        {requests.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground">
            <CheckCircle2 className="w-16 h-16 text-green-400/50 mx-auto mb-4" />
            <p className="text-lg font-medium">All caught up!</p>
            <p className="text-sm">No budget requests require your approval right now.</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {requests.map(req => (
              <div key={req.id} className="p-6 hover:bg-secondary/50 transition-colors">
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="space-y-1 flex-1">
                    <div className="flex items-center gap-3">
                      <h4 className="font-bold text-lg text-foreground">{req.project_title || 'Untitled Project'}</h4>
                      <span className={cn(
                        "px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider",
                        req.status === 'approved' ? "bg-green-100 text-green-700" :
                        req.status === 'rejected' ? "bg-red-100 text-red-700" :
                        "bg-amber-100 text-amber-700"
                      )}>
                        {req.status.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground font-medium">
                      Requested by <span className="text-foreground">{req.applicant_name}</span>
                    </p>
                    
                    <div className="mt-4 bg-background rounded-lg p-4 border border-border">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Amount Requested</span>
                        <span className="text-xl font-black text-primary">{req.amount.toLocaleString()} ETB</span>
                      </div>
                      <p className="text-sm text-foreground mt-3 border-t border-border pt-3">
                        <span className="font-bold text-muted-foreground mr-2">Justification:</span>
                        {req.justification}
                      </p>
                    </div>
                  </div>

                  {req.status.includes('pending') && (
                    <div className="md:w-72 bg-card border border-border rounded-xl p-4 shadow-sm">
                      <h5 className="text-sm font-bold mb-3">Your Evaluation</h5>
                      <textarea
                        value={evaluating === req.id ? feedback : ''}
                        onChange={(e) => {
                          setEvaluating(req.id);
                          setFeedback(e.target.value);
                        }}
                        placeholder="Add comments or feedback (optional)..."
                        className="w-full text-sm p-3 rounded-lg border border-input bg-background mb-3 focus:ring-2 focus:ring-primary h-24 resize-none"
                      />
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleEvaluate(req.id, 'rejected')}
                          className="flex-1 py-2 bg-red-50 text-red-600 hover:bg-red-100 font-bold rounded-lg text-sm transition-colors flex justify-center items-center gap-2"
                        >
                          <XCircle className="w-4 h-4" /> Reject
                        </button>
                        <button
                          onClick={() => handleEvaluate(req.id, 'approved')}
                          className="flex-1 py-2 bg-green-500 text-white hover:bg-green-600 font-bold rounded-lg text-sm transition-colors flex justify-center items-center gap-2"
                        >
                          <CheckCircle2 className="w-4 h-4" /> Approve
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </motion.div>
    </div>
  );
}
