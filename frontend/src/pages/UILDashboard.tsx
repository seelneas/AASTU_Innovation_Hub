import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  BarChart3, Briefcase, Users, Search, CheckCircle2,
  XCircle, Filter, ArrowRight, Building2, Mail, Phone
} from 'lucide-react';
import { StatusBadge } from '@/components/StatusBadge';
import { budgetRequests, industryPartners, startups } from '@/lib/demo-data';
import { cn } from '@/lib/utils';

export function UILDashboard() {
  const [activeTab, setActiveTab] = useState('budgets');

  const tabs = [
    { id: 'budgets', label: 'Budget Approvals', icon: BarChart3 },
    { id: 'partners', label: 'Market Linkage', icon: Users },
    { id: 'metrics', label: 'UIL Metrics', icon: Briefcase }
  ];

  const totalApproved = budgetRequests.filter(b => b.status === 'approved' && b.amount <= 100000).reduce((sum, b) => sum + b.amount, 0);
  const totalPending = budgetRequests.filter(b => b.status === 'pending' && b.amount <= 100000).length;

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

      {/* Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Budgets Approved', value: budgetRequests.filter(b => b.status === 'approved').length.toString(), sub: `${totalApproved.toLocaleString()} ETB` },
          { label: 'Pending Review', value: totalPending.toString(), sub: '≤ 100k ETB' },
          { label: 'Introductions Made', value: '12', sub: 'This quarter' },
          { label: 'Active Partners', value: industryPartners.filter(p => p.status === 'active').length.toString(), sub: 'Industry partners' }
        ].map((m, i) => (
          <motion.div
            key={m.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className="bg-card rounded-xl border border-border p-4 hover:shadow-lg hover:border-primary/30 hover:-translate-y-0.5 transition-all duration-200"
          >
            <p className="text-2xl font-bold text-foreground">{m.value}</p>
            <p className="text-xs text-muted-foreground mt-1">{m.label}</p>
            <p className="text-xs text-primary font-medium mt-1">{m.sub}</p>
          </motion.div>
        ))}
      </div>

      {activeTab === 'budgets' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-foreground">Budget Requests (≤100k ETB)</h3>
            <div className="flex gap-2">
              <button className="px-3 py-1.5 text-xs border border-border rounded-lg hover:bg-secondary transition-colors">All</button>
              <button className="px-3 py-1.5 text-xs bg-primary/10 text-primary rounded-lg font-medium">Pending</button>
              <button className="px-3 py-1.5 text-xs border border-border rounded-lg hover:bg-secondary transition-colors">Approved</button>
            </div>
          </div>
          <div className="bg-card rounded-xl border border-border overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-border">
                  <tr>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Startup</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Amount (ETB)</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Category</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Date</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Status</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {budgetRequests.filter(b => b.amount <= 100000).map(b => (
                    <tr key={b.id} className="hover:bg-secondary transition-colors">
                      <td className="px-4 py-3 text-sm font-medium text-foreground">{b.startupName}</td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">{b.amount.toLocaleString()}</td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">{b.category}</td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">{b.requestedDate}</td>
                      <td className="px-4 py-3"><StatusBadge status={b.status} /></td>
                      <td className="px-4 py-3">
                        {b.status === 'pending' && (
                          <div className="flex gap-2">
                            <button className="p-1.5 bg-primary/10 rounded-lg text-primary hover:bg-primary hover:text-white transition-colors">
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                            <button className="p-1.5 bg-red-100 rounded-lg text-red-600 hover:bg-red-600 hover:text-white transition-colors">
                              <XCircle className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </motion.div>
      )}

      {activeTab === 'partners' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-foreground">Industry Partners</h3>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input placeholder="Search partners..." className="pl-9 pr-4 py-2 border border-border rounded-lg text-sm focus:ring-2 focus:ring-primary" />
            </div>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {industryPartners.map(p => (
              <div key={p.id} className="bg-card rounded-xl border border-border p-5 hover:shadow-lg hover:border-primary/30 hover:-translate-y-0.5 transition-all duration-200">
                <div className="flex items-center justify-between mb-3">
                  <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center">
                    <Building2 className="w-6 h-6 text-primary" />
                  </div>
                  <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium',
                    p.status === 'active' ? 'bg-primary/10 text-primary' : 'bg-gray-100 text-gray-500'
                  )}>{p.status}</span>
                </div>
                <h4 className="font-semibold text-foreground mb-1">{p.name}</h4>
                <p className="text-xs text-muted-foreground mb-3">{p.sector}</p>
                <div className="space-y-1 text-xs text-muted-foreground mb-4">
                  <div className="flex items-center gap-2"><Mail className="w-3 h-3" /> {p.email}</div>
                  <div className="flex items-center gap-2"><Phone className="w-3 h-3" /> {p.contact}</div>
                </div>
                <button className="w-full py-2 text-xs text-primary border border-primary rounded-lg hover:bg-primary/10 transition-colors">
                  Make Introduction
                </button>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {activeTab === 'metrics' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid md:grid-cols-2 gap-6">
          <div className="bg-card rounded-xl border border-border p-5">
            <h3 className="font-semibold text-foreground mb-4">Budget Approval Trend</h3>
            <div className="space-y-3">
              {['Jan', 'Feb', 'Mar', 'Apr'].map((month, i) => (
                <div key={month} className="flex items-center gap-3">
                  <span className="text-xs text-muted-foreground w-8">{month}</span>
                  <div className="flex-1 h-6 bg-primary/10 rounded-full overflow-hidden">
                    <div className="h-full bg-primary rounded-full" style={{ width: `${[65, 80, 45, 70][i]}%` }} />
                  </div>
                  <span className="text-xs font-medium text-foreground">{[65, 80, 45, 70][i]}k</span>
                </div>
              ))}
            </div>
          </div>
          <div className="bg-card rounded-xl border border-border p-5">
            <h3 className="font-semibold text-foreground mb-4">Partner Sectors</h3>
            <div className="space-y-3">
              {['Technology', 'Agriculture', 'Healthcare', 'Energy', 'Construction'].map((sector, i) => (
                <div key={sector} className="flex items-center gap-3">
                  <span className="text-xs text-muted-foreground w-20">{sector}</span>
                  <div className="flex-1 h-6 bg-amber-100 rounded-full overflow-hidden">
                    <div className="h-full bg-primary rounded-full" style={{ width: `${[40, 60, 30, 50, 20][i]}%` }} />
                  </div>
                  <span className="text-xs font-medium text-foreground">{[4, 6, 3, 5, 2][i]}</span>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
