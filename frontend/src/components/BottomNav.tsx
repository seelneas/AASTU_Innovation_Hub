import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import {
  LayoutDashboard, UserCheck, Users, Briefcase, BarChart3,
  Crown, MoreHorizontal, Building2, Handshake
} from 'lucide-react';
import { cn } from '@/lib/utils';

const bottomNavItems: Record<string, { label: string; path: string; icon: React.ElementType }[]> = {
  innovator: [
    { label: 'Home', path: '/dashboard/innovator', icon: LayoutDashboard },
    { label: 'Startup', path: '/dashboard/innovator?tab=startup', icon: UserCheck },
    { label: 'Incubation', path: '/dashboard/innovator?tab=incubation', icon: Briefcase },
    { label: 'More', path: '/profile', icon: MoreHorizontal },
  ],
  mentor: [
    { label: 'Home', path: '/dashboard/mentor', icon: LayoutDashboard },
    { label: 'Assess', path: '/dashboard/mentor?tab=assessments', icon: UserCheck },
    { label: 'Startups', path: '/dashboard/mentor?tab=startups', icon: Users },
    { label: 'More', path: '/profile', icon: MoreHorizontal },
  ],
  coordinator: [
    { label: 'Home', path: '/dashboard/coordinator', icon: LayoutDashboard },
    { label: 'Pipeline', path: '/dashboard/coordinator?tab=pipeline', icon: BarChart3 },
    { label: 'Compete', path: '/dashboard/coordinator?tab=competitions', icon: Crown },
    { label: 'More', path: '/profile', icon: MoreHorizontal },
  ],
  advisor: [
    { label: 'Home', path: '/dashboard/advisor', icon: LayoutDashboard },
    { label: 'Startups', path: '/dashboard/advisor?tab=startups', icon: Users },
    { label: 'Reviews', path: '/dashboard/advisor?tab=reviews', icon: UserCheck },
    { label: 'More', path: '/profile', icon: MoreHorizontal },
  ],
  uil: [
    { label: 'Home', path: '/dashboard/uil', icon: LayoutDashboard },
    { label: 'Budgets', path: '/dashboard/uil?tab=budgets', icon: Briefcase },
    { label: 'Partners', path: '/dashboard/uil?tab=partners', icon: Users },
    { label: 'More', path: '/profile', icon: MoreHorizontal },
  ],
  vp: [
    { label: 'Home', path: '/dashboard/vp', icon: LayoutDashboard },
    { label: 'Metrics', path: '/dashboard/vp?tab=metrics', icon: BarChart3 },
    { label: 'Budgets', path: '/dashboard/vp?tab=budgets', icon: Briefcase },
    { label: 'More', path: '/profile', icon: MoreHorizontal },
  ],
  president: [
    { label: 'Home', path: '/dashboard/president', icon: LayoutDashboard },
    { label: 'Impact', path: '/dashboard/president?tab=impact', icon: BarChart3 },
    { label: 'Stories', path: '/dashboard/president?tab=stories', icon: Users },
    { label: 'More', path: '/profile', icon: MoreHorizontal },
  ],
  investor: [
    { label: 'Home',      path: '/dashboard/investor',               icon: LayoutDashboard },
    { label: 'Browse',    path: '/dashboard/investor?tab=browse',    icon: Building2 },
    { label: 'Interests', path: '/dashboard/investor?tab=interests', icon: Handshake },
    { label: 'More',      path: '/profile',                          icon: MoreHorizontal },
  ],
};

export function BottomNav() {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return null;

  const items = bottomNavItems[user.role] || [];

  return (
    <nav className="lg:hidden fixed bottom-0 left-0 right-0 h-16 bg-card border-t border-border z-40 flex items-center justify-around px-2">
      {items.map((item) => {
        const isActive = location.pathname === item.path.split('?')[0];
        return (
          <NavLink
            key={item.path}
            to={item.path}
            className={cn(
              'flex flex-col items-center gap-0.5 px-3 py-1 rounded-lg transition-colors',
              isActive ? 'text-primary' : 'text-muted-foreground'
            )}
          >
            <item.icon className={cn('w-5 h-5', isActive && 'text-primary')} />
            <span className="text-[10px] font-medium">{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}
