import { useState, useEffect, useCallback } from 'react';
import { Search, X, MessageSquare } from 'lucide-react';
import { messageService, type EligibleUser } from '@/services/messageService';
import { cn } from '@/lib/utils';

const ROLE_LABELS: Record<string, string> = {
  STU: 'Innovator', MTR: 'Mentor', CRD: 'Coordinator',
  ADV: 'Advisor', UIL: 'UIL Partner', VP: 'VP Academic',
  PRES: 'President', SADMIN: 'Admin',
};

interface Props {
  onSelect: (userId: string) => void;
  onClose: () => void;
}

export function NewConversationModal({ onSelect, onClose }: Props) {
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState<EligibleUser[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchUsers = useCallback(async (search?: string) => {
    setLoading(true);
    try {
      const data = await messageService.getEligibleUsers(search);
      setUsers(data);
    } catch {
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  useEffect(() => {
    const t = setTimeout(() => fetchUsers(query || undefined), 300);
    return () => clearTimeout(t);
  }, [query, fetchUsers]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-card border border-border rounded-xl shadow-xl w-full max-w-md mx-4 flex flex-col max-h-[70vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border shrink-0">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-primary" />
            <span className="font-semibold text-sm">New Message</span>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-secondary transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search */}
        <div className="px-4 py-2 border-b border-border shrink-0">
          <div className="flex items-center gap-2 bg-secondary/50 rounded-lg px-3 py-1.5">
            <Search className="w-4 h-4 text-muted-foreground shrink-0" />
            <input
              autoFocus
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search by name…"
              className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>
        </div>

        {/* User list */}
        <div className="flex-1 overflow-y-auto py-1">
          {loading && (
            <div className="flex justify-center py-6">
              <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          )}
          {!loading && users.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-6">
              No contacts found{query ? ` for "${query}"` : ''}.
            </p>
          )}
          {!loading && users.map(u => (
            <button
              key={u.id}
              onClick={() => onSelect(u.id)}
              className={cn(
                'w-full flex items-center gap-3 px-4 py-2.5 hover:bg-secondary/60 transition-colors text-left'
              )}
            >
              <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0 text-primary font-semibold text-sm">
                {u.full_name.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium truncate">{u.full_name}</p>
                <p className="text-[11px] text-muted-foreground">{ROLE_LABELS[u.role] ?? u.role}</p>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
