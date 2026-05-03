import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { X, Bot, CheckCircle2, XCircle, AlertCircle, Loader2, FileText } from 'lucide-react';
import { applicationService } from '@/services/applicationService';
import type { ApplicationDetail } from '@/services/applicationService';
import { evaluationService } from '@/services/evaluationService';
import type { AIAssessmentResponse } from '@/services/evaluationService';

interface ApplicationReviewModalProps {
  applicationId: string;
  onClose: () => void;
  onSuccess: () => void;
}

export function ApplicationReviewModal({ applicationId, onClose, onSuccess }: ApplicationReviewModalProps) {
  const [app, setApp] = useState<ApplicationDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<AIAssessmentResponse | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Form State
  const [novelty, setNovelty] = useState(5);
  const [feasibility, setFeasibility] = useState(5);
  const [market, setMarket] = useState(5);
  const [team, setTeam] = useState(5);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    const fetchApp = async () => {
      try {
        const data = await applicationService.getApplication(applicationId);
        setApp(data);
      } catch (err) {
        console.error('Failed to load application:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchApp();
  }, [applicationId]);

  const runAiAssessment = async () => {
    setAiLoading(true);
    try {
      const result = await evaluationService.runAIAssessment(applicationId);
      setAiResult(result);
      
      // Auto-fill scores if they exist
      if (result.scores) {
        setNovelty(result.scores.novelty || 5);
        setFeasibility(result.scores.feasibility || 5);
        setMarket(result.scores.market_potential || 5);
        setTeam(result.scores.team_capability || 5);
        setFeedback(result.overall_feedback || '');
      }
    } catch (err) {
      console.error('AI Assessment failed:', err);
      alert('AI Assessment failed. Check console.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleSubmit = async (decision: 'approved' | 'rejected' | 'revision_requested') => {
    if (!feedback.trim()) {
      alert('Feedback is required before submitting.');
      return;
    }

    setSubmitting(true);
    try {
      await evaluationService.submitEvaluation(applicationId, {
        novelty_score: novelty,
        feasibility_score: feasibility,
        market_potential_score: market,
        team_capability_score: team,
        evaluator_feedback: feedback,
        ai_score: aiResult?.overall_score_out_of_40,
        ai_feedback: aiResult?.overall_feedback,
        ai_raw_response: aiResult,
        decision
      });
      onSuccess();
    } catch (err) {
      console.error('Failed to submit evaluation:', err);
      alert('Failed to submit evaluation.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!app) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-card w-full max-w-5xl rounded-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-border flex items-center justify-between sticky top-0 bg-card z-10">
          <div>
            <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
              <FileText className="w-5 h-5 text-primary" /> Review Application
            </h2>
            <p className="text-sm text-muted-foreground">{app.project_title}</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-secondary rounded-full transition-colors text-muted-foreground hover:text-foreground">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 flex flex-col lg:flex-row gap-6">
          {/* Left Column: Application Data */}
          <div className="flex-1 space-y-6">
            <section className="bg-secondary/30 p-4 rounded-xl border border-border">
              <h3 className="text-sm font-bold text-foreground mb-3 uppercase tracking-wider">Applicant Details</h3>
              <div className="grid grid-cols-2 gap-4">
                <div><p className="text-xs text-muted-foreground">Name</p><p className="text-sm font-medium">{app.full_name}</p></div>
                <div><p className="text-xs text-muted-foreground">Department</p><p className="text-sm font-medium">{app.department} ({app.year_of_study})</p></div>
                <div><p className="text-xs text-muted-foreground">Email</p><p className="text-sm font-medium">{app.email_address}</p></div>
                <div><p className="text-xs text-muted-foreground">Phone</p><p className="text-sm font-medium">{app.phone_number}</p></div>
              </div>
            </section>

            <section className="space-y-4">
              <div>
                <h3 className="text-sm font-bold text-foreground mb-1">Short Summary</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{app.short_summary}</p>
              </div>
              <div>
                <h3 className="text-sm font-bold text-foreground mb-1">Background & Justification</h3>
                <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">{app.background_justification}</p>
              </div>
              <div>
                <h3 className="text-sm font-bold text-foreground mb-1">General Objective</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{app.general_objective}</p>
              </div>
              <div>
                <h3 className="text-sm font-bold text-foreground mb-1">Specific Objectives</h3>
                <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">{app.specific_objectives}</p>
              </div>
              <div>
                <h3 className="text-sm font-bold text-foreground mb-1">Methodology</h3>
                <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">{app.methodology}</p>
              </div>
            </section>
          </div>

          {/* Right Column: AI & Evaluation */}
          <div className="w-full lg:w-[400px] flex flex-col gap-6">
            {/* AI Assessment Panel */}
            <div className="bg-gradient-to-br from-blue-500/10 to-indigo-500/10 border border-blue-500/20 rounded-xl p-5 relative overflow-hidden">
              <div className="absolute top-0 right-0 p-4 opacity-10 pointer-events-none"><Bot className="w-24 h-24" /></div>
              <h3 className="text-base font-bold text-foreground mb-2 flex items-center gap-2">
                <Bot className="w-5 h-5 text-blue-500" /> AI Assessment Agent
              </h3>
              <p className="text-xs text-muted-foreground mb-4">Run the AI agent to get an automated score and feasibility check based on AASTU's criteria.</p>
              
              {!aiResult ? (
                <button 
                  onClick={runAiAssessment} 
                  disabled={aiLoading}
                  className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {aiLoading ? <><Loader2 className="w-4 h-4 animate-spin" /> Running Agent...</> : 'Run Assessment'}
                </button>
              ) : (
                <div className="space-y-3 relative z-10">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium">Overall Score</span>
                    <span className="text-lg font-bold text-blue-600">{aiResult.overall_score_out_of_40}/40</span>
                  </div>
                  <div className="space-y-1">
                    {Object.entries(aiResult.scores).map(([k, v]) => (
                      <div key={k} className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground capitalize">{k.replace('_', ' ')}</span>
                        <span className="font-medium text-foreground">{v}/10</span>
                      </div>
                    ))}
                  </div>
                  <div className="pt-2 border-t border-blue-500/20">
                    <p className="text-xs text-muted-foreground line-clamp-4">{aiResult.overall_feedback}</p>
                  </div>
                  <div className="pt-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-blue-600">AI Rec: {aiResult.recommendation.replace('_', ' ')}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Manual Evaluation Rubric */}
            <div className="bg-card border border-border rounded-xl p-5 flex-1 flex flex-col">
              <h3 className="text-base font-bold text-foreground mb-4">Mentor Evaluation</h3>
              
              <div className="space-y-4 flex-1">
                {[
                  { id: 'novelty', label: 'Novelty & Innovation', val: novelty, set: setNovelty },
                  { id: 'feasibility', label: 'Technical Feasibility', val: feasibility, set: setFeasibility },
                  { id: 'market', label: 'Market Potential', val: market, set: setMarket },
                  { id: 'team', label: 'Team Capability', val: team, set: setTeam },
                ].map(criterion => (
                  <div key={criterion.id}>
                    <div className="flex justify-between items-center mb-1">
                      <label className="text-xs font-medium text-foreground">{criterion.label}</label>
                      <span className="text-xs text-muted-foreground">{criterion.val}/10</span>
                    </div>
                    <input 
                      type="range" min="1" max="10" 
                      value={criterion.val} onChange={(e) => criterion.set(Number(e.target.value))}
                      className="w-full accent-primary"
                    />
                  </div>
                ))}
                
                <div className="pt-2">
                  <label className="text-xs font-medium text-foreground block mb-1">Final Feedback *</label>
                  <textarea 
                    rows={4}
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    placeholder="Provide constructive feedback for the student..."
                    className="w-full px-3 py-2 bg-secondary/50 border border-border rounded-lg text-sm placeholder:text-muted-foreground/50 focus:border-primary focus:ring-1 focus:ring-primary outline-none resize-none"
                  />
                </div>
              </div>

              {/* Actions */}
              <div className="pt-4 mt-4 border-t border-border space-y-2">
                <button 
                  onClick={() => handleSubmit('approved')} disabled={submitting}
                  className="w-full py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-lg font-medium text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" /> Approve for Prototyping
                </button>
                <div className="flex gap-2">
                  <button 
                    onClick={() => handleSubmit('revision_requested')} disabled={submitting}
                    className="flex-1 py-2 border border-amber-500/30 text-amber-600 bg-amber-500/10 hover:bg-amber-500/20 rounded-lg font-medium text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <AlertCircle className="w-4 h-4" /> Request Revision
                  </button>
                  <button 
                    onClick={() => handleSubmit('rejected')} disabled={submitting}
                    className="flex-1 py-2 border border-red-500/30 text-red-600 bg-red-500/10 hover:bg-red-500/20 rounded-lg font-medium text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <XCircle className="w-4 h-4" /> Reject
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
