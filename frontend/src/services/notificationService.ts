import api from '@/lib/api';

export interface NotificationItem {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message: string;
  link: string | null;
  is_read: boolean;
  created_at: string;
}

export const notificationService = {
  async getNotifications(params?: { unread_only?: boolean; limit?: number; offset?: number }): Promise<{
    data: NotificationItem[];
    unread_count: number;
  }> {
    const response = await api.get('/notifications', { params });
    return response.data;
  },

  async markAsRead(id: string): Promise<void> {
    await api.patch(`/notifications/${id}/read`);
  },

  async markAllAsRead(): Promise<void> {
    await api.patch('/notifications/read-all');
  },
};
