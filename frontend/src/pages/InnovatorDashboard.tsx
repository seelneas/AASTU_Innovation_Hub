import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Upload, ClipboardCheck, FlaskConical, Trophy, Building2,
  TrendingUp, GraduationCap, Bell, Calendar,
  FileText, ChevronRight, Clock, User, AlertCircle,
  CheckCircle2, XCircle, Loader2, FolderOpen,
  FileEdit, Send, Eye, Trash2, Download, Search, Filter, Plus
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { applicationService } from '@/services/applicationService';
import type { DashboardStats, ApplicationSummary, ApplicationDetail } from '@/services/applicationService';
import { documentService } from '@/services/documentService';
import type { DocumentItem } from '@/services/documentService';
import { projectService } from '@/services/projectService';
import type { Project } from '@/services/projectService';
import { cn } from '@/lib/utils';

console.log('[InnovatorDashboard] File loaded and executing');

// Helper components defined within the same file to ensure they are available
const statusConfig: Record<string, { label: string; color: string; icon: React.ElementType }> = {
  draft: { label: 'Draft', color: 'bg-gray-100 text-gray-600', icon: FileEdit },
  submitted: { label: 'Submitted', color: 'bg-blue-100 text-blue-700', icon: Send },
  under_review: { label: 'Under Review', color: 'bg-amber-100 text-amber-700', icon: Eye },
  approved: { label: 'Approved', color: 'bg-green-100 text-green-700', icon: CheckCircle2 },
  rejected: { label: 'Rejected', color: 'bg-red-100 text-red-700', icon: XCircle },
  revision_requested: { label: 'Revision Needed', color: 'bg-orange-100 text-orange-700', icon: AlertCircle },
};



function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function timeAgo(dateStr: string): string {
  if (!dateStr) return 'Unknown';
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return 'Invalid date';
  const diff = Date.now() - date.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function InnovatorDashboard() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'overview';
  
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [allApplications, setAllApplications] = useState<ApplicationSummary[]>([]);
  const [myProjects, setMyProjects] = useState<Project[]>([]);
  const [allDocuments, setAllDocuments] = useState<DocumentItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    const fetchData = async () => {
      try {
        setLoading(true);
        const [statsData, appsData, docsData, projectsData] = await Promise.all([
          applicationService.getDashboardStats(),
          applicationService.getMyApplications(),
          documentService.getMyDocuments(),
          projectService.getMyProjects()
        ]);
        
        if (mounted) {
          setStats(statsData);
          setAllApplications(appsData || []);
          setMyProjects(projectsData || []);
          setAllDocuments(docsData || []);
          setError(null);
        }
      } catch (err: unknown) {
        console.error('[Dashboard] Fetch error:', err);
        if (mounted) {
          setError('Could not load dashboard data. Please check your connection.');
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };
    fetchData();
    return () => { mounted = false; };
  }, [activeTab]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px]">
        <Loader2 className="w-10 h-10 animate-spin text-primary mb-4" />
        <p className="text-muted-foreground animate-pulse">Loading dashboard data...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-xl p-8 text-center max-w-lg mx-auto mt-10">
        <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
        <h3 className="text-lg font-bold text-red-800 mb-2">Error Loading Dashboard</h3>
        <p className="text-red-600 mb-6">{error}</p>
        <button onClick={() => window.location.reload()} className="px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition">
          Try Again
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Tab Content */}
      {activeTab === 'startup' && <StartupView projects={myProjects} user={user} />}
      {activeTab === 'documents' && <DocumentsView documents={allDocuments} applications={allApplications} />}
      {activeTab === 'overview' && <OverviewView stats={stats} user={user} />}
      
      {/* Fallback if tab is somehow wrong */}
      {!['overview', 'startup', 'documents'].includes(activeTab) && (
        <OverviewView stats={stats} user={user} />
      )}
    </div>
  );
}

