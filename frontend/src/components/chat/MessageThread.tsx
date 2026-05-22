import { useEffect, useRef, useState, useCallback } from 'react';
import { format, isToday, isYesterday } from 'date-fns';
import { Clock, Check, CheckCheck } from 'lucide-react';
import { messageService, type Message, type ConversationSummary, type DeliveryStatus } from '@/services/messageService';
import { useSocket } from '@/context/SocketContext';
import { useAuth } from '@/context/AuthContext';
import { MessageComposer } from './MessageComposer';
import { cn } from '@/lib/utils';

// ── Helpers ──────────────────────────────────────────────────────────────────

function msgDateLabel(sentAt: string): string {
  const d = new Date(sentAt);
  if (isToday(d)) return format(d, 'h:mm a');
  if (isYesterday(d)) return `Yesterday ${format(d, 'h:mm a')}`;
  return format(d, 'MMM d, h:mm a');
}

function groupDateLabel(sentAt: string): string {
  const d = new Date(sentAt);
  if (isToday(d)) return 'Today';
  if (isYesterday(d)) return 'Yesterday';
  return format(d, 'MMMM d, yyyy');
}

function convName(conv: ConversationSummary): string {
  if (conv.title) return conv.title;
  const parts = conv.other_participants?.map(p => p.name) ?? [];
  return parts.length > 0 ? parts.join(', ') : 'Chat';
}

// ── DeliveryTick ─────────────────────────────────────────────────────────────
// Renders WhatsApp-style status ticks on messages sent by the current user.
//
//   sending   → single gray clock (optimistic, not yet stored)
//   sent      → single gray check  (stored in DB)
//   delivered → double gray check  (recipient's socket received it)
//   read      → double blue check  (recipient opened the conversation)

function DeliveryTick({ status }: { status: DeliveryStatus }) {
  if (status === 'sending') {
    return <Clock className="w-3 h-3 text-white/50 shrink-0" />;
  }
  if (status === 'sent') {
    return <Check className="w-3 h-3 text-white/60 shrink-0" />;
  }
  if (status === 'delivered') {
    return <CheckCheck className="w-3 h-3 text-white/60 shrink-0" />;
  }
  // read
  return <CheckCheck className="w-3 h-3 text-blue-300 shrink-0" />;
}

// ── Types ─────────────────────────────────────────────────────────────────────

interface TypingUser { user_id: string }

interface Props {
  conversation: ConversationSummary;
}

// ── Component ─────────────────────────────────────────────────────────────────

