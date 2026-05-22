import api from '@/lib/api';

export interface Participant {
  id: string;
  name: string;
  role: string;
}

export interface LastMessage {
  body: string;
  sent_at: string;
  sender_name: string;
}

export interface ConversationSummary {
  id: string;
  title: string | null;
  updated_at: string;
  last_read_at: string;
  unread_count: number;
  last_message: LastMessage | null;
  other_participants: Participant[] | null;
}

export type DeliveryStatus = 'sending' | 'sent' | 'delivered' | 'read';

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  sender_name: string;
  sender_role: string;
  body: string;
  sent_at: string;
  deleted_at: string | null;
  delivery_status?: DeliveryStatus;
}

export interface EligibleUser {
  id: string;
  full_name: string;
  role: string;
}

export const messageService = {
  async listConversations(params?: { limit?: number; offset?: number }): Promise<ConversationSummary[]> {
    const res = await api.get('/chat/conversations', { params });
    return res.data.data;
  },

  async getMessages(
    conversationId: string,
    params?: { before?: string; limit?: number }
  ): Promise<{ messages: Message[]; has_more: boolean; other_last_read_at: string | null }> {
    const res = await api.get(`/chat/conversations/${conversationId}/messages`, { params });
    return res.data.data;
  },

  async createOrFindDM(targetUserId: string): Promise<ConversationSummary> {
    const res = await api.post('/chat/conversations', { target_user_id: targetUserId });
    return res.data.data;
  },

  async markRead(conversationId: string): Promise<void> {
    await api.patch(`/chat/conversations/${conversationId}/read`);
  },

  async getEligibleUsers(search?: string): Promise<EligibleUser[]> {
    const res = await api.get('/chat/eligible-users', { params: search ? { search } : undefined });
    return res.data.data;
  },

  async getUnreadCount(): Promise<number> {
    const res = await api.get('/chat/unread-count');
    return res.data.data.total_unread;
  },
};