function OverviewView({ stats, user }: { stats: DashboardStats | null; user: any }) {
  if (!stats) return <div className="p-10 text-center text-muted-foreground">No stats available.</div>;

  const appStats = stats.applications?.stats || { total_applications: '0', approved: '0', submitted: '0', under_review: '0', drafts: '0' };
  const recentApps = stats.applications?.recent || [];
  const recentNotifs = stats.notifications?.recent || [];
  const unreadCount = stats.notifications?.unread_count || 0;
  const docStats = stats.documents?.stats || { total: '0' };

  const totalApps = parseInt(String(appStats.total_applications || 0));
  const hasDraft = parseInt(String(appStats.drafts || 0)) > 0;

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="bg-primary rounded-2xl p-8 text-primary-foreground shadow-lg shadow-primary/20 relative overflow-hidden group">
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -mr-32 -mt-32 transition-transform duration-700 group-hover:scale-110" />
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <h1 className="text-3xl font-bold mb-2">Hello, {user?.name?.split(' ')[0] || 'Innovator'}! 👋</h1>
            <p className="text-primary-foreground/80 max-w-md">
              {totalApps === 0 
                ? "Ready to change the world? Start by submitting your innovation project application today." 
                : `You're making great progress! You have ${totalApps} application${totalApps === 1 ? '' : 's'} in our system.`}
            </p>
          </div>
          <div className="flex gap-4">
            {hasDraft && (
              <Link to="/dashboard/innovator/apply" className="px-6 py-3 bg-white/20 backdrop-blur-md border border-white/30 rounded-xl font-bold hover:bg-white/30 transition flex items-center gap-2">
                <FileEdit size={18} /> Continue Draft
              </Link>
            )}
            <Link to="/dashboard/innovator/apply" className="px-6 py-3 bg-white text-primary rounded-xl font-bold hover:shadow-xl transition flex items-center gap-2">
              <Plus size={18} /> New Project
            </Link>
          </div>
        </div>
      </div>

      {/* Stats Overview */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Applications', val: appStats.total_applications || '0', icon: ClipboardCheck, color: 'text-blue-500', bg: 'bg-blue-500/10' },
          { label: 'Approved', val: appStats.approved || '0', icon: CheckCircle2, color: 'text-green-500', bg: 'bg-green-500/10' },
          { label: 'In Review', val: String(parseInt(String(appStats.under_review || 0)) + parseInt(String(appStats.submitted || 0))), icon: Clock, color: 'text-amber-500', bg: 'bg-amber-500/10' },
          { label: 'Documents', val: docStats.total || '0', icon: FileText, color: 'text-purple-500', bg: 'bg-purple-500/10' },
        ].map((item, i) => (
          <div key={i} className="bg-card border border-border rounded-2xl p-6 hover:shadow-md transition">
            <div className="flex items-center justify-between mb-4">
              <div className={cn("p-3 rounded-xl", item.bg)}>
                <item.icon className={cn("w-6 h-6", item.color)} />
              </div>
              <span className="text-3xl font-bold text-foreground">{item.val}</span>
            </div>
            <p className="text-sm font-medium text-muted-foreground">{item.label}</p>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Main Feed: Applications */}
        <div className="lg:col-span-2 bg-card border border-border rounded-2xl p-6">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-bold flex items-center gap-2">
              <FlaskConical className="text-primary" size={20} /> My Projects
            </h3>
            <Link to="/dashboard/innovator/apply" className="text-sm text-primary font-bold hover:underline">View All</Link>
          </div>

          {recentApps.length === 0 ? (
            <div className="text-center py-16 bg-secondary/20 rounded-xl border border-dashed border-border">
              <FolderOpen className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
              <p className="text-muted-foreground">No active applications found.</p>
              <Link to="/dashboard/innovator/apply" className="text-primary font-bold mt-2 inline-block">Submit one now</Link>
            </div>
          ) : (
            <div className="space-y-4">
              {recentApps.map(app => {
                const config = statusConfig[app.status] || statusConfig.submitted;
                const Icon = config.icon;
                const destination = app.status === 'draft' ? '/dashboard/innovator/apply' : '/dashboard/innovator?tab=startup';
                
                return (
                  <Link 
                    key={app.id} 
                    to={destination}
                    className="group flex items-center gap-4 p-4 rounded-xl border border-border hover:border-primary/30 hover:bg-primary/5 transition-all cursor-pointer"
                  >
                    <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center transition-transform group-hover:scale-110", config.color)}>
                      <Icon size={24} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="font-bold text-foreground truncate group-hover:text-primary transition-colors">{app.project_title || 'Untitled Innovation'}</h4>
                      <div className="flex items-center gap-3 mt-1">
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <Calendar size={12} /> {new Date(app.submission_date || app.created_at).toLocaleDateString()}
                        </span>
                        <span className={cn("text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-tight", config.color)}>
                          {config.label}
                        </span>
                      </div>
                    </div>
                    <ChevronRight className="text-muted-foreground group-hover:text-primary transition-transform group-hover:translate-x-1" size={20} />
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {/* Sidebar: Notifications */}
        <div className="space-y-6">
          <div className="bg-card border border-border rounded-2xl p-6">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold flex items-center gap-2">
                <Bell className="text-primary" size={20} /> Updates
              </h3>
              {unreadCount > 0 && <span className="bg-primary text-white text-[10px] font-bold px-2 py-0.5 rounded-full">{unreadCount} New</span>}
            </div>
            
            {recentNotifs.length === 0 ? (
              <p className="text-center py-6 text-sm text-muted-foreground italic">Stay tuned for updates!</p>
            ) : (
              <div className="space-y-4">
                {recentNotifs.map(n => (
                  <div key={n.id} className={cn("p-3 rounded-xl transition", !n.is_read ? 'bg-primary/5 border-l-4 border-primary' : 'bg-secondary/30')}>
                    <p className="text-xs font-bold text-foreground mb-1">{n.title}</p>
                    <p className="text-[11px] text-muted-foreground line-clamp-2 leading-relaxed">{n.message}</p>
                    <p className="text-[9px] text-muted-foreground/60 mt-2 font-medium">{timeAgo(n.created_at)}</p>
                  </div>
                ))}
                <Link to="/notifications" className="block text-center text-xs font-bold text-primary hover:underline pt-2">View All Notifications</Link>
              </div>
            )}
          </div>

          <div className="bg-card border border-border rounded-2xl p-6">
            <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
              <Trophy className="text-primary" size={20} /> Next Goal
            </h3>
            <div className="p-4 bg-secondary/30 rounded-xl relative overflow-hidden">
              <div className="relative z-10">
                <p className="text-xs font-bold text-foreground">Incubation Prep</p>
                <p className="text-[11px] text-muted-foreground mt-1">Complete your technical specs to unlock the next phase.</p>
                <div className="mt-4 bg-background h-1.5 rounded-full overflow-hidden">
                  <div className="bg-primary h-full rounded-full" style={{ width: '45%' }} />
                </div>
              </div>
              <TrendingUp className="absolute bottom-[-10px] right-[-10px] w-20 h-20 text-primary/5" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function StartupView({ projects, user }: { projects: Project[]; user: any }) {
  const [detail, setDetail] = useState<ApplicationDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [showFullDetail, setShowFullDetail] = useState(false);

  const activeProject = projects.length > 0 ? projects[0] : null;

  useEffect(() => {
    if (showFullDetail && activeProject && !detail) {
      const fetchDetail = async () => {
        setLoadingDetail(true);
        try {
          const data = await applicationService.getApplication(activeProject.application_id);
          setDetail(data);
        } catch (err) {
          console.error('Failed to fetch app detail:', err);
        } finally {
          setLoadingDetail(false);
        }
      };
      fetchDetail();
    }
  }, [showFullDetail, activeProject, detail]);
  
  if (!activeProject) {
    return (
      <div className="bg-card border border-border rounded-2xl p-16 text-center shadow-sm">
        <div className="w-24 h-24 bg-primary/5 rounded-full flex items-center justify-center mx-auto mb-6">
          <Building2 className="w-12 h-12 text-primary/30" />
        </div>
        <h3 className="text-2xl font-bold text-foreground mb-3">No Active Startup</h3>
        <p className="text-muted-foreground mb-8 max-w-sm mx-auto">
          Startups are created once your innovation application is submitted and approved by the coordinator.
        </p>
        <Link to="/dashboard/innovator/apply" className="inline-flex items-center gap-2 px-8 py-4 bg-primary text-white rounded-xl font-bold shadow-lg shadow-primary/20 hover:scale-105 transition-all">
          <Upload size={20} /> Submit Project
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Header with Title and Status */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-border pb-6">
        <div>
          <h2 className="text-3xl font-black text-foreground tracking-tight">Startup Dashboard</h2>
          <p className="text-muted-foreground mt-1 flex items-center gap-2">
            Managing: <span className="font-bold text-primary underline underline-offset-4">{activeProject.project_title}</span>
          </p>
        </div>
        <div className={cn(
          "px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border shadow-sm",
          activeProject.status === 'active' ? "bg-green-100 text-green-700 border-green-200" : "bg-amber-100 text-amber-700 border-amber-200"
        )}>
          Stage {activeProject.current_stage}
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-8">
        {/* Left Column: Progress and Team */}
        <div className="lg:col-span-8 space-y-8">
          
          {/* Enhanced Roadmap */}
          <div className="bg-card border border-border rounded-2xl p-8 shadow-sm overflow-hidden relative group">
            <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:opacity-10 transition-opacity">
              <TrendingUp size={120} />
            </div>
            
            <h3 className="text-xl font-bold text-foreground mb-10 flex items-center gap-3">
              <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center">
                <FlaskConical className="text-primary" size={20} />
              </div>
              Innovation Roadmap
            </h3>

            <div className="px-4">
              <div className="relative">
                {/* Background Line */}
                <div className="absolute top-6 left-0 right-0 h-1.5 bg-secondary rounded-full" />
                {/* Progress Line */}
                <div 
                  className="absolute top-6 left-0 h-1.5 bg-primary rounded-full transition-all duration-1000 shadow-[0_0_15px_rgba(176,139,50,0.4)]" 
                  style={{ width: '40%' }} 
                />
                
                <div className="relative flex justify-between">
                  {[
                    { label: 'Ideation', desc: 'Concept Clear', done: activeProject.current_stage > 1, active: activeProject.current_stage === 1 },
                    { label: 'Prototyping', desc: 'Building MVP', done: activeProject.current_stage > 2, active: activeProject.current_stage === 2 },
                    { label: 'Incubation', desc: 'In Progress', done: activeProject.current_stage > 5, active: activeProject.current_stage === 5 },
                    { label: 'Business', desc: 'Market Ready', done: activeProject.current_stage > 6, active: activeProject.current_stage === 6 }
                  ].map((step, i) => (
                    <div key={step.label} className="flex flex-col items-center text-center">
                      <div className={cn(
                        "w-12 h-12 rounded-2xl border-4 border-card flex items-center justify-center z-10 transition-all duration-300",
                        step.done ? "bg-primary text-white shadow-lg" : 
                        step.active ? "bg-card border-primary text-primary animate-pulse shadow-metric-glow" : 
                        "bg-secondary text-muted-foreground"
                      )}>
                        {step.done ? <CheckCircle2 size={24} /> : <span className="font-black text-lg">{i + 1}</span>}
                      </div>
                      <div className="mt-4">
                        <p className={cn("text-xs font-black uppercase tracking-widest", step.active || step.done ? "text-foreground" : "text-muted-foreground")}>
                          {step.label}
                        </p>
                        <p className="text-[10px] text-muted-foreground/60 font-bold mt-0.5">{step.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Grid for Team and Mentor */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="bg-card border border-border rounded-2xl p-6 hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between mb-6">
                <h4 className="font-bold text-foreground flex items-center gap-2">
                  <User size={18} className="text-primary" /> Core Team
                </h4>
                <button className="text-[10px] font-black uppercase text-primary hover:underline">Manage</button>
              </div>
              <div className="space-y-4">
                <div className="flex items-center justify-between p-3 rounded-xl bg-secondary/30 border border-border/50">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center font-black text-primary">
                      {activeProject.applicant_name?.charAt(0) || user?.name?.charAt(0) || 'I'}
                    </div>
                    <div>
                      <p className="text-sm font-bold text-foreground">{activeProject.applicant_name || user?.name || 'Innovator'}</p>
                      <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-tight">Founder & Lead</p>
                    </div>
                  </div>
                  <div className="px-2 py-1 bg-primary/10 rounded text-[9px] font-bold text-primary uppercase">Owner</div>
                </div>
                
                <button className="w-full py-3 rounded-xl border border-dashed border-border text-[11px] font-bold text-muted-foreground hover:bg-secondary/50 hover:text-primary transition-all flex items-center justify-center gap-2">
                  <Plus size={14} /> Add Team Member
                </button>
              </div>
            </div>

            <div className="bg-card border border-border rounded-2xl p-6 hover:shadow-md transition-shadow">
              <h4 className="font-bold text-foreground mb-6 flex items-center gap-2">
                <GraduationCap size={18} className="text-primary" /> Assigned Mentor
              </h4>
              <div className="flex flex-col items-center justify-center py-8 bg-secondary/20 rounded-2xl border border-dashed border-border group cursor-pointer hover:bg-secondary/40 transition-colors">
                <div className="w-12 h-12 bg-background rounded-full flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                  <User className="text-muted-foreground/30" />
                </div>
                <p className="text-xs text-muted-foreground font-bold italic">Mentor assignment in progress</p>
                <p className="text-[10px] text-muted-foreground/50 mt-1">Expected within 48 hours</p>
              </div>
            </div>
          </div>

          {/* Submission Details Section */}
          <div className="bg-card border border-border rounded-2xl p-8 shadow-sm">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-bold text-foreground flex items-center gap-3">
                <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center">
                  <FileText className="text-primary" size={20} />
                </div>
                Submission Details
              </h3>
              <button 
                onClick={() => setShowFullDetail(!showFullDetail)}
                className="text-sm font-black uppercase tracking-widest text-primary hover:underline flex items-center gap-2"
              >
                {showFullDetail ? 'Hide Details' : 'View Full Details'}
                <ChevronRight className={cn("transition-transform duration-300", showFullDetail && "rotate-90")} size={16} />
              </button>
            </div>

            {showFullDetail && (
              <div className="animate-in slide-in-from-top-4 duration-500 overflow-hidden">
                {loadingDetail ? (
                  <div className="py-16 flex flex-col items-center justify-center">
                    <Loader2 className="w-10 h-10 animate-spin text-primary mb-4" />
                    <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Compiling Submission Data...</p>
                  </div>
                ) : detail ? (
                  <div className="space-y-10 border-t border-border pt-8">
                    <div className="space-y-4">
                      <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-primary">Executive Summary</h4>
                      <div className="p-6 bg-secondary/10 rounded-2xl border border-border/50 italic text-sm text-foreground leading-relaxed">
                        {detail.short_summary}
                      </div>
                    </div>

                    <div className="grid md:grid-cols-2 gap-10">
                      <div className="space-y-4">
                        <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-primary">General Objective</h4>
                        <div className="p-5 bg-card border border-border rounded-xl shadow-sm font-bold text-sm">
                          {detail.general_objective}
                        </div>
                      </div>
                      <div className="space-y-4">
                        <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-primary">Application Area</h4>
                        <div className="p-5 bg-card border border-border rounded-xl shadow-sm font-bold text-sm">
                          {detail.application_area}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-primary">Methodology</h4>
                      <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">{detail.methodology}</p>
                    </div>

                    <div className="space-y-4">
                      <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-primary">Expected Output</h4>
                      <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">{detail.expected_output}</p>
                    </div>
                  </div>
                ) : (
                  <div className="py-12 text-center text-red-400">
                    <AlertCircle className="w-8 h-8 mx-auto mb-2" />
                    <p className="text-sm font-bold">Failed to load details.</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Milestones and Quick Stats */}
        <div className="lg:col-span-4 space-y-8">
          <div className="bg-card border border-border rounded-2xl p-8 shadow-sm h-fit">
            <h3 className="text-xl font-bold mb-6 flex items-center justify-between">
              Milestones
              <span className="text-[10px] font-black bg-primary/10 text-primary px-2 py-1 rounded">50% Complete</span>
            </h3>
            <div className="space-y-4">
              {[
                { label: 'Technical Proposal', done: true, date: 'Mar 12' },
                { label: 'Market Analysis', done: true, date: 'Mar 28' },
                { label: 'Financial Forecast', done: false, date: 'Apr 15' },
                { label: 'MVP Development', done: false, date: 'May 30' }
              ].map((m, i) => (
                <div key={i} className={cn(
                  "flex items-center gap-4 p-3 rounded-xl transition-colors",
                  m.done ? "bg-green-500/5" : "bg-secondary/20"
                )}>
                  <div className={cn(
                    "w-8 h-8 rounded-lg flex items-center justify-center shrink-0",
                    m.done ? "bg-green-500 text-white" : "bg-secondary text-muted-foreground"
                  )}>
                    {m.done ? <CheckCircle2 size={16} /> : <Clock size={16} />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={cn("text-sm font-bold truncate", m.done ? "text-foreground" : "text-muted-foreground")}>{m.label}</p>
                    <p className="text-[10px] text-muted-foreground/60 font-medium">Due: {m.date}</p>
                  </div>
                </div>
              ))}
            </div>
            
            <button className="w-full mt-6 py-3 bg-secondary text-foreground text-xs font-bold rounded-xl hover:bg-secondary/70 transition">
              View Detailed Roadmap
            </button>
          </div>

          <div className="bg-primary/10 border border-primary/20 rounded-2xl p-6 relative overflow-hidden group">
            <div className="absolute -right-4 -bottom-4 opacity-10 group-hover:scale-110 transition-transform">
              <Trophy size={100} className="text-primary" />
            </div>
            <h4 className="text-sm font-black uppercase tracking-widest text-primary mb-4">Investment Readiness</h4>
            <div className="space-y-4 relative z-10">
              <div>
                <div className="flex justify-between text-xs font-bold mb-2">
                  <span>Score</span>
                  <span className="text-primary">64/100</span>
                </div>
                <div className="h-2 bg-background rounded-full overflow-hidden">
                  <div className="h-full bg-primary transition-all duration-1000" style={{ width: '64%' }} />
                </div>
              </div>
              <p className="text-[10px] text-muted-foreground font-medium leading-relaxed">
                Complete your financial forecast and MVP milestones to reach "Investor Ready" status.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}


function DocumentsView({ documents, applications }: { documents: DocumentItem[]; applications: ApplicationSummary[] }) {
  const [searchTerm, setSearchTerm] = useState('');
  const filteredDocs = documents.filter(d => 
    d.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    d.original_name.toLowerCase().includes(searchTerm.toLowerCase())
  );
  const drafts = applications.filter(a => a.status === 'draft');

  return (
    <div className="space-y-8 animate-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h2 className="text-3xl font-bold text-foreground">File Repository</h2>
        <Link to="/dashboard/innovator/apply" className="px-6 py-3 bg-primary text-white rounded-xl font-bold flex items-center gap-2 hover:opacity-90 transition">
          <Plus size={18} /> New Submission
        </Link>
      </div>

      <div className="grid lg:grid-cols-4 gap-8">
        {/* Left: Drafts */}
        <div className="lg:col-span-1 space-y-6">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-2 h-2 bg-amber-500 rounded-full animate-pulse" />
            <h3 className="text-xs font-black uppercase tracking-widest text-muted-foreground">In-Progress Drafts</h3>
          </div>
          
          {drafts.length === 0 ? (
            <div className="p-6 bg-secondary/10 border border-dashed border-border rounded-2xl text-center">
              <p className="text-[11px] text-muted-foreground">No drafts currently saved.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {drafts.map(draft => (
                <Link key={draft.id} to="/dashboard/innovator/apply" className="block p-4 bg-card border border-border rounded-xl hover:border-amber-500/50 hover:bg-amber-500/5 transition-all group shadow-sm">
                  <p className="text-sm font-bold text-foreground truncate group-hover:text-amber-600">{draft.project_title || 'Untitled'}</p>
                  <p className="text-[10px] text-muted-foreground mt-2 font-bold uppercase tracking-tight flex items-center justify-between">
                    Step {draft.last_completed_step}/6
                    <ChevronRight size={14} className="group-hover:translate-x-1 transition-transform" />
                  </p>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Right: Documents List */}
        <div className="lg:col-span-3 space-y-6">
          <div className="bg-card border border-border rounded-2xl p-4 flex items-center gap-4 shadow-sm">
            <Search className="text-muted-foreground" size={20} />
            <input 
              type="text" 
              placeholder="Filter by name, type, or project..." 
              className="bg-transparent border-none focus:ring-0 text-sm flex-1 font-medium"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
            />
            <Filter size={18} className="text-muted-foreground cursor-pointer" />
          </div>

          <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-md">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-secondary/30 text-[11px] font-black uppercase tracking-widest text-muted-foreground border-b border-border">
                  <tr>
                    <th className="px-6 py-4">Filename</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4">Uploaded</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredDocs.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-6 py-16 text-center text-muted-foreground italic">No documents found matching your search.</td>
                    </tr>
                  ) : (
                    filteredDocs.map(doc => (
                      <tr key={doc.id} className="hover:bg-secondary/10 transition group">
                        <td className="px-6 py-5">
                          <div className="flex items-center gap-4">
                            <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center text-primary font-black text-[10px]">
                              {doc.file_type || 'DOC'}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-foreground truncate">{doc.name}</p>
                              <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-tight">{formatFileSize(doc.file_size)}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-5">
                          <span className={cn(
                            "text-[10px] px-3 py-1 rounded-full font-black uppercase tracking-widest",
                            doc.status === 'approved' ? 'bg-green-500/10 text-green-600' : 
                            doc.status === 'rejected' ? 'bg-red-500/10 text-red-600' : 'bg-amber-500/10 text-amber-600'
                          )}>
                            {doc.status}
                          </span>
                        </td>
                        <td className="px-6 py-5 text-xs text-muted-foreground font-medium">
                          {new Date(doc.uploaded_at).toLocaleDateString()}
                        </td>
                        <td className="px-6 py-5 text-right">
                          <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button className="p-2 hover:bg-primary/10 rounded-lg text-muted-foreground hover:text-primary transition" title="Download">
                              <Download size={18} />
                            </button>
                            <button className="p-2 hover:bg-red-50 rounded-lg text-muted-foreground hover:text-red-500 transition" title="Delete">
                              <Trash2 size={18} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
