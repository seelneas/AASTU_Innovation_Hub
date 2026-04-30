import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Users, Briefcase, Star, Calendar, MessageSquare,
  CheckCircle2, Send, ChevronRight, Clock
} from 'lucide-react';
import { StatusBadge } from '@/components/StatusBadge';
import { startups, meetings, assessments } from '@/lib/demo-data';
import { cn } from '@/lib/utils';

export function AdvisorDashboard() {
  const [activeTab, setActiveTab] = useState('startups');

  const tabs = [
    { id: 'startups', label: 'Startups', icon: Users },
    { id: 'proposals', label: 'Proposals', icon: Briefcase },
    { id: 'reviews', label: 'Reviews', icon: Star },
    { id: 'calendar', label: 'Calendar', icon: Calendar }
  ];

  const assignedStartups = startups.filter(s => s.advisorId === '3');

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

      {activeTab === 'startups' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid md:grid-cols-2 gap-4">
          {assignedStartups.map((s, i) => (
            <motion.div
              key={s.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              className="bg-card rounded-xl border border-border p-5 hover:shadow-lg hover:border-primary/30 hover:-translate-y-0.5 transition-all duration-200"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center text-primary font-bold text-sm">
                    {s.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <p className="font-semibold text-foreground">{s.name}</p>
                    <p className="text-xs text-muted-foreground">{s.department} • Stage {s.stage}</p>
                  </div>
                </div>
                <StatusBadge status={s.status} />
              </div>
              <div className="mb-3">
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-muted-foreground">Progress</span>
                  <span className="font-medium text-foreground">{Math.round((s.stage / 7) * 100)}%</span>
                </div>
                <div className="h-2 bg-primary/10 rounded-full overflow-hidden">
                  <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${(s.stage / 7) * 100}%` }} />
                </div>
              </div>
              <div className="flex gap-2">
                <button className="flex-1 py-2 text-xs text-primary border border-primary rounded-lg hover:bg-primary/10 transition-colors">
                  View Details
                </button>
                <button className="flex-1 py-2 text-xs text-white bg-primary rounded-lg hover:bg-primary transition-colors">
                  Schedule Meeting
                </button>
              </div>
            </motion.div>
          ))}
        </motion.div>
      )}

      {activeTab === 'proposals' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
          {assignedStartups.map(s => (
            <div key={s.id} className="bg-card rounded-xl border border-border p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="font-semibold text-foreground">{s.name}</p>
                  <p className="text-sm text-muted-foreground">{s.description}</p>
                </div>
                <div className="flex gap-2">
                  <button className="px-4 py-2 text-sm text-primary border border-primary rounded-lg hover:bg-primary/10 transition-colors">
                    Add Comment
                  </button>
                  <button className="px-4 py-2 text-sm text-white bg-primary rounded-lg hover:bg-primary transition-colors">
                    Approve
                  </button>
                </div>
              </div>
              <div className="bg-gray-50 rounded-lg p-4">
                <p className="text-sm text-muted-foreground leading-relaxed">
                  <strong>Product Roadmap:</strong> Q2 2025 - MVP development, Q3 2025 - Pilot with 50 farmers, Q4 2025 - Scale to 500 farmers.
                  <br /><br />
                  <strong>Market Analysis:</strong> Target market of 15M smallholder farmers in Ethiopia. TAM estimated at $2.1B.
                </p>
              </div>
              <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
                <MessageSquare className="w-3 h-3" /> 3 comments
                <span className="mx-2">•</span>
                <Clock className="w-3 h-3" /> Last updated 2 days ago
              </div>
            </div>
          ))}
        </motion.div>
      )}

      {activeTab === 'reviews' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
          <div className="bg-card rounded-xl border border-border p-6">
            <h3 className="font-semibold text-foreground mb-4">Progress Review Form</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">Select Startup</label>
                <select className="w-full px-4 py-2.5 border border-border rounded-lg text-sm focus:ring-2 focus:ring-primary">
                  {assignedStartups.map(s => <option key={s.id}>{s.name}</option>)}
                </select>
              </div>
              {['Technical Merit', 'Business Viability', 'Market Potential', 'Team Capability', 'Innovation'].map((criterion) => (
                <div key={criterion}>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-sm text-muted-foreground">{criterion}</label>
                    <span className="text-sm font-bold text-primary">8/10</span>
                  </div>
                  <input type="range" min="1" max="10" defaultValue="8" className="w-full h-2 bg-primary/10 rounded-lg appearance-none cursor-pointer accent-amber-600" />
                </div>
              ))}
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">Feedback</label>
                <textarea className="w-full px-4 py-2.5 border border-border rounded-lg text-sm focus:ring-2 focus:ring-primary" rows={4} placeholder="Enter your detailed feedback..." />
              </div>
              <button className="px-6 py-2.5 bg-primary text-white rounded-lg hover:bg-primary transition-colors flex items-center gap-2">
                <Send className="w-4 h-4" /> Submit Review
              </button>
            </div>
          </div>
        </motion.div>
      )}

      {activeTab === 'calendar' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
          <div className="bg-card rounded-xl border border-border p-5">
            <h3 className="font-semibold text-foreground mb-4">Meeting Schedule</h3>
            <div className="space-y-3">
              {meetings.map(m => (
                <div key={m.id} className="flex items-center gap-4 p-3 bg-gray-50 rounded-lg">
                  <div className="w-12 h-12 bg-primary/10 rounded-lg flex flex-col items-center justify-center text-primary">
                    <span className="text-xs font-bold">{m.date.split('-')[2]}</span>
                    <span className="text-[10px]">May</span>
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-foreground">{m.title}</p>
                    <p className="text-xs text-muted-foreground">{m.time} • {m.location}</p>
                  </div>
                  <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium',
                    m.status === 'scheduled' ? 'bg-blue-100 text-blue-700' : 'bg-primary/10 text-primary'
                  )}>{m.status}</span>
                </div>
              ))}
            </div>
            <button className="w-full mt-4 py-2.5 text-sm text-primary border border-primary rounded-lg hover:bg-primary/10 transition-colors flex items-center justify-center gap-2">
              <Calendar className="w-4 h-4" /> Propose Meeting
            </button>
          </div>
        </motion.div>
      )}
    </div>
  );
}
