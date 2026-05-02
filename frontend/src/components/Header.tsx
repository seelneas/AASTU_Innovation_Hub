import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { Bell, ChevronDown, Menu, ShieldCheck, User } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { UserRole } from '@/types';

const roles: { value: UserRole; label: string }[] = [
  { value: 'innovator', label: 'Innovator' },
  { value: 'mentor', label: 'Mentor' },
  { value: 'coordinator', label: 'Coordinator' },
  { value: 'advisor', label: 'Advisor' },
  { value: 'uil', label: 'UIL' },
  { value: 'vp', label: 'VP' },
  { value: 'president', label: 'President' },
];

export function Header({ onMenuClick }: { onMenuClick: () => void }) {
  const { user, switchRole, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [roleOpen, setRoleOpen] = useState(false);

  if (!isAuthenticated) return null;

  const handleRoleSwitch = (role: UserRole) => {
    switchRole(role);
    setRoleOpen(false);
    navigate(`/dashboard/${role}`);
  };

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

      <div className="flex items-center gap-3">
        {/* Role Switcher */}
        <div className="relative">
          <button
            onClick={() => setRoleOpen(!roleOpen)}
            className="flex items-center gap-2 px-3 py-1.5 bg-primary/10 rounded-lg text-sm font-medium text-primary hover:bg-primary/20 transition-colors"
          >
            <ShieldCheck className="w-4 h-4" />
            <span className="hidden sm:inline">View as: {user?.role ? user.role.charAt(0).toUpperCase() + user.role.slice(1) : 'Innovator'}</span>
            <ChevronDown className="w-3 h-3" />
          </button>
          {roleOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setRoleOpen(false)} />
              <div className="absolute right-0 top-full mt-1 w-48 bg-card rounded-lg shadow-modal border border-border z-50 overflow-hidden">
                {roles.map(role => (
                  <button
                    key={role.value}
                    onClick={() => handleRoleSwitch(role.value)}
                    className={cn(
                      'w-full text-left px-4 py-2.5 text-sm hover:bg-primary/10 transition-colors',
                      user?.role === role.value && 'bg-primary/10 font-semibold text-primary'
                    )}
                  >
                    {role.label}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Notifications */}
        <button
          onClick={() => navigate('/notifications')}
          className="relative p-2 hover:bg-secondary rounded-lg transition-colors"
        >
          <Bell className="w-5 h-5 text-muted-foreground" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-primary rounded-full" />
        </button>

        {/* User Avatar */}
        <button
          onClick={() => navigate('/profile')}
          className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center hover:bg-primary/20 transition-colors"
        >
          {user?.avatar ? (
            <img src={user.avatar} alt={user.name} className="w-9 h-9 rounded-full object-cover" />
          ) : (
            <User className="w-5 h-5 text-primary" />
          )}
        </button>
      </div>
    </header>
  );
}
