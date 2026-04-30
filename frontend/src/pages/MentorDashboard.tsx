import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ClipboardCheck, Users, Calendar, Clock, AlertCircle,
  CheckCircle2, Plus, ChevronRight, Star, MessageSquare
} from 'lucide-react';
import { StatusBadge } from '@/components/StatusBadge';
import { cn } from '@/lib/utils';
import { assessments, startups, meetings } from '@/lib/demo-data';

export function MentorDashboard() {
  const [activeTab, setActiveTab] = useState('overview');

  const metrics = [
    { label: 'Pending Assessments', value: '3', icon: ClipboardCheck, color: 'bg-red-100 text-red-700', alert: true },
    { label: 'Active Startups', value: '7', icon: Users, color: 'bg-primary/10 text-primary' },
    { label: 'Check-ins This Week', value: '4', icon: Calendar, color: 'bg-blue-100 text-blue-700' },
    { label: 'Events This Month', value: '2', icon: Clock, color: 'bg-amber-100 text-amber-700' }
  ];

  return (
    <div className="space-y-6">
      {/* Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {metrics.map((m, i) => (
          <motion.div
            key={m.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className="bg-card rounded-xl border border-border p-4 hover:shadow-lg hover:border-primary/30 hover:-translate-y-0.5 transition-all duration-200"
          >
            <div className="flex items-center justify-between mb-3">
              <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${m.color}`}>
                <m.icon className="w-5 h-5" />
              </div>
              {m.alert && <span className="w-2 h-2 bg-red-500 rounded-full" />}
            </div>
            <p className="text-2xl font-bold text-foreground">{m.value}</p>
            <p className="text-xs text-muted-foreground mt-1">{m.label}</p>
          </motion.div>
        ))}
      </div>

      {/* Pending Assessments */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="bg-card rounded-xl border border-border overflow-hidden"
      >
        <div className="p-5 border-b border-border flex items-center justify-between">
          <h3 className="font-semibold text-foreground flex items-center gap-2">
            <ClipboardCheck className="w-4 h-4 text-primary" /> Pending Assessments
          </h3>
          <span className="text-xs text-muted-foreground">{assessments.filter(a => a.status === 'pending').length} pending</span>
        </div>
        <div className="divide-y divide-border">
          {assessments.filter(a => a.status === 'pending').map(a => (
            <div key={a.id} className="p-4 flex items-center justify-between hover:bg-secondary transition-colors">
              <div className="flex items-center gap-4">
                <div className={cn('w-2 h-2 rounded-full',
                  a.urgency === 'overdue' ? 'bg-red-500' : a.urgency === 'due-today' ? 'bg-primary' : 'bg-blue-500'
                )} />
                <div>
                  <p className="text-sm font-medium text-foreground">{a.startupName}</p>
                  <p className="text-xs text-muted-foreground">{a.idea.slice(0, 40)}... • {a.submittedDate}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className={cn('text-xs px-2 py-0.5 rounded-full font-medium',
                  a.urgency === 'overdue' ? 'bg-red-100 text-red-700' : a.urgency === 'due-today' ? 'bg-amber-100 text-amber-700' : 'bg-blue-100 text-blue-700'
                )}>{a.urgency.replace('-', ' ')}</span>
                <button className="px-3 py-1.5 bg-primary text-white text-xs rounded-lg hover:bg-primary transition-colors">
                  Assess
                </button>
              </div>
            </div>
          ))}
        </div>
      </motion.div>

      {/* Active Startups */}
      <div className="grid lg:grid-cols-2 gap-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="bg-card rounded-xl border border-border p-5 hover:shadow-lg hover:border-primary/30 hover:-translate-y-0.5 transition-all duration-200"
        >
          <h3 className="font-semibold text-foreground flex items-center gap-2 mb-4">
            <Users className="w-4 h-4 text-primary" /> Active Startups
          </h3>
          <div className="space-y-3">
            {startups.filter(s => s.advisorId === '3').map(s => (
              <div key={s.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 bg-primary/10 rounded-full flex items-center justify-center text-primary font-bold text-xs">
                    {s.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">{s.name}</p>
                    <p className="text-xs text-muted-foreground">Stage {s.stage} • {s.department}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={cn('w-2 h-2 rounded-full', s.status === 'approved' ? 'bg-primary' : s.status === 'overdue' ? 'bg-red-500' : 'bg-primary')} />
                  <button className="text-xs text-primary hover:underline">Check-in</button>
                </div>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Calendar */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="bg-card rounded-xl border border-border p-5 hover:shadow-lg hover:border-primary/30 hover:-translate-y-0.5 transition-all duration-200"
        >
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-foreground flex items-center gap-2">
              <Calendar className="w-4 h-4 text-primary" /> Upcoming Meetings
            </h3>
            <button className="p-1.5 bg-amber-100 rounded-lg text-primary hover:bg-primary/20 transition-colors">
              <Plus className="w-4 h-4" />
            </button>
          </div>
          <div className="space-y-3">
            {meetings.slice(0, 3).map(m => (
              <div key={m.id} className="p-3 border border-border rounded-lg">
                <div className="flex items-center justify-between mb-1">
                  <p className="text-sm font-medium text-foreground">{m.title}</p>
                  <span className={cn('text-[10px] px-2 py-0.5 rounded-full font-medium',
                    m.status === 'scheduled' ? 'bg-blue-100 text-blue-700' : 'bg-primary/10 text-primary'
                  )}>{m.status}</span>
                </div>
                <p className="text-xs text-muted-foreground">{m.date} at {m.time} • {m.location}</p>
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </div>
  );
}
