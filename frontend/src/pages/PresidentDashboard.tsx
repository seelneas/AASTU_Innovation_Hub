import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  BarChart3, Crown, Users, DollarSign, TrendingUp,
  GraduationCap, ChevronLeft, ChevronRight, Eye, Lock
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { quarterlyData, testimonials, pipelineDistribution } from '@/lib/demo-data';
import { cn } from '@/lib/utils';

export function PresidentDashboard() {
  const [activeTab, setActiveTab] = useState('overview');
  const [storyIndex, setStoryIndex] = useState(0);

  const tabs = [
    { id: 'overview', label: 'Overview', icon: BarChart3 },
    { id: 'impact', label: 'Impact', icon: TrendingUp },
    { id: 'performance', label: 'Performance', icon: Crown },
    { id: 'stories', label: 'Stories', icon: Users }
  ];

  const impactMetrics = [
    { label: 'Startups Graduated', value: '47', icon: GraduationCap, color: 'bg-primary/10 text-primary' },
    { label: 'Profit to University', value: '280K', sub: 'ETB (10%)', icon: DollarSign, color: 'bg-amber-100 text-amber-700' },
    { label: 'Jobs Created', value: '156', icon: Users, color: 'bg-blue-100 text-blue-700' },
    { label: 'Innovator Entrepreneurs', value: '312', icon: TrendingUp, color: 'bg-purple-100 text-purple-700' }
  ];

  const stories = [
    { name: 'CraftHub', founder: 'Meron Teshome', revenue: '1.2M ETB/year', desc: 'Digital marketplace connecting Ethiopian artisans to global buyers. Started as a 4th year project.', image: '/success-2.jpg' },
    { name: 'AgriTech Solutions', founder: 'Abebe Tadesse', revenue: '850K ETB/year', desc: 'Smart irrigation systems deployed across 200+ farms in Oromia region.', image: '/success-1.jpg' },
    { name: 'PowerGrid AI', founder: 'Selam Alemu', revenue: '2.1M ETB/year', desc: 'AI-powered grid optimization reducing energy losses by 15% for utility companies.', image: '/success-3.jpg' }
  ];

  return (
    <div className="space-y-6">
      {/* View-only banner */}
      <div className="bg-amber-100 border border-primary/30 rounded-xl p-4 flex items-center gap-3">
        <Lock className="w-5 h-5 text-primary" />
        <p className="text-sm text-amber-700 font-medium">View-Only Access — Aggregate Statistics Only</p>
      </div>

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
          {/* Impact Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {impactMetrics.map((m, i) => (
              <motion.div
                key={m.label}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.1 }}
                className="bg-card rounded-xl border border-border p-5 hover:shadow-lg hover:border-primary/30 hover:-translate-y-0.5 transition-all duration-200 text-center"
              >
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-3 ${m.color}`}>
                  <m.icon className="w-6 h-6" />
                </div>
                <p className="text-3xl font-bold text-foreground">{m.value}</p>
                <p className="text-xs text-muted-foreground mt-1">{m.label}</p>
                {m.sub && <p className="text-xs text-primary font-medium mt-0.5">{m.sub}</p>}
              </motion.div>
            ))}
          </div>

          {/* Pipeline Overview */}
          <div className="bg-card rounded-xl border border-border p-5">
            <h3 className="font-semibold text-foreground mb-4">Startup Distribution by Stage</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={pipelineDistribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis dataKey="stage" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip
                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.15)' }}
                    formatter={(value: number) => [value, 'Startups']}
                  />
                  <Bar dataKey="count" fill="#2D5A27" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </motion.div>
      )}

      {activeTab === 'impact' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid md:grid-cols-2 gap-6">
          <div className="bg-card rounded-xl border border-border p-5">
            <h3 className="font-semibold text-foreground mb-4">Graduation Trend</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={quarterlyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis dataKey="quarter" tick={{ fontSize: 10 }} angle={-45} textAnchor="end" />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.15)' }} />
                  <Bar dataKey="graduated" fill="#C5A028" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="bg-card rounded-xl border border-border p-5">
            <h3 className="font-semibold text-foreground mb-4">Jobs Created by Quarter</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={quarterlyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis dataKey="quarter" tick={{ fontSize: 10 }} angle={-45} textAnchor="end" />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.15)' }} />
                  <Bar dataKey="startupsEntered" fill="#2D5A27" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </motion.div>
      )}

      {activeTab === 'performance' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
          <h3 className="font-semibold text-foreground">Quarterly Performance</h3>
          <div className="bg-card rounded-xl border border-border overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-border">
                  <tr>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Quarter</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Entered</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Graduated</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Profit Share</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase">Success Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {quarterlyData.map((q, i) => (
                    <tr key={i} className="hover:bg-secondary transition-colors">
                      <td className="px-4 py-3 text-sm font-medium text-foreground">{q.quarter}</td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">{q.startupsEntered}</td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">{q.graduated}</td>
                      <td className="px-4 py-3 text-sm font-medium text-primary">{q.profitShare.toLocaleString()} ETB</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="w-16 h-2 bg-primary/10 rounded-full overflow-hidden">
                            <div className="h-full bg-primary rounded-full" style={{ width: `${q.successRate}%` }} />
                          </div>
                          <span className="text-xs font-medium text-foreground">{q.successRate}%</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </motion.div>
      )}

      {activeTab === 'stories' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
          <h3 className="font-semibold text-foreground">Success Stories</h3>
          <div className="relative">
            <div className="flex gap-6 overflow-x-auto pb-4 snap-x snap-mandatory">
              {stories.map((story, i) => (
                <div
                  key={i}
                  className="min-w-[320px] md:min-w-[380px] bg-card rounded-xl border border-border overflow-hidden snap-center hover:shadow-lg hover:border-primary/30 hover:-translate-y-0.5 transition-all duration-200"
                >
                  <div className="h-48 overflow-hidden">
                    <img src={story.image} alt={story.name} className="w-full h-full object-cover" />
                  </div>
                  <div className="p-5">
                    <h4 className="font-bold text-foreground text-lg">{story.name}</h4>
                    <p className="text-sm text-primary font-medium">{story.founder}</p>
                    <p className="text-sm text-muted-foreground mt-2 leading-relaxed">{story.desc}</p>
                    <div className="mt-4 pt-4 border-t border-border flex items-center justify-between">
                      <span className="text-xs text-muted-foreground">Annual Revenue</span>
                      <span className="text-sm font-bold text-primary">{story.revenue}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
