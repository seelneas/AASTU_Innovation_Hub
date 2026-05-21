export type GuideChatMessage = { role: 'user' | 'assistant'; content: string };

export type SavedGuideConversation = {
  id: string;
  title: string;
  messages: GuideChatMessage[];
  updatedAt: string;
};

export type ActiveGuideState = {
  id: string;
  messages: GuideChatMessage[];
  updatedAt: string;
};

const AUTH_SESSION_KEY = 'aastu_guide_auth_session';
const MAX_HISTORY = 30;

const WELCOME_MESSAGE: GuideChatMessage = {
  role: 'assistant',
  content:
    "Hi! I'm your Innovation Hub guide. Ask me about the program, your application status, or **where to find things** in the dashboard—I can link you to the right page. What would you like to know?",
};

function activeKey(userId: string) {
  return `aastu_guide_active_${userId}`;
}

function historyKey(userId: string) {
  return `aastu_guide_history_${userId}`;
}

function sessionMarkerKey(userId: string) {
  return `aastu_guide_session_${userId}`;
}

export function buildWelcomeState(): ActiveGuideState {
  return {
    id: `conv_${Date.now()}`,
    messages: [WELCOME_MESSAGE],
    updatedAt: new Date().toISOString(),
  };
}

/** Call after successful login — starts a fresh guide session for this sign-in */
export function markGuideAuthSession(userId: string): string {
  const sessionId = `${userId}:${Date.now()}`;
  sessionStorage.setItem(AUTH_SESSION_KEY, sessionId);
  return sessionId;
}

export function syncGuideSessionFromStorage(userId: string): void {
  const stored = localStorage.getItem(sessionMarkerKey(userId));
  if (stored?.startsWith(`${userId}:`) && !sessionStorage.getItem(AUTH_SESSION_KEY)) {
    sessionStorage.setItem(AUTH_SESSION_KEY, stored);
  }
}

/** True only right after sign-in (new session id vs last stored for this user) */
export function consumeNewGuideLoginSession(userId: string): boolean {
  syncGuideSessionFromStorage(userId);
  const current = sessionStorage.getItem(AUTH_SESSION_KEY);
  if (!current || !current.startsWith(`${userId}:`)) {
    return false;
  }
  const prev = localStorage.getItem(sessionMarkerKey(userId));
  const isNew = prev !== current;
  if (isNew) {
    localStorage.setItem(sessionMarkerKey(userId), current);
  }
  return isNew;
}

export function clearGuideAuthSession(): void {
  sessionStorage.removeItem(AUTH_SESSION_KEY);
}

function hasUserMessages(messages: GuideChatMessage[]): boolean {
  return messages.some((m) => m.role === 'user');
}

function conversationTitle(messages: GuideChatMessage[]): string {
  const firstUser = messages.find((m) => m.role === 'user');
  if (firstUser?.content) {
    const t = firstUser.content.trim();
    return t.length > 48 ? `${t.slice(0, 48)}…` : t;
  }
  return 'Conversation';
}

export function loadActiveState(userId: string): ActiveGuideState | null {
  try {
    const raw = localStorage.getItem(activeKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActiveGuideState | GuideChatMessage[];
    if (Array.isArray(parsed)) {
      return {
        id: `conv_${Date.now()}`,
        messages: parsed.length > 0 ? parsed : [WELCOME_MESSAGE],
        updatedAt: new Date().toISOString(),
      };
    }
    if (parsed?.id && Array.isArray(parsed.messages) && parsed.messages.length > 0) {
      return parsed as ActiveGuideState;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveActiveState(userId: string, state: ActiveGuideState): void {
  try {
    localStorage.setItem(activeKey(userId), JSON.stringify(state));
  } catch {
    /* quota */
  }
}

function stateToHistoryEntry(state: ActiveGuideState): SavedGuideConversation {
  return {
    id: state.id,
    title: conversationTitle(state.messages),
    messages: state.messages,
    updatedAt: state.updatedAt,
  };
}

/** Save active thread and keep history list in sync (ChatGPT-style sidebar) */
export function persistActiveConversation(userId: string, state: ActiveGuideState): void {
  saveActiveState(userId, state);
  if (hasUserMessages(state.messages)) {
    upsertHistoryEntry(userId, stateToHistoryEntry(state));
  }
}

export function clearActiveState(userId: string): void {
  localStorage.removeItem(activeKey(userId));
}

export function loadHistory(userId: string): SavedGuideConversation[] {
  try {
    const raw = localStorage.getItem(historyKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedGuideConversation[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveHistory(userId: string, items: SavedGuideConversation[]): void {
  try {
    localStorage.setItem(historyKey(userId), JSON.stringify(items.slice(0, MAX_HISTORY)));
  } catch {
    /* quota */
  }
}

/** Upsert by id — prevents duplicate history rows for the same conversation */
function upsertHistoryEntry(userId: string, entry: SavedGuideConversation): void {
  const list = loadHistory(userId);
  const idx = list.findIndex((h) => h.id === entry.id);
  const next = { ...entry, updatedAt: new Date().toISOString() };
  if (idx >= 0) {
    list[idx] = next;
  } else {
    list.unshift(next);
  }
  saveHistory(userId, list);
}

/** On logout: ensure active chat is in history, then clear active slot */
export function archiveGuideChatOnLogout(userId: string): void {
  const active = loadActiveState(userId);
  if (active && hasUserMessages(active.messages)) {
    upsertHistoryEntry(userId, stateToHistoryEntry(active));
  }
  clearActiveState(userId);
}

/** Load initial active thread after login / page load */
export function resolveActiveGuideState(userId: string): ActiveGuideState {
  if (consumeNewGuideLoginSession(userId)) {
    const fresh = buildWelcomeState();
    saveActiveState(userId, fresh);
    return fresh;
  }
  const existing = loadActiveState(userId);
  if (existing) return existing;
  const fresh = buildWelcomeState();
  saveActiveState(userId, fresh);
  return fresh;
}

function saveCurrentToHistory(userId: string, current: ActiveGuideState | null | undefined): void {
  if (current && hasUserMessages(current.messages)) {
    upsertHistoryEntry(userId, stateToHistoryEntry(current));
  }
}

/** New chat: save current conversation to history, then start a fresh thread */
export function startNewGuideConversation(
  userId: string,
  current: ActiveGuideState | null | undefined
): ActiveGuideState {
  saveCurrentToHistory(userId, current);
  const fresh = buildWelcomeState();
  saveActiveState(userId, fresh);
  return fresh;
}

/** Switch to a history thread — stays in history; current chat is saved first */
export function activateHistoryConversation(
  userId: string,
  conversationId: string,
  current: ActiveGuideState | null | undefined
): ActiveGuideState | null {
  if (current?.id === conversationId) {
    return current;
  }

  saveCurrentToHistory(userId, current);

  const found = loadHistory(userId).find((h) => h.id === conversationId);
  if (!found) return null;

  const active: ActiveGuideState = {
    id: found.id,
    messages: found.messages,
    updatedAt: found.updatedAt,
  };
  saveActiveState(userId, active);
  return active;
}

export function deleteHistoryConversation(userId: string, conversationId: string): void {
  saveHistory(
    userId,
    loadHistory(userId).filter((h) => h.id !== conversationId)
  );
}