export function MessageThread({ conversation }: Props) {
  const { user } = useAuth();
  const { socket } = useSocket();

  const [messages, setMessages] = useState<Message[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadingInit, setLoadingInit] = useState(true);
  const [typingUsers, setTypingUsers] = useState<TypingUser[]>([]);

  // Track delivery status per message id separately so updates don't trigger
  // full re-renders of the whole message list.
  const [deliveryStatuses, setDeliveryStatuses] = useState<Map<string, DeliveryStatus>>(new Map());

  // The latest timestamp at which the OTHER participant has read messages.
  // Used to derive read status for messages sent by the current user.
  const otherLastReadRef = useRef<string | null>(null);

  const bottomRef = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const typingTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const pendingIds = useRef<Set<string>>(new Set());

  // ── Helpers ────────────────────────────────────────────────────────────────

  // Derive the initial delivery status for a historical message sent by the
  // current user, based on the other participant's last_read_at cursor.
  const deriveHistoricalStatus = useCallback(
    (msg: Message, otherLastRead: string | null): DeliveryStatus => {
      if (msg.sender_id !== user?.id) return 'sent'; // only shown on own messages
      if (otherLastRead && new Date(msg.sent_at) <= new Date(otherLastRead)) return 'read';
      return 'sent'; // no delivered signal for historical messages; mark as at least sent
    },
    [user?.id]
  );

  // Mark all my messages sent at or before `readAt` as 'read'.
  const applyReadReceipt = useCallback((readAt: string) => {
    otherLastReadRef.current = readAt;
    setDeliveryStatuses(prev => {
      const next = new Map(prev);
      setMessages(msgs => {
        msgs.forEach(m => {
          if (m.sender_id === user?.id && new Date(m.sent_at) <= new Date(readAt)) {
            next.set(m.id, 'read');
          }
        });
        return msgs; // no change to messages array
      });
      return next;
    });
  }, [user?.id]);

  // ── Initial load ───────────────────────────────────────────────────────────

  const load = useCallback(async (before?: string) => {
    try {
      const res = await messageService.getMessages(conversation.id, { before, limit: 40 });
      const sorted = [...res.messages].reverse();

      // Store the other participant's read cursor
      if (!before && res.other_last_read_at) {
        otherLastReadRef.current = res.other_last_read_at;
      }

      // Assign initial delivery statuses for historical messages
      const statusUpdates = new Map<string, DeliveryStatus>();
      sorted.forEach(m => {
        if (m.sender_id === user?.id) {
          statusUpdates.set(m.id, deriveHistoricalStatus(m, otherLastReadRef.current));
        }
      });

      setMessages(prev => before ? [...sorted, ...prev] : sorted);
      setDeliveryStatuses(prev => {
        const next = new Map(prev);
        statusUpdates.forEach((v, k) => next.set(k, v));
        return next;
      });
      setHasMore(res.has_more);
    } catch {
      // silent
    }
  }, [conversation.id, user?.id, deriveHistoricalStatus]);

  useEffect(() => {
    setMessages([]);
    setHasMore(false);
    setLoadingInit(true);
    setDeliveryStatuses(new Map());
    pendingIds.current.clear();
    otherLastReadRef.current = null;

    load().finally(() => setLoadingInit(false));

    messageService.markRead(conversation.id).catch(() => null);
    if (socket) socket.emit('chat:read', { conversationId: conversation.id });
  }, [conversation.id, load, socket]);

  useEffect(() => {
    if (!loadingInit) bottomRef.current?.scrollIntoView({ behavior: 'auto' });
  }, [loadingInit]);

  // ── Socket event listeners ─────────────────────────────────────────────────

  useEffect(() => {
    if (!socket) return;

    // Incoming message (also confirms our own optimistic send)
    const onMessage = (msg: Message & { conversation_id: string }) => {
      if (msg.conversation_id !== conversation.id) return;

      setMessages(prev => {
        const optimisticIdx = prev.findIndex(
          m => pendingIds.current.has(m.id) && m.body === msg.body && m.sender_id === msg.sender_id
        );
        if (optimisticIdx !== -1) {
          pendingIds.current.delete(prev[optimisticIdx].id);
          const next = [...prev];
          next[optimisticIdx] = { ...msg };
          // Status upgrades to 'sent'; 'delivered' may arrive right after
          setDeliveryStatuses(s => {
            const ns = new Map(s);
            ns.delete(prev[optimisticIdx].id); // remove temp-id entry
            if (msg.sender_id === user?.id) ns.set(msg.id, 'sent');
            return ns;
          });
          return next;
        }
        // Message from someone else — mark read immediately
        messageService.markRead(conversation.id).catch(() => null);
        socket.emit('chat:read', { conversationId: conversation.id });
        return [...prev, msg];
      });

      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
    };

    // Server confirms message was delivered to an online recipient
    const onDelivered = ({ message_id, conversation_id }: { message_id: string; conversation_id: string }) => {
      if (conversation_id !== conversation.id) return;
      setDeliveryStatuses(prev => {
        const current = prev.get(message_id);
        // Don't downgrade from 'read' back to 'delivered'
        if (current === 'read') return prev;
        return new Map(prev).set(message_id, 'delivered');
      });
    };

    // Recipient opened/read the conversation
    const onReadReceipt = ({ conversation_id, read_at }: { conversation_id: string; read_at: string }) => {
      if (conversation_id !== conversation.id) return;
      applyReadReceipt(read_at);
    };

    // Typing indicator
    const onTyping = ({ conversation_id, user_id, is_typing }: { conversation_id: string; user_id: string; is_typing: boolean }) => {
      if (conversation_id !== conversation.id) return;
      if (typingTimers.current.has(user_id)) clearTimeout(typingTimers.current.get(user_id)!);
      if (is_typing) {
        setTypingUsers(prev => prev.find(u => u.user_id === user_id) ? prev : [...prev, { user_id }]);
        typingTimers.current.set(user_id, setTimeout(() => {
          setTypingUsers(prev => prev.filter(u => u.user_id !== user_id));
        }, 3000));
      } else {
        setTypingUsers(prev => prev.filter(u => u.user_id !== user_id));
      }
    };

    socket.on('chat:message',      onMessage);
    socket.on('chat:delivered',    onDelivered);
    socket.on('chat:read_receipt', onReadReceipt);
    socket.on('chat:typing',       onTyping);
    return () => {
      socket.off('chat:message',      onMessage);
      socket.off('chat:delivered',    onDelivered);
      socket.off('chat:read_receipt', onReadReceipt);
      socket.off('chat:typing',       onTyping);
    };
  }, [socket, conversation.id, applyReadReceipt, user?.id]);

  // ── Optimistic send ────────────────────────────────────────────────────────

  const handleOptimistic = useCallback((body: string) => {
    if (!user) return;
    const tempId = `pending-${Date.now()}`;
    pendingIds.current.add(tempId);
    const optimistic: Message = {
      id: tempId,
      conversation_id: conversation.id,
      sender_id: user.id,
      sender_name: user.name ?? 'You',
      sender_role: user.role,
      body,
      sent_at: new Date().toISOString(),
      deleted_at: null,
    };
    setMessages(prev => [...prev, optimistic]);
    setDeliveryStatuses(prev => new Map(prev).set(tempId, 'sending'));
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
  }, [user, conversation.id]);

  // ── Load more (scroll up) ──────────────────────────────────────────────────

  const loadMore = async () => {
    if (!hasMore || loadingMore || messages.length === 0) return;
    setLoadingMore(true);
    const oldestSentAt = messages[0].sent_at;
    const prevScrollHeight = topRef.current?.parentElement?.scrollHeight ?? 0;
    await load(oldestSentAt);
    setLoadingMore(false);
    requestAnimationFrame(() => {
      const el = topRef.current?.parentElement;
      if (el) el.scrollTop = el.scrollHeight - prevScrollHeight;
    });
  };

  // ── Render ─────────────────────────────────────────────────────────────────

  let lastDateGroup = '';

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="shrink-0 px-4 py-3 border-b border-border bg-card">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold text-sm shrink-0">
            {convName(conversation).charAt(0).toUpperCase()}
          </div>
          <div>
            <p className="text-sm font-semibold">{convName(conversation)}</p>
            {conversation.other_participants?.length === 1 && (
              <p className="text-[11px] text-muted-foreground">
                {conversation.other_participants[0].role}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-1">
        <div ref={topRef} />

        {hasMore && (
          <div className="flex justify-center pb-2">
            <button
              onClick={loadMore}
              disabled={loadingMore}
              className="text-xs text-primary hover:underline disabled:opacity-50"
            >
              {loadingMore ? 'Loading…' : 'Load earlier messages'}
            </button>
          </div>
        )}

        {loadingInit && (
          <div className="flex justify-center py-10">
            <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        )}

        {!loadingInit && messages.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-10">
            No messages yet. Say hello!
          </p>
        )}

        {messages.map(msg => {
          const isMe = msg.sender_id === user?.id;
          const status = deliveryStatuses.get(msg.id) ?? (isMe ? 'sent' : undefined);
          const dateGroup = groupDateLabel(msg.sent_at);
          const showSeparator = dateGroup !== lastDateGroup;
          lastDateGroup = dateGroup;

          return (
            <div key={msg.id}>
              {showSeparator && (
                <div className="flex items-center gap-2 my-3">
                  <div className="flex-1 h-px bg-border" />
                  <span className="text-[11px] text-muted-foreground px-2 shrink-0">{dateGroup}</span>
                  <div className="flex-1 h-px bg-border" />
                </div>
              )}

              <div className={cn('flex gap-2 mb-1', isMe ? 'flex-row-reverse' : 'flex-row')}>
                {!isMe && (
                  <div className="w-7 h-7 rounded-full bg-secondary flex items-center justify-center text-xs font-semibold shrink-0 mt-1">
                    {msg.sender_name.charAt(0).toUpperCase()}
                  </div>
                )}

                <div className={cn('max-w-[70%] flex flex-col', isMe ? 'items-end' : 'items-start')}>
                  {!isMe && (
                    <span className="text-[11px] text-muted-foreground mb-0.5 px-1">
                      {msg.sender_name}
                    </span>
                  )}

                  <div className={cn(
                    'px-3 py-2 rounded-2xl text-sm break-words',
                    isMe
                      ? 'bg-primary text-primary-foreground rounded-br-sm'
                      : 'bg-secondary text-foreground rounded-bl-sm',
                    status === 'sending' && 'opacity-70'
                  )}>
                    {msg.deleted_at ? (
                      <span className="italic opacity-60">Message deleted</span>
                    ) : (
                      msg.body
                    )}
                  </div>

                  {/* Timestamp + delivery tick (own messages only) */}
                  <div className="flex items-center gap-1 mt-0.5 px-1">
                    <span className="text-[10px] text-muted-foreground">
                      {msgDateLabel(msg.sent_at)}
                    </span>
                    {isMe && status && <DeliveryTick status={status} />}
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {/* Typing indicator */}
        {typingUsers.length > 0 && (
          <div className="flex items-center gap-2 mt-1">
            <div className="w-7 h-7 rounded-full bg-secondary flex items-center justify-center text-xs shrink-0">…</div>
            <div className="bg-secondary rounded-2xl rounded-bl-sm px-3 py-2 flex items-center gap-1">
              {[0, 1, 2].map(i => (
                <span
                  key={i}
                  className="w-1.5 h-1.5 rounded-full bg-muted-foreground animate-bounce"
                  style={{ animationDelay: `${i * 150}ms` }}
                />
              ))}
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      <MessageComposer conversationId={conversation.id} onOptimisticMessage={handleOptimistic} />
    </div>
  );
}
