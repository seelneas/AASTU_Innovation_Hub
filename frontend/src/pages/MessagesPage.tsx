import { useState, useCallback, useEffect } from 'react';
import { MessageSquare } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { ConversationList } from '@/components/chat/ConversationList';
import { MessageThread } from '@/components/chat/MessageThread';
import { NewConversationModal } from '@/components/chat/NewConversationModal';
import { messageService, type ConversationSummary } from '@/services/messageService';
import { useSocket } from '@/context/SocketContext';

export function MessagesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { socket } = useSocket();
  const [selectedConv, setSelectedConv] = useState<ConversationSummary | null>(null);
  const [showNewChat, setShowNewChat] = useState(false);
  const [listRefreshSignal, setListRefreshSignal] = useState(0);

  // Support deep-linking via ?c=<conversationId> or ?u=<userId>
  const convIdParam = searchParams.get('c');
  const userIdParam = searchParams.get('u');

  useEffect(() => {
    if (convIdParam && (!selectedConv || selectedConv.id !== convIdParam)) {
      messageService.listConversations().then(list => {
        const found = list.find(c => c.id === convIdParam);
        if (found) setSelectedConv(found);
      }).catch(() => null);
    }
  }, [convIdParam]);

  const handleSelect = useCallback((conv: ConversationSummary) => {
    setSelectedConv(conv);
    setSearchParams({ c: conv.id }, { replace: true });
  }, [setSearchParams]);

  const handleNewChat = useCallback(async (targetUserId: string) => {
    setShowNewChat(false);
    try {
      const conv = await messageService.createOrFindDM(targetUserId);
      if (socket) socket.emit('chat:join', conv.id);
      setListRefreshSignal(s => s + 1);
      handleSelect(conv);
    } catch (err: unknown) {
      console.error(err instanceof Error ? err.message : 'Could not start conversation.');
    }
  }, [socket, handleSelect]);

  useEffect(() => {
    if (userIdParam) {
      handleNewChat(userIdParam);
    }
  }, [userIdParam, handleNewChat]);

  return (
    <div className="flex h-[calc(100vh-64px)] bg-background">
      {/* Left panel — conversation list */}
      <div className="w-[300px] shrink-0 border-r border-border bg-card flex flex-col">
        <ConversationList
          selectedId={selectedConv?.id ?? null}
          onSelect={handleSelect}
          onNewChat={() => setShowNewChat(true)}
          refreshSignal={listRefreshSignal}
        />
      </div>

      {/* Right panel — message thread or empty state */}
      <div className="flex-1 flex flex-col min-w-0">
        {selectedConv ? (
          <MessageThread key={selectedConv.id} conversation={selectedConv} />
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 text-muted-foreground">
            <MessageSquare className="w-12 h-12 opacity-30" />
            <p className="text-sm">Select a conversation or start a new one</p>
            <button
              onClick={() => setShowNewChat(true)}
              className="text-sm text-primary hover:underline font-medium"
            >
              New message
            </button>
          </div>
        )}
      </div>

      {showNewChat && (
        <NewConversationModal
          onSelect={handleNewChat}
          onClose={() => setShowNewChat(false)}
        />
      )}
    </div>
  );
}
