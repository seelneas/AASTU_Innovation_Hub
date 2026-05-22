import { useState, useRef, useEffect, useCallback } from 'react';
import { Send } from 'lucide-react';
import { useSocket } from '@/context/SocketContext';
import { cn } from '@/lib/utils';

interface Props {
  conversationId: string;
  onOptimisticMessage: (body: string) => void;
}

const TYPING_DEBOUNCE_MS = 1500;

export function MessageComposer({ conversationId, onOptimisticMessage }: Props) {
  const { socket } = useSocket();
  const [body, setBody] = useState('');
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingRef = useRef(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const stopTyping = useCallback(() => {
    if (isTypingRef.current && socket) {
      socket.emit('chat:typing', { conversationId, isTyping: false });
      isTypingRef.current = false;
    }
  }, [socket, conversationId]);

  // Clear typing indicator when conversation changes
  useEffect(() => {
    stopTyping();
    setBody('');
  }, [conversationId, stopTyping]);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setBody(e.target.value);

    // Auto-resize
    const el = textareaRef.current;
    if (el) {
      el.style.height = 'auto';
      el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
    }

    // Typing indicator
    if (socket && !isTypingRef.current) {
      socket.emit('chat:typing', { conversationId, isTyping: true });
      isTypingRef.current = true;
    }
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(stopTyping, TYPING_DEBOUNCE_MS);
  };

  const handleSend = useCallback(() => {
    const trimmed = body.trim();
    if (!trimmed || !socket) return;

    onOptimisticMessage(trimmed);
    socket.emit('chat:send', { conversationId, body: trimmed });
    setBody('');
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
    stopTyping();
  }, [body, socket, conversationId, onOptimisticMessage, stopTyping]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="shrink-0 border-t border-border px-4 py-3 bg-card">
      <div className="flex items-end gap-2">
        <textarea
          ref={textareaRef}
          rows={1}
          value={body}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          placeholder="Type a message… (Enter to send, Shift+Enter for new line)"
          className={cn(
            'flex-1 resize-none rounded-lg bg-secondary/60 px-3 py-2 text-sm outline-none',
            'placeholder:text-muted-foreground focus:ring-1 focus:ring-primary transition-all',
            'max-h-[120px] overflow-y-auto'
          )}
        />
        <button
          onClick={handleSend}
          disabled={!body.trim()}
          className={cn(
            'shrink-0 w-9 h-9 rounded-lg flex items-center justify-center transition-colors',
            body.trim()
              ? 'bg-primary text-primary-foreground hover:bg-primary/90'
              : 'bg-secondary text-muted-foreground cursor-not-allowed'
          )}
        >
          <Send className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
