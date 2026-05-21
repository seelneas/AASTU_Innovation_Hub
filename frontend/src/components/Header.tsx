import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { useNotifications } from '@/context/NotificationContext';
import { Bell, Menu, User } from 'lucide-react';
import { InnovatorGuideChat, InnovatorGuideChatTrigger } from '@/components/InnovatorGuideChat';

export function Header({
  onMenuClick,
  onGuideOpen,
}: {
  onMenuClick: () => void;
  onGuideOpen?: () => void;
}) {
  const { user, isAuthenticated } = useAuth();
  const { unreadCount } = useNotifications();
  const navigate = useNavigate();
  const [guideOpen, setGuideOpen] = useState(false);
  const isInnovator = user?.role === 'innovator';

  if (!isAuthenticated) return null;

  return (
    <header className="fixed top-0 right-0 left-0 lg:left-[260px] h-16 bg-card border-b border-border z-30 flex items-center justify-between px-4 lg:px-6">
      <div className="flex items-center gap-3">
        <button onClick={onMenuClick} className="lg:hidden p-2 hover:bg-secondary rounded-lg">
          <Menu className="w-5 h-5" />
        </button>
        <span className="text-sm text-muted-foreground hidden sm:block">
          AASTU Innovation & Incubation Center
        </span>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={() => navigate('/notifications')}
          className="relative p-2 hover:bg-secondary rounded-lg transition-colors"
          aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
        >
          <Bell className="w-5 h-5 text-muted-foreground" />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] bg-primary text-primary-foreground text-[10px] font-bold rounded-full flex items-center justify-center px-1 leading-none">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>

        <button
          onClick={() => navigate('/profile')}
          className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center hover:bg-primary/20 transition-colors"
          aria-label="Profile"
        >
          {user?.avatar ? (
            <img src={user.avatar} alt={user.name} className="w-9 h-9 rounded-full object-cover" />
          ) : (
            <User className="w-5 h-5 text-primary" />
          )}
        </button>

        {isInnovator && (
          <>
            <InnovatorGuideChatTrigger
              onClick={() => {
                onGuideOpen?.();
                setGuideOpen(true);
              }}
              active={guideOpen}
            />
            <InnovatorGuideChat open={guideOpen} onClose={() => setGuideOpen(false)} />
          </>
        )}
      </div>
    </header>
  );
}
