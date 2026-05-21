import { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bot, X, Send, Loader2, AlertCircle, Sparkles, ExternalLink,
  History, MessageSquarePlus, Trash2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';
import { aiService } from '@/services/aiService';
import { GuideChatMessage } from '@/components/GuideChatMessage';
import {
  hasInnovatorGuideConsent,
  setInnovatorGuideConsent,
  INNOVATOR_GUIDE_TERMS_PATH,
} from '@/lib/innovatorGuideConsent';
import {
  type GuideChatMessage as ChatMessage,
  type SavedGuideConversation,
  type ActiveGuideState,
  persistActiveConversation,
  resolveActiveGuideState,
  startNewGuideConversation,
  activateHistoryConversation,
  loadHistory,
  deleteHistoryConversation,
} from '@/lib/guideChatStorage';

interface Props {
  open: boolean;
  onClose: () => void;
}

export function InnovatorGuideChat({ open, onClose }: Props) {
  const { user } = useAuth();
  const userId = user?.id;
  const [consented, setConsented] = useState(hasInnovatorGuideConsent);
  const [agreed, setAgreed] = useState(false);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [savedHistory, setSavedHistory] = useState<SavedGuideConversation[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const hydratedUserRef = useRef<string | null>(null);

  const applyActiveState = useCallback((state: ActiveGuideState) => {
    setActiveConvId(state.id);
    setMessages(state.messages);
  }, []);

  const refreshHistoryList = useCallback(() => {
    if (userId) setSavedHistory(loadHistory(userId));
  }, [userId]);

  useEffect(() => {
    if (!userId) {
      hydratedUserRef.current = null;
      return;
    }
    if (!hasInnovatorGuideConsent()) return;
    if (hydratedUserRef.current === userId) return;
    hydratedUserRef.current = userId;
    setConsented(true);
    applyActiveState(resolveActiveGuideState(userId));
    refreshHistoryList();
  }, [userId, applyActiveState, refreshHistoryList]);

  const getCurrentState = useCallback((): ActiveGuideState | null => {
    if (!activeConvId) return null;
    return {
      id: activeConvId,
      messages,
      updatedAt: new Date().toISOString(),
    };
  }, [activeConvId, messages]);

  useEffect(() => {
    if (!userId || !consented || !activeConvId || messages.length === 0) return;
    persistActiveConversation(userId, {
      id: activeConvId,
      messages,
      updatedAt: new Date().toISOString(),
    });
  }, [userId, consented, activeConvId, messages]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  const handleStart = () => {
    if (!agreed || !userId) return;
    setInnovatorGuideConsent();
    setConsented(true);
    applyActiveState(resolveActiveGuideState(userId));
    refreshHistoryList();
    setError('');
  };

  const handleNewChat = () => {
    if (!userId) return;
    applyActiveState(startNewGuideConversation(userId, getCurrentState()));
    refreshHistoryList();
    setHistoryOpen(false);
    setError('');
  };

  const handleRestoreHistory = (conversationId: string) => {
    if (!userId) return;
    const state = activateHistoryConversation(userId, conversationId, getCurrentState());
    if (state) {
      applyActiveState(state);
      refreshHistoryList();
    }
    setHistoryOpen(false);
    setError('');
  };

  const handleDeleteHistory = (conversationId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!userId) return;
    deleteHistoryConversation(userId, conversationId);
    if (conversationId === activeConvId) {
      applyActiveState(startNewGuideConversation(userId, null));
    }
    refreshHistoryList();
  };

  const sendMessage = useCallback(async () => {
    const text = input.trim();
    if (!text || loading || !consented) return;

    const userMsg: ChatMessage = { role: 'user', content: text };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);
    setError('');

    try {
      const historyForApi = messages.map((m) => ({ role: m.role, content: m.content }));
      const reply = await aiService.guideChat(text, historyForApi);
      setMessages((prev) => [...prev, { role: 'assistant', content: reply }]);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message || 'Could not reach the assistant. Try again in a moment.';
      setError(msg);
      setMessages((prev) => prev.slice(0, -1));
      setInput(text);
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  }, [input, loading, consented, messages]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          <motion.button
            type="button"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed top-16 left-0 right-0 bottom-0 z-[44] bg-black/45 backdrop-blur-sm"
            aria-label="Close assistant"
            onClick={onClose}
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            className="fixed top-16 right-0 bottom-0 z-[45] w-full max-w-md bg-card border-l border-border shadow-2xl flex flex-col"
            role="dialog"
            aria-labelledby="innovator-guide-title"
            aria-modal="true"
          >
            <header className="flex items-center gap-2 px-3 py-2.5 border-b border-border bg-card shrink-0">
              {consented && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      refreshHistoryList();
                      setHistoryOpen((v) => !v);
                    }}
                    className={cn(
                      'p-2 rounded-lg transition-colors',
                      historyOpen ? 'bg-primary/15 text-primary' : 'hover:bg-secondary text-muted-foreground'
                    )}
                    aria-label="Chat history"
                    title="Past chats (saved when you log out)"
                  >
                    <History className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNewChat}
                    className="p-2 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
                    aria-label="New chat"
                    title="Start a new conversation"
                  >
                    <MessageSquarePlus className="w-5 h-5" />
                  </button>
                </>
              )}
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                  <Bot className="w-4 h-4 text-primary" />
                </div>
                <div className="min-w-0">
                  <h2 id="innovator-guide-title" className="text-sm font-bold text-foreground truncate">
                    Innovation Guide
                  </h2>
                  <p className="text-[10px] text-muted-foreground truncate">Program help & your next steps</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-lg hover:bg-secondary text-muted-foreground shrink-0"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </header>

            {consented && historyOpen && (
              <div className="shrink-0 border-b border-border bg-secondary/20 max-h-48 overflow-y-auto">
                <p className="px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  Past chats
                </p>
                {savedHistory.length === 0 ? (
                  <p className="px-4 pb-3 text-xs text-muted-foreground">
                    Past chats appear here after you send messages. Use <strong>New chat</strong> to start another thread.
                  </p>
                ) : (
                  <ul className="pb-2">
                    {savedHistory.map((h) => {
                      const isActive = h.id === activeConvId;
                      return (
                      <li
                        key={h.id}
                        className={cn(
                          'flex items-center gap-1 px-2 transition-colors',
                          isActive ? 'bg-primary/10' : 'hover:bg-secondary/60'
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => handleRestoreHistory(h.id)}
                          className="flex-1 min-w-0 text-left px-2 py-2.5"
                        >
                          <span className={cn(
                            'block text-sm font-medium truncate',
                            isActive ? 'text-primary' : 'text-foreground'
                          )}>
                            {h.title}
                            {isActive && (
                              <span className="ml-1.5 text-[10px] font-bold uppercase text-primary">Current</span>
                            )}
                          </span>
                          <span className="block text-[10px] text-muted-foreground">
                            {new Date(h.updatedAt).toLocaleString()}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleDeleteHistory(h.id, e)}
                          className="p-2 rounded-md hover:bg-red-500/10 text-muted-foreground hover:text-red-600 shrink-0"
                          aria-label="Delete conversation"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    );
                    })}
                  </ul>
                )}
              </div>
            )}

            {!consented ? (
              <div className="flex-1 overflow-y-auto p-5 space-y-5">
                <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4">
                  <div className="flex items-start gap-3">
                    <Sparkles className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                    <div className="text-sm text-foreground space-y-2">
                      <p className="font-semibold">Before you start</p>
                      <p className="text-muted-foreground leading-relaxed">
                        This assistant uses AI to answer questions about the AASTU Innovation Hub program and
                        to review <strong>your own</strong> application data (status, proposal text, reviewer
                        feedback, and startup stage) so it can suggest improvements and next steps.
                      </p>
                    </div>
                  </div>
                </div>

                <ul className="text-xs text-muted-foreground space-y-2 list-disc pl-5">
                  <li>Responses are guidance only—not official approvals or decisions.</li>
                  <li>Your messages and application context are sent to our AI service for this session.</li>
                  <li>Chats with messages are saved automatically; <strong>New chat</strong> keeps your current one in history.</li>
                </ul>

                <Link
                  to={INNOVATOR_GUIDE_TERMS_PATH}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
                >
                  Read AI Assistant terms in Terms of Service
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>

                <label className="flex items-start gap-3 cursor-pointer rounded-xl border border-border p-4 hover:bg-secondary/30 transition-colors">
                  <input
                    type="checkbox"
                    checked={agreed}
                    onChange={(e) => setAgreed(e.target.checked)}
                    className="mt-1 rounded border-border text-primary focus:ring-primary"
                  />
                  <span className="text-sm text-foreground leading-relaxed">
                    I have read the{' '}
                    <Link
                      to={INNOVATOR_GUIDE_TERMS_PATH}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary font-medium hover:underline"
                      onClick={(e) => e.stopPropagation()}
                    >
                      AI Assistant terms
                    </Link>{' '}
                    and consent to the assistant accessing my application information for personalized guidance.
                  </span>
                </label>

                <button
                  type="button"
                  disabled={!agreed}
                  onClick={handleStart}
                  className={cn(
                    'w-full py-3 rounded-xl font-bold text-sm transition-all',
                    agreed
                      ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/20 hover:opacity-95'
                      : 'bg-secondary text-muted-foreground cursor-not-allowed'
                  )}
                >
                  Start chatting
                </button>
              </div>
            ) : (
              <>
                <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4">
                  {messages.map((m, i) => (
                    <div
                      key={i}
                      className={cn('flex', m.role === 'user' ? 'justify-end' : 'justify-start')}
                    >
                      <div
                        className={cn(
                          'max-w-[88%] rounded-2xl px-4 py-2.5',
                          m.role === 'user'
                            ? 'bg-primary text-primary-foreground rounded-br-md'
                            : 'bg-secondary/60 text-foreground border border-border rounded-bl-md'
                        )}
                      >
                        <GuideChatMessage content={m.content} variant={m.role} />
                      </div>
                    </div>
                  ))}
                  {loading && (
                    <div className="flex justify-start">
                      <div className="rounded-2xl rounded-bl-md px-4 py-3 bg-secondary/60 border border-border flex items-center gap-2 text-sm text-muted-foreground">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Thinking…
                      </div>
                    </div>
                  )}
                </div>

                {error && (
                  <div className="mx-4 mb-2 flex items-start gap-2 text-xs text-red-600 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 rounded-lg px-3 py-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    {error}
                  </div>
                )}

                <div className="shrink-0 p-4 border-t border-border bg-card space-y-2">
                  <div className="flex gap-2 items-end">
                    <textarea
                      ref={inputRef}
                      rows={2}
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          void sendMessage();
                        }
                      }}
                      placeholder="Ask about the program, your application, or where to go…"
                      disabled={loading}
                      className="flex-1 resize-none rounded-xl border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-60"
                    />
                    <button
                      type="button"
                      onClick={() => void sendMessage()}
                      disabled={loading || !input.trim()}
                      className="p-3 rounded-xl bg-primary text-primary-foreground disabled:opacity-40 hover:opacity-95 transition-opacity shrink-0"
                      aria-label="Send message"
                    >
                      <Send className="w-5 h-5" />
                    </button>
                  </div>
                  <p className="text-[10px] text-center text-muted-foreground">
                    AI guidance only · Chats sync to history as you go
                  </p>
                </div>
              </>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>,
    document.body
  );
}

export function InnovatorGuideChatTrigger({
  onClick,
  active,
}: {
  onClick: () => void;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'relative flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold transition-colors',
        active
          ? 'bg-primary/15 text-primary'
          : 'hover:bg-secondary text-muted-foreground hover:text-foreground'
      )}
      aria-label="Open Innovation Guide assistant"
      title="Innovation Guide"
    >
      <Bot className="w-5 h-5" />
      <span className="hidden sm:inline">Guide</span>
    </button>
  );
}
