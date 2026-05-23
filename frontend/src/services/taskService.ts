import api from '@/lib/api';

export interface StartupTask {
  id: string;
  startup_id: string;
  creator_id: string;
  creator_name?: string;
  creator_role?: string;
  title: string;
  description: string | null;
  deadline: string | null;
  is_completed: boolean;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export async function getTasks(startupId: string): Promise<StartupTask[]> {
  const res = await api.get('/tasks', { params: { startup_id: startupId } });
  return res.data.data;
}

export async function createTask(data: { startup_id: string; title: string; description?: string; deadline?: string }): Promise<StartupTask> {
  const res = await api.post('/tasks', data);
  return res.data.data;
}

export async function updateTask(id: string, data: { title?: string; description?: string; deadline?: string }): Promise<StartupTask> {
  const res = await api.put(`/tasks/${id}`, data);
  return res.data.data;
}

export async function toggleTaskComplete(id: string, is_completed: boolean): Promise<StartupTask> {
  const res = await api.patch(`/tasks/${id}/complete`, { is_completed });
  return res.data.data;
}

export async function deleteTask(id: string): Promise<{ id: string }> {
  const res = await api.delete(`/tasks/${id}`);
  return res.data.data;
}
