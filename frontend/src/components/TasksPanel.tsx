import { useState, useEffect } from 'react';
import { CheckCircle2, Circle, Calendar, Plus, Trash2, Clock, User, Loader2, Send, XCircle } from 'lucide-react';
import { getTasks, createTask, toggleTaskComplete, deleteTask, type StartupTask } from '@/services/taskService';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/hooks/useToast';

interface TasksPanelProps {
  startupId: string;
}

export function TasksPanel({ startupId }: TasksPanelProps) {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [tasks, setTasks] = useState<StartupTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  
  const [form, setForm] = useState({ title: '', description: '', deadline: '' });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    loadTasks();
  }, [startupId]);

  const loadTasks = async () => {
    setLoading(true);
    try {
      const data = await getTasks(startupId);
      setTasks(data);
    } catch (err: any) {
      addToast('error', 'Failed to load tasks');
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async () => {
    if (!form.title.trim()) return;
    setSubmitting(true);
    try {
      const newTask = await createTask({
        startup_id: startupId,
        title: form.title.trim(),
        description: form.description.trim() || undefined,
        deadline: form.deadline || undefined,
      });
      setTasks(prev => [newTask, ...prev].sort((a, b) => {
        // Sort by deadline then created_at
        if (a.deadline && b.deadline) return new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
        if (a.deadline) return -1;
        if (b.deadline) return 1;
        return new Date(b.created_at).getTime() - new Date(b.created_at).getTime();
      }));
      setForm({ title: '', description: '', deadline: '' });
      setShowForm(false);
      addToast('success', 'Task created successfully');
    } catch (err: any) {
      addToast('error', err.response?.data?.error?.message || 'Failed to create task');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleComplete = async (task: StartupTask) => {
    const newVal = !task.is_completed;
    // Optimistic update
    setTasks(prev => prev.map(t => t.id === task.id ? { ...t, is_completed: newVal } : t));
    try {
      const updated = await toggleTaskComplete(task.id, newVal);
      setTasks(prev => prev.map(t => t.id === task.id ? updated : t));
    } catch (err: any) {
      // Revert on error
      setTasks(prev => prev.map(t => t.id === task.id ? { ...t, is_completed: !newVal } : t));
      addToast('error', 'Failed to update task status');
    }
  };

  const handleDelete = async (taskId: string) => {
    if (!confirm('Are you sure you want to delete this task?')) return;
    try {
      await deleteTask(taskId);
      setTasks(prev => prev.filter(t => t.id !== taskId));
      addToast('success', 'Task deleted');
    } catch (err: any) {
      addToast('error', 'Failed to delete task');
    }
  };

  const completedCount = tasks.filter(t => t.is_completed).length;
  const progress = tasks.length === 0 ? 0 : Math.round((completedCount / tasks.length) * 100);

  if (loading) {
    return <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-6">
      {/* Header & Stats */}
      <div className="bg-gradient-to-r from-primary/10 to-blue-500/10 border border-primary/20 rounded-2xl p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-background rounded-xl flex items-center justify-center border border-border shadow-sm">
              <CheckCircle2 className="w-6 h-6 text-primary" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-foreground">Action Plan & Tasks</h3>
              <p className="text-sm text-muted-foreground">Manage your monthly goals and to-do items.</p>
            </div>
          </div>
          {tasks.length > 0 && (
            <div className="flex items-center gap-4 bg-background/50 p-3 rounded-xl border border-border/50">
              <div className="text-right">
                <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider mb-1">Progress</p>
                <p className="text-sm font-bold text-foreground">{completedCount} of {tasks.length} tasks</p>
              </div>
              <div className="relative w-12 h-12 flex items-center justify-center bg-background rounded-full border border-border shadow-inner">
                <svg className="w-full h-full -rotate-90 transform" viewBox="0 0 36 36">
                  <path className="text-secondary" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="currentColor" strokeWidth="3" />
                  <path className={cn("text-primary transition-all duration-1000 ease-out")} strokeDasharray={`${progress}, 100`} d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="currentColor" strokeWidth="3" />
                </svg>
                <span className="absolute text-[10px] font-bold">{progress}%</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Task List */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
        <div className="p-4 border-b border-border flex items-center justify-between bg-secondary/20">
          <h4 className="font-bold text-foreground flex items-center gap-2">
            <Clock className="w-4 h-4 text-muted-foreground" /> All Tasks
          </h4>
          {!showForm && (
            <button onClick={() => setShowForm(true)} className="flex items-center gap-1.5 px-3 py-1.5 bg-primary text-primary-foreground rounded-lg text-xs font-bold hover:opacity-90 transition">
              <Plus className="w-3.5 h-3.5" /> Add Task
            </button>
          )}
        </div>

        {showForm && (
          <div className="p-5 border-b border-border bg-background space-y-4">
            <h5 className="font-semibold text-sm text-foreground">New Task</h5>
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1.5">Task Title *</label>
              <input type="text" value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))}
                className="w-full px-3 py-2 border border-border rounded-xl text-sm bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
                placeholder="e.g. Complete financial projections" />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">Description (optional)</label>
                <input type="text" value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
                  className="w-full px-3 py-2 border border-border rounded-xl text-sm bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
                  placeholder="Additional context or details" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1.5">Deadline (optional)</label>
                <input type="date" value={form.deadline} onChange={e => setForm(p => ({ ...p, deadline: e.target.value }))}
                  className="w-full px-3 py-2 border border-border rounded-xl text-sm bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setShowForm(false)} className="px-4 py-2 border border-border rounded-xl text-xs font-semibold hover:bg-secondary transition">Cancel</button>
              <button onClick={handleCreate} disabled={!form.title.trim() || submitting}
                className="px-4 py-2 bg-primary text-primary-foreground rounded-xl text-xs font-bold hover:opacity-90 transition disabled:opacity-40 flex items-center gap-1.5">
                {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />} Save Task
              </button>
            </div>
          </div>
        )}

        {tasks.length === 0 && !showForm ? (
          <div className="py-12 text-center flex flex-col items-center justify-center">
            <div className="w-12 h-12 bg-secondary rounded-full flex items-center justify-center mb-3">
              <CheckCircle2 className="w-5 h-5 text-muted-foreground/50" />
            </div>
            <p className="text-sm font-semibold text-foreground">No tasks yet</p>
            <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">Create tasks to track your startup's monthly goals and collaborate with your advisor.</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {tasks.map(task => {
              const isCreator = user?.id === task.creator_id;
              const isOverdue = task.deadline && !task.is_completed && new Date(task.deadline) < new Date();
              
              return (
                <div key={task.id} className={cn("p-4 sm:p-5 flex gap-4 transition hover:bg-secondary/10", task.is_completed && "opacity-70 bg-secondary/5")}>
                  <button onClick={() => handleToggleComplete(task)} className="mt-0.5 shrink-0 text-muted-foreground hover:text-primary transition focus:outline-none">
                    {task.is_completed ? (
                      <CheckCircle2 className="w-5 h-5 text-green-500 fill-green-500/20" />
                    ) : (
                      <Circle className="w-5 h-5" />
                    )}
                  </button>
                  <div className="flex-1 min-w-0">
                    <p className={cn("text-sm font-semibold text-foreground transition-all", task.is_completed && "line-through text-muted-foreground")}>
                      {task.title}
                    </p>
                    {task.description && (
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{task.description}</p>
                    )}
                    
                    <div className="flex flex-wrap items-center gap-3 mt-3">
                      {task.deadline && (
                        <span className={cn("flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border", 
                          task.is_completed ? "bg-secondary text-muted-foreground border-border" : 
                          isOverdue ? "bg-red-50 text-red-600 border-red-200" : "bg-primary/5 text-primary border-primary/20"
                        )}>
                          <Calendar className="w-3 h-3" /> 
                          {isOverdue ? 'Overdue: ' : 'Due: '} 
                          {new Date(task.deadline).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                        </span>
                      )}
                      
                      <span className="flex items-center gap-1 text-[10px] text-muted-foreground font-medium bg-secondary px-2 py-0.5 rounded-full">
                        <User className="w-3 h-3" /> Created by {task.creator_name} ({task.creator_role === 'ADV' ? 'Advisor' : 'Innovator'})
                      </span>
                    </div>
                  </div>
                  
                  {isCreator && (
                    <div className="shrink-0 flex items-start opacity-0 group-hover:opacity-100 transition-opacity lg:opacity-100">
                      <button onClick={() => handleDelete(task.id)} className="p-1.5 text-muted-foreground hover:text-red-500 hover:bg-red-50 rounded-lg transition" title="Delete Task">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
