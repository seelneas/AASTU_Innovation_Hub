import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  ClipboardCheck, Users, Calendar, Clock, CheckCircle2, Plus, Loader2
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { applicationService } from '@/services/applicationService';
import type { ApplicationSummary } from '@/services/applicationService';
import { projectService } from '@/services/projectService';
import type { Project } from '@/services/projectService';
import { ApplicationReviewModal } from '@/components/ApplicationReviewModal';
import { meetings } from '@/lib/demo-data'; // Keep demo data for meetings for now

export function MentorDashboard() {
  const [pendingApps, setPendingApps] = useState<ApplicationSummary[]>([]);
  const [activeProjects, setActiveProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [reviewAppId, setReviewAppId] = useState<string | null>(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [appsRes, projectsData] = await Promise.all([
        applicationService.getAllApplications('submitted'), // Mentors review 'submitted' apps
        projectService.getMyProjects() // Mentors see projects assigned to them
      ]);
      setPendingApps(appsRes.data);
      setActiveProjects(projectsData);
    } catch (err) {
      console.error('Failed to load mentor data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const metrics = [
    { label: 'Pending Assessments', value: pendingApps.length.toString(), icon: ClipboardCheck, color: 'bg-red-100 text-red-700', alert: pendingApps.length > 0 },
    { label: 'Active Startups', value: activeProjects.length.toString(), icon: Users, color: 'bg-primary/10 text-primary' },
    { label: 'Check-ins This Week', value: '4', icon: Calendar, color: 'bg-blue-100 text-blue-700' },
    { label: 'Events This Month', value: '2', icon: Clock, color: 'bg-amber-100 text-amber-700' }
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6 relative">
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
          <span className="text-xs text-muted-foreground">{pendingApps.length} pending</span>
        </div>
        <div className="divide-y divide-border">
          {pendingApps.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              <CheckCircle2 className="w-12 h-12 text-green-400 mx-auto mb-3" />
              <p>All caught up! No pending applications.</p>
            </div>
          ) : (
            pendingApps.map(a => (
              <div key={a.id} className="p-4 flex items-center justify-between hover:bg-secondary transition-colors">
                <div className="flex items-center gap-4">
                  <div className="w-2 h-2 rounded-full bg-blue-500" />
                  <div>
                    <p className="text-sm font-medium text-foreground">{a.project_title}</p>
                    <p className="text-xs text-muted-foreground">{a.full_name} • {new Date(a.submission_date).toLocaleDateString()}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <button 
                    onClick={() => setReviewAppId(a.id)}
                    className="px-4 py-1.5 bg-primary text-white text-xs font-medium rounded-lg hover:bg-primary/90 transition-colors"
                  >
                    Assess Idea
                  </button>
                </div>
              </div>
            ))
          )}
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
            <Users className="w-4 h-4 text-primary" /> My Mentored Projects
          </h3>
          <div className="space-y-3">
            {activeProjects.length === 0 ? (
              <p className="text-sm text-muted-foreground">You are not mentoring any projects yet.</p>
            ) : (
              activeProjects.map(s => (
                <div key={s.id} className="flex items-center justify-between p-3 bg-secondary/50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 bg-primary/10 rounded-full flex items-center justify-center text-primary font-bold text-xs">
                      {s.project_title.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-foreground">{s.project_title}</p>
                      <p className="text-xs text-muted-foreground">Stage {s.current_stage} • {s.applicant_name}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={cn('w-2 h-2 rounded-full', s.status === 'active' ? 'bg-green-500' : 'bg-amber-500')} />
                    <button className="text-xs text-primary hover:underline font-medium">View Logs</button>
                  </div>
                </div>
              ))
            )}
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
            <button className="p-1.5 bg-primary/10 rounded-lg text-primary hover:bg-primary/20 transition-colors">
              <Plus className="w-4 h-4" />
            </button>
          </div>
          <div className="space-y-3">
            {meetings.slice(0, 3).map(m => (
              <div key={m.id} className="p-3 border border-border rounded-lg bg-secondary/20">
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

      {reviewAppId && (
        <ApplicationReviewModal 
          applicationId={reviewAppId} 
          onClose={() => setReviewAppId(null)}
          onSuccess={() => {
            setReviewAppId(null);
            fetchData();
          }}
        />
      )}
    </div>
  );
}
