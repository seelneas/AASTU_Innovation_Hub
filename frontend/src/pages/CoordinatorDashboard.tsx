import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  BarChart3, Trophy, Briefcase, UserCheck, Search,
  Plus, CheckCircle2, Eye, Star, Users, DollarSign, Send, Loader2
} from 'lucide-react';
import { StatusBadge } from '@/components/StatusBadge';
import { cn } from '@/lib/utils';
import { startups, advisors, assessments } from '@/lib/demo-data'; // Kept for other tabs
import { UserManagement } from '@/components/UserManagement';

import { competitionService } from '@/services/competitionService';
import type { Competition } from '@/services/competitionService';
import { financeService } from '@/services/financeService';
import type { BudgetRequest } from '@/services/financeService';

export function CoordinatorDashboard() {
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('all');
  const [activeTab, setActiveTab] = useState('pipeline');

  const [competitions, setCompetitions] = useState<Competition[]>([]);
  const [budgets, setBudgets] = useState<BudgetRequest[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchDynamicData = async () => {
    setLoading(true);
    try {
      const [compRes, budgetRes] = await Promise.all([
        competitionService.getCompetitions(),
        financeService.getBudgetRequests()
      ]);
      setCompetitions(compRes || []);
      setBudgets(budgetRes || []);
    } catch (error) {
      console.error('Error fetching coordinator data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'competitions' || activeTab === 'budgets') {
      fetchDynamicData();
    }
  }, [activeTab]);

  const filteredStartups = startups.filter(s => {
    const matchesSearch = s.name.toLowerCase().includes(search.toLowerCase()) || s.founder.toLowerCase().includes(search.toLowerCase());
    const matchesStage = stageFilter === 'all' || s.stage.toString() === stageFilter;
    return matchesSearch && matchesStage;
  });

  const tabs = [
    { id: 'pipeline', label: 'Pipeline', icon: BarChart3 },
    { id: 'competitions', label: 'Competitions', icon: Trophy },
    { id: 'budgets', label: 'Budget Routing', icon: DollarSign },
    { id: 'proposals', label: 'Proposals', icon: Briefcase },
    { id: 'advisors', label: 'Advisors', icon: UserCheck },
    { id: 'users', label: 'User Management', icon: Users }
  ];

  const handleRouteBudget = async (id: string) => {
    try {
      const res = await financeService.routeBudgetRequest(id);
      alert(`Budget routed successfully to ${res.routed_to}!`);
      fetchDynamicData();
    } catch (err) {
      console.error(err);
      alert('Failed to route budget.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Tabs */}
      <div className="flex gap-1 bg-card rounded-xl border border-border p-1 overflow-x-auto">
        {tabs.map(t => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            className={cn(
              'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap',
              activeTab === t.id ? 'bg-primary text-white' : 'text-muted-foreground hover:bg-primary/10'
            )}
          >
            <t.icon className="w-4 h-4" /> {t.label}
          </button>
        ))}
      </div>

      {activeTab === 'pipeline' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search startups or founders..."
                className="w-full pl-10 pr-4 py-2.5 border border-border rounded-lg text-sm focus:ring-2 focus:ring-primary"
              />
            </div>
            <select
              value={stageFilter}
              onChange={e => setStageFilter(e.target.value)}
              className="px-4 py-2.5 border border-border rounded-lg text-sm focus:ring-2 focus:ring-primary bg-card"
            >
              <option value="all">All Stages</option>
              {[0,1,2,3,4,5,6,7].map(s => <option key={s} value={s.toString()}>Stage {s}</option>)}
            </select>
          </div>

          <div className="bg-card rounded-xl border border-border overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-border">
                  <tr>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Startup</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Founder</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Stage</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Status</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Last Activity</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredStartups.map(s => (
                    <tr key={s.id} className="hover:bg-secondary transition-colors">
                      <td className="px-4 py-3">
                        <p className="text-sm font-medium text-foreground">{s.name}</p>
                        <p className="text-xs text-muted-foreground">{s.department}</p>
                      </td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">{s.founder}</td>
                      <td className="px-4 py-3">
                        <span className="text-xs px-2 py-1 bg-primary/10 text-primary rounded-full font-medium">Stage {s.stage}</span>
                      </td>
                      <td className="px-4 py-3"><StatusBadge status={s.status} /></td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">{s.lastActivity}</td>
                      <td className="px-4 py-3">
                        <button className="p-1.5 hover:bg-primary/10 rounded-lg text-primary transition-colors">
                          <Eye className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </motion.div>
      )}

      {activeTab === 'competitions' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="font-semibold text-foreground">Pitch Competitions</h3>
            <button className="px-4 py-2 bg-primary text-white text-sm rounded-lg hover:bg-amber-700 transition-colors flex items-center gap-2">
              <Plus className="w-4 h-4" /> Create Competition
            </button>
          </div>
          {loading ? (
             <div className="flex justify-center p-8"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {competitions.length === 0 ? (
                <p className="text-sm text-muted-foreground">No competitions found.</p>
              ) : competitions.map(c => (
                <div key={c.id} className="bg-card rounded-xl border border-border p-5 hover:shadow-lg hover:border-primary/30 hover:-translate-y-0.5 transition-all duration-200">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="font-semibold text-foreground">{c.name}</h4>
                    <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium',
                      c.status === 'active' ? 'bg-blue-100 text-blue-700' : c.status === 'upcoming' ? 'bg-amber-100 text-amber-700' : 'bg-green-100 text-green-700'
                    )}>{c.status}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-4 text-center mb-4">
                    <div>
                      <p className="text-lg font-bold text-foreground">{new Date(c.date).toLocaleDateString()}</p>
                      <p className="text-[10px] text-muted-foreground uppercase">Date</p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button className="flex-1 py-2 text-xs text-primary border border-primary rounded-lg hover:bg-primary/10 transition-colors">Manage</button>
                    {c.status !== 'completed' && (
                      <button className="flex-1 py-2 text-xs text-white bg-primary rounded-lg hover:bg-primary transition-colors">Finalize & Select</button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </motion.div>
      )}

      {activeTab === 'budgets' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
          <h3 className="font-semibold text-foreground">Budget Routing</h3>
          {loading ? (
            <div className="flex justify-center p-8"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
          ) : (
            <div className="bg-card rounded-xl border border-border overflow-hidden">
              {budgets.length === 0 ? (
                <p className="p-4 text-sm text-muted-foreground text-center">No pending budget requests.</p>
              ) : budgets.map(b => (
                <div key={b.id} className="p-4 border-b border-border last:border-0 hover:bg-secondary transition-colors flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-bold text-foreground">{b.project_title || 'Untitled Project'}</h4>
                    <p className="text-xs text-muted-foreground">Requested by {b.applicant_name} • {b.amount} ETB</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className={cn('text-xs px-2 py-1 rounded-full font-medium',
                      b.status === 'pending_coordinator' ? 'bg-amber-100 text-amber-700' : 'bg-blue-100 text-blue-700'
                    )}>
                      {b.status.replace('_', ' ')}
                    </span>
                    {b.status === 'pending_coordinator' && (
                      <button 
                        onClick={() => handleRouteBudget(b.id)}
                        className="px-3 py-1.5 bg-primary text-white text-xs rounded-lg flex items-center gap-2 hover:opacity-90 transition"
                      >
                        <Send className="w-3 h-3" /> Route to {b.amount <= 100000 ? 'UIL' : 'VP'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </motion.div>
      )}

      {/* Other Tabs remain unchanged for brevity */}
      {activeTab === 'proposals' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
          <h3 className="font-semibold text-foreground">Proposal Review Queue</h3>
          <div className="bg-card rounded-xl border border-border overflow-hidden">
            {assessments.filter(a => a.status === 'completed').map(a => (
              <div key={a.id} className="p-4 border-b border-border last:border-0 hover:bg-secondary transition-colors">
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <p className="text-sm font-medium text-foreground">{a.startupName}</p>
                    <p className="text-xs text-muted-foreground">{a.idea}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {a.verdict === 'approve' ? (
                      <span className="flex items-center gap-1 text-xs text-primary font-medium"><CheckCircle2 className="w-3 h-3" /> Approved</span>
                    ) : (
                      <span className="flex items-center gap-1 text-xs text-primary font-medium"><Star className="w-3 h-3" /> Revise</span>
                    )}
                  </div>
                </div>
                {a.scores && (
                  <div className="flex gap-4 mt-2">
                    {Object.entries(a.scores).map(([k, v]) => (
                      <div key={k} className="text-center">
                        <p className="text-xs font-bold text-foreground">{v}/10</p>
                        <p className="text-[10px] text-muted-foreground capitalize">{k.replace(/([A-Z])/g, ' $1').trim()}</p>
                      </div>
                    ))}
                  </div>
                )}
                {a.feedback && (
                  <p className="text-xs text-muted-foreground mt-2 italic">"{a.feedback}"</p>
                )}
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {activeTab === 'advisors' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
          <h3 className="font-semibold text-foreground">Advisor Assignment</h3>
          <div className="grid md:grid-cols-2 gap-4">
            {advisors.map(a => (
              <div key={a.id} className="bg-card rounded-xl border border-border p-4 hover:shadow-lg hover:border-primary/30 hover:-translate-y-0.5 transition-all duration-200">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center text-primary font-bold">
                      {a.name.split(' ').map(n => n[0]).join('')}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-foreground">{a.name}</p>
                      <p className="text-xs text-muted-foreground">{a.department}</p>
                    </div>
                  </div>
                  <span className="text-xs px-2 py-1 bg-primary/10 text-primary rounded-full font-medium">{a.assignedStartups} startups</span>
                </div>
                <p className="text-xs text-muted-foreground">{a.email}</p>
                <div className="mt-3 pt-3 border-t border-border">
                  <p className="text-xs text-muted-foreground mb-2">Assign startup:</p>
                  <select className="w-full px-3 py-2 border border-border rounded-lg text-xs focus:ring-2 focus:ring-primary">
                    <option>Select startup...</option>
                    {startups.filter(s => !s.advisorId).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {activeTab === 'users' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <UserManagement />
        </motion.div>
      )}
    </div>
  );
}
