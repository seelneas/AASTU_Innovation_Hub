import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Upload, ClipboardCheck, FlaskConical, Trophy, Building2,
  TrendingUp, DollarSign, GraduationCap, Bell, Calendar,
  FileText, ChevronRight, Clock, User, AlertCircle,
  CheckCircle2, XCircle, Timer
} from 'lucide-react';
import { StatusBadge } from '@/components/StatusBadge';
import { cn } from '@/lib/utils';
import { startups, deadlines, documents, notifications, stageNames, stageActions } from '@/lib/demo-data';
import type { StartupStage } from '@/types';

const stageIcons = [Upload, ClipboardCheck, FlaskConical, Trophy, Building2, TrendingUp, DollarSign, GraduationCap];

export function InnovatorDashboard() {
  const [activeTab, setActiveTab] = useState('overview');
  const startup = startups[0]; // AgriTech Solutions
  const currentStage = startup.stage as StartupStage;

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-primary to-primary/80 rounded-xl p-6 text-primary-foreground">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold mb-1">Welcome back, Abebe</h1>
            <div className="flex items-center gap-3 mt-2">
              <span className="px-3 py-1 bg-primary text-white rounded-full text-xs font-semibold">
                Stage {currentStage}: {stageNames[currentStage]}
              </span>
              <span className="text-white/70 text-sm">{startup.name}</span>
            </div>
          </div>
          <button className="px-5 py-2.5 bg-primary text-white rounded-lg font-medium hover:bg-amber-700 transition-colors text-sm">
            {stageActions[currentStage]}
          </button>
        </div>
        {/* Progress */}
        <div className="mt-6">
          <div className="flex items-center justify-between text-xs text-white/60 mb-2">
            <span>Pipeline Progress</span>
            <span>Stage {currentStage} of 7</span>
          </div>
          <div className="flex gap-1">
            {stageNames.map((_, i) => (
              <div key={i} className={cn(
                'h-2 flex-1 rounded-full transition-all',
                i < currentStage ? 'bg-primary/10' : i === currentStage ? 'bg-primary animate-pulse' : 'bg-card/20'
              )} />
            ))}
          </div>
        </div>
      </div>

      {/* Dashboard Grid */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Upcoming Deadlines */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-card rounded-xl border border-border p-5 hover:shadow-lg hover:border-primary/30 hover:-translate-y-0.5 transition-all duration-200"
        >
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-foreground flex items-center gap-2">
              <Calendar className="w-4 h-4 text-primary" /> Upcoming Deadlines
            </h3>
          </div>
          <div className="space-y-3">
            {deadlines.map(d => (
              <div key={d.id} className="flex items-start gap-3 p-3 bg-gray-50 rounded-lg">
                <div className={cn(
                  'w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0',
                  d.priority === 'high' ? 'bg-red-100' : d.priority === 'medium' ? 'bg-amber-100' : 'bg-blue-100'
                )}>
                  <Clock className={cn('w-4 h-4', d.priority === 'high' ? 'text-red-600' : d.priority === 'medium' ? 'text-primary' : 'text-blue-600')} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">{d.title}</p>
                  <p className="text-xs text-muted-foreground">{d.date}</p>
                </div>
                <span className={cn('text-[10px] px-2 py-0.5 rounded-full font-medium uppercase', 
                  d.priority === 'high' ? 'bg-red-100 text-red-700' : d.priority === 'medium' ? 'bg-amber-100 text-amber-700' : 'bg-blue-100 text-blue-700'
                )}>{d.priority}</span>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Advisor Contact */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-card rounded-xl border border-border p-5 hover:shadow-lg hover:border-primary/30 hover:-translate-y-0.5 transition-all duration-200"
        >
          <h3 className="font-semibold text-foreground flex items-center gap-2 mb-4">
            <User className="w-4 h-4 text-primary" /> Your Advisor
          </h3>
          <div className="flex items-center gap-3 p-4 bg-primary/10/50 rounded-lg">
            <div className="w-12 h-12 bg-primary rounded-full flex items-center justify-center text-white font-bold">
              PL
            </div>
            <div>
              <p className="font-semibold text-foreground">Prof. Hiowt Lemma</p>
              <p className="text-xs text-muted-foreground">Business School</p>
              <p className="text-xs text-primary mt-1">hiowt.lemma@aastu.edu.et</p>
            </div>
          </div>
          <button className="w-full mt-3 py-2 text-sm text-primary border border-primary rounded-lg hover:bg-primary/10 transition-colors">
            Schedule Meeting
          </button>
        </motion.div>

        {/* Documents */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="bg-card rounded-xl border border-border p-5 hover:shadow-lg hover:border-primary/30 hover:-translate-y-0.5 transition-all duration-200"
        >
          <h3 className="font-semibold text-foreground flex items-center gap-2 mb-4">
            <FileText className="w-4 h-4 text-primary" /> Documents
          </h3>
          <div className="space-y-2">
            {documents.slice(0, 4).map(d => (
              <div key={d.id} className="flex items-center justify-between p-2 hover:bg-secondary rounded-lg transition-colors">
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                  <span className="text-sm text-foreground truncate">{d.name}</span>
                </div>
                <StatusBadge status={d.status} />
              </div>
            ))}
          </div>
        </motion.div>

        {/* Stage Progress */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="bg-card rounded-xl border border-border p-5 hover:shadow-lg hover:border-primary/30 hover:-translate-y-0.5 transition-all duration-200 lg:col-span-2"
        >
          <h3 className="font-semibold text-foreground flex items-center gap-2 mb-4">
            <TrendingUp className="w-4 h-4 text-primary" /> Stage Progress
          </h3>
          <div className="space-y-3">
            {[
              { label: 'Idea Submission', done: true, desc: 'Problem statement, solution, feasibility study' },
              { label: 'Mentor Assessment', done: true, desc: 'Reviewed by Dr. Selam Kebede - Score: 42/50' },
              { label: 'Prototype Development', done: true, desc: 'Hardware prototype v1 completed, testing ongoing' },
              { label: 'Competition Registration', done: false, desc: 'Register for Spring Demo Day 2025' },
              { label: 'Pitch Deck Submission', done: false, desc: 'Upload pitch deck (max 20MB PDF)' },
            ].map((item, i) => (
              <div key={i} className="flex items-start gap-3">
                <div className={cn('w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5', 
                  item.done ? 'bg-primary text-white' : 'bg-gray-200 text-gray-400'
                )}>
                  {item.done ? <CheckCircle2 className="w-4 h-4" /> : <span className="text-xs">{i + 1}</span>}
                </div>
                <div>
                  <p className={cn('text-sm font-medium', item.done ? 'text-foreground' : 'text-muted-foreground')}>{item.label}</p>
                  <p className="text-xs text-muted-foreground">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Notifications */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="bg-card rounded-xl border border-border p-5 hover:shadow-lg hover:border-primary/30 hover:-translate-y-0.5 transition-all duration-200"
        >
          <h3 className="font-semibold text-foreground flex items-center gap-2 mb-4">
            <Bell className="w-4 h-4 text-primary" /> Notifications
          </h3>
          <div className="space-y-2">
            {notifications.slice(0, 4).map(n => (
              <div key={n.id} className={cn('p-3 rounded-lg text-sm', !n.read ? 'bg-primary/10/50' : 'bg-gray-50')}>
                <p className="font-medium text-foreground text-xs">{n.title}</p>
                <p className="text-muted-foreground text-[11px] mt-0.5">{n.message.slice(0, 60)}...</p>
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </div>
  );
}
