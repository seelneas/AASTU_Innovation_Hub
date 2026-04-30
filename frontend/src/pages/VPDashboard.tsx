import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  BarChart3, TrendingUp, DollarSign, Users, CheckCircle2,
  XCircle, ArrowUpRight, ArrowDownRight, Briefcase
} from 'lucide-react';
import { StatusBadge } from '@/components/StatusBadge';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Funnel, FunnelChart, Cell, LabelList } from 'recharts';
import { budgetRequests, pipelineDistribution, profitShareByQuarter, startups } from '@/lib/demo-data';
import { cn } from '@/lib/utils';

export function VPDashboard() {
  const [activeTab, setActiveTab] = useState('overview');

  const tabs = [
    { id: 'overview', label: 'Overview', icon: BarChart3 },
    { id: 'budgets', label: 'Large Budgets', icon: Briefcase },
    { id: 'profit', label: 'Profit Share', icon: DollarSign }
  ];

  const funnelData = pipelineDistribution.map(d => ({
    name: d.stage,
    value: d.count,
    fill: d.stage === 'Compete' ? '#C5A028' : '#2D5A27'
  }));

  const metrics = [
    { label: 'Active Startups', value: '24', trend: '+12%', up: true, icon: Users },
    { label: 'Graduated', value: '47', trend: '+8', up: true, icon: TrendingUp },
    { label: 'Profit Share', value: '2.8M', trend: '+15%', up: true, icon: DollarSign },
    { label: 'Pipeline Value', value: '12M', trend: '+5%', up: true, icon: BarChart3 }
  ];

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

      {activeTab === 'overview' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
          {/* Executive Metrics */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {metrics.map((m, i) => (
              <motion.div
                key={m.label}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.1 }}
                className="bg-card rounded-xl border border-border p-5 hover:shadow-lg hover:border-primary/30 hover:-translate-y-0.5 transition-all duration-200"
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
                    <m.icon className="w-5 h-5 text-primary" />
                  </div>
                  <div className={cn('flex items-center gap-0.5 text-xs font-medium', m.up ? 'text-primary' : 'text-red-500')}>
                    {m.up ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                    {m.trend}
                  </div>
                </div>
                <p className="text-3xl font-bold text-foreground">{m.value}</p>
                <p className="text-xs text-muted-foreground mt-1">{m.label}</p>
              </motion.div>
            ))}
          </div>

          {/* Pipeline Funnel */}
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="bg-card rounded-xl border border-border p-5">
              <h3 className="font-semibold text-foreground mb-4">Pipeline Funnel</h3>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <FunnelChart>
                    <Tooltip
                      contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.15)' }}
                      formatter={(value: number, name: string) => [value, 'Startups']}
                    />
                    <Funnel
                      dataKey="value"
                      data={funnelData}
                      isAnimationActive
                    >
                      {funnelData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.fill} />
                      ))}
                      <LabelList position="inside" fill="#fff" stroke="none" dataKey="name" />
                    </Funnel>
                  </FunnelChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-card rounded-xl border border-border p-5">
              <h3 className="font-semibold text-foreground mb-4">Quarterly Profit Share</h3>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={profitShareByQuarter}>
                    <defs>
                      <linearGradient id="colorProfit" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#2D5A27" stopOpacity={0.1} />
                        <stop offset="95%" stopColor="#2D5A27" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                    <XAxis dataKey="quarter" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `${v / 1000}k`} />
                    <Tooltip
                      contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.15)' }}
                      formatter={(value: number) => [`${value.toLocaleString()} ETB`, 'Profit Share']}
                    />
                    <Area type="monotone" dataKey="amount" stroke="#2D5A27" strokeWidth={2} fill="url(#colorProfit)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </motion.div>
      )}

      {activeTab === 'budgets' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
          <h3 className="font-semibold text-foreground">Large Budget Approvals (&gt;100k ETB)</h3>
          <div className="bg-card rounded-xl border border-border overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-border">
                  <tr>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Startup</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Amount (ETB)</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Category</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">UIL Rec.</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Status</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {budgetRequests.filter(b => b.amount > 100000).map(b => (
                    <tr key={b.id} className="hover:bg-secondary transition-colors">
                      <td className="px-4 py-3 text-sm font-medium text-foreground">{b.startupName}</td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">{b.amount.toLocaleString()}</td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">{b.category}</td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">{b.uilRecommendation || 'Pending'}</td>
                      <td className="px-4 py-3"><StatusBadge status={b.status} /></td>
                      <td className="px-4 py-3">
                        {b.status === 'pending' && (
                          <div className="flex gap-2">
                            <button className="px-3 py-1.5 text-xs text-white bg-primary rounded-lg hover:bg-primary transition-colors">Approve</button>
                            <button className="px-3 py-1.5 text-xs text-red-600 border border-red-200 rounded-lg hover:bg-red-50 transition-colors">Reject</button>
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

      {activeTab === 'profit' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
          <h3 className="font-semibold text-foreground">Profit Share by Startup</h3>
          <div className="bg-card rounded-xl border border-border overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-border">
                  <tr>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Startup</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Quarter</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Revenue</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Profit</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Uni. Share (10%)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {[
                    { name: 'MediConnect', quarter: 'Q1 2025', revenue: 250000, profit: 125000, share: 12500 },
                    { name: 'PowerGrid AI', quarter: 'Q1 2025', revenue: 180000, profit: 90000, share: 9000 },
                    { name: 'CraftHub', quarter: 'Q1 2025', revenue: 300000, profit: 150000, share: 15000 },
                    { name: 'MediConnect', quarter: 'Q4 2024', revenue: 220000, profit: 110000, share: 11000 },
                  ].map((r, i) => (
                    <tr key={i} className="hover:bg-secondary transition-colors">
                      <td className="px-4 py-3 text-sm font-medium text-foreground">{r.name}</td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">{r.quarter}</td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">{r.revenue.toLocaleString()}</td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">{r.profit.toLocaleString()}</td>
                      <td className="px-4 py-3 text-sm font-medium text-primary">{r.share.toLocaleString()} ETB</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
