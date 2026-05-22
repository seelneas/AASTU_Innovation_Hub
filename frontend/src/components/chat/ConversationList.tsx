import { useEffect, useState, useCallback } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { PenSquare } from 'lucide-react';
import { messageService, type ConversationSummary } from '@/services/messageService';
import { useSocket } from '@/context/SocketContext';
import { cn } from '@/lib/utils';

interface Props {
  selectedId: string | null;
  onSelect: (conv: ConversationSummary) => void;
  onNewChat: () => void;
  refreshSignal: number;
}

function convName(conv: ConversationSummary): string {
  if (conv.title) return conv.title;
  const parts = conv.other_participants?.map(p => p.name.split(' ')[0]) ?? [];
  return parts.length > 0 ? parts.join(', ') : 'Unknown';
}

export function ConversationList({ selectedId, onSelect, onNewChat, refreshSignal }: Props) {
  const { socket } = useSocket();
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const data = await messageService.listConversations();
      setConversations(data);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load, refreshSignal]);

  // Bump conversation to top and update preview on new message
  useEffect(() => {
    if (!socket) return;
    const handler = (msg: { conversation_id: string; body: string; sent_at: string; sender_name: string }) => {
      setConversations(prev => {
        const idx = prev.findIndex(c => c.id === msg.conversation_id);
        if (idx === -1) {
          load();
          return prev;
        }
        const updated = { ...prev[idx] };
        updated.last_message = { body: msg.body, sent_at: msg.sent_at, sender_name: msg.sender_name };
        updated.updated_at = msg.sent_at;
        if (updated.id !== selectedId) {
          updated.unread_count = (updated.unread_count ?? 0) + 1;
        }
        const rest = prev.filter((_, i) => i !== idx);
        return [updated, ...rest];
      });
    };
    socket.on('chat:message', handler);
    return () => { socket.off('chat:message', handler); };
  }, [socket, selectedId, load]);

  if (loading) {
    return (
      <div className="flex justify-center items-center h-32">
        <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border shrink-0">
        <span className="font-semibold text-sm">Messages</span>
        <button
          onClick={onNewChat}
          title="New message"
          className="p-1.5 rounded-lg hover:bg-secondary transition-colors text-muted-foreground hover:text-primary"
        >
          <PenSquare className="w-4 h-4" />
        </button>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto">
        {conversations.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-10 px-4">
            No conversations yet. Start one with the pencil icon above.
          </p>
        )}
        {conversations.map(conv => {
          const isSelected = conv.id === selectedId;
          const name = convName(conv);
          const preview = conv.last_message?.body ?? '';
          const time = conv.last_message?.sent_at
            ? formatDistanceToNow(new Date(conv.last_message.sent_at), { addSuffix: false })
            : '';

          return (
            <button
              key={conv.id}
              onClick={() => onSelect(conv)}
              className={cn(
                'w-full flex items-start gap-3 px-4 py-3 text-left border-b border-border/50 transition-colors hover:bg-secondary/50',
                isSelected && 'bg-primary/5 border-l-2 border-l-primary'
              )}
            >
              {/* Avatar */}
              <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0 text-primary font-semibold text-sm">
                {name.charAt(0).toUpperCase()}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-1">
                  <span className={cn('text-sm font-medium truncate', conv.unread_count > 0 && 'font-semibold')}>
                    {name}
                  </span>
                  {time && <span className="text-[11px] text-muted-foreground shrink-0">{time}</span>}
                </div>
                <div className="flex items-center gap-1 mt-0.5">
                  <p className={cn(
                    'text-[12px] text-muted-foreground truncate flex-1',
                    conv.unread_count > 0 && 'text-foreground font-medium'
                  )}>
                    {preview || <span className="italic">No messages yet</span>}
                  </p>
                  {conv.unread_count > 0 && (
                    <span className="shrink-0 min-w-[18px] h-[18px] flex items-center justify-center rounded-full bg-primary text-primary-foreground text-[10px] font-black px-1">
                      {conv.unread_count > 99 ? '99+' : conv.unread_count}
                    </span>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
