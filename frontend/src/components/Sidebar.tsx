import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import {
  GraduationCap, Users, LayoutDashboard, UserCheck, Briefcase,
  BarChart3, Crown, ChevronLeft, ChevronRight, Menu, X,
  Bell, Settings, User, LogOut, FileEdit
} from 'lucide-react';
import { cn } from '@/lib/utils';

const roleNavItems: Record<string, { label: string; path: string; icon: React.ElementType }[]> = {
  innovator: [
    { label: 'Dashboard', path: '/dashboard/innovator', icon: LayoutDashboard },
    { label: 'Apply', path: '/dashboard/innovator/apply', icon: FileEdit },
    { label: 'My Startup', path: '/dashboard/innovator?tab=startup', icon: GraduationCap },
    { label: 'Documents', path: '/dashboard/innovator?tab=documents', icon: Briefcase },
    { label: 'Notifications', path: '/notifications', icon: Bell },
  ],
  mentor: [
    { label: 'Dashboard', path: '/dashboard/mentor', icon: LayoutDashboard },
    { label: 'Assessments', path: '/dashboard/mentor?tab=assessments', icon: UserCheck },
    { label: 'Startups', path: '/dashboard/mentor?tab=startups', icon: Users },
    { label: 'Calendar', path: '/dashboard/mentor?tab=calendar', icon: Briefcase },
    { label: 'Notifications', path: '/notifications', icon: Bell },
  ],
  coordinator: [
    { label: 'Dashboard', path: '/dashboard/coordinator', icon: LayoutDashboard },
    { label: 'Pipeline', path: '/dashboard/coordinator?tab=pipeline', icon: BarChart3 },
    { label: 'Competitions', path: '/dashboard/coordinator?tab=competitions', icon: Crown },
    { label: 'Proposals', path: '/dashboard/coordinator?tab=proposals', icon: Briefcase },
    { label: 'Advisors', path: '/dashboard/coordinator?tab=advisors', icon: UserCheck },
    { label: 'Notifications', path: '/notifications', icon: Bell },
  ],
  advisor: [
    { label: 'Dashboard', path: '/dashboard/advisor', icon: LayoutDashboard },
    { label: 'Startups', path: '/dashboard/advisor?tab=startups', icon: Users },
    { label: 'Proposals', path: '/dashboard/advisor?tab=proposals', icon: Briefcase },
    { label: 'Reviews', path: '/dashboard/advisor?tab=reviews', icon: UserCheck },
    { label: 'Calendar', path: '/dashboard/advisor?tab=calendar', icon: Briefcase },
    { label: 'Notifications', path: '/notifications', icon: Bell },
  ],
  uil: [
    { label: 'Dashboard', path: '/dashboard/uil', icon: LayoutDashboard },
    { label: 'Budgets', path: '/dashboard/uil?tab=budgets', icon: BarChart3 },
    { label: 'Partners', path: '/dashboard/uil?tab=partners', icon: Users },
    { label: 'Introductions', path: '/dashboard/uil?tab=introductions', icon: Briefcase },
    { label: 'Notifications', path: '/notifications', icon: Bell },
  ],
  vp: [
    { label: 'Dashboard', path: '/dashboard/vp', icon: LayoutDashboard },
    { label: 'Metrics', path: '/dashboard/vp?tab=metrics', icon: BarChart3 },
    { label: 'Budgets', path: '/dashboard/vp?tab=budgets', icon: Briefcase },
    { label: 'Profit Share', path: '/dashboard/vp?tab=profit', icon: Crown },
    { label: 'Notifications', path: '/notifications', icon: Bell },
  ],
  president: [
    { label: 'Dashboard', path: '/dashboard/president', icon: LayoutDashboard },
    { label: 'Impact', path: '/dashboard/president?tab=impact', icon: BarChart3 },
    { label: 'Performance', path: '/dashboard/president?tab=performance', icon: Crown },
    { label: 'Stories', path: '/dashboard/president?tab=stories', icon: Users },
    { label: 'Notifications', path: '/notifications', icon: Bell },
  ]
};

const roleLabels: Record<string, string> = {
  innovator: 'Innovator', mentor: 'Mentor', coordinator: 'Coordinator',
  advisor: 'Advisor', uil: 'UIL Manager', vp: 'VP Academic', president: 'President'
};

const roleColors: Record<string, string> = {
  innovator: 'bg-blue-100 text-blue-700',
  mentor: 'bg-amber-100 text-amber-700',
  coordinator: 'bg-primary/10 text-primary',
  advisor: 'bg-purple-100 text-purple-700',
  uil: 'bg-orange-100 text-orange-700',
  vp: 'bg-red-100 text-red-700',
  president: 'bg-indigo-100 text-indigo-700'
};

export function Sidebar({ mobileOpen, onMobileClose }: { mobileOpen: boolean; onMobileClose: () => void }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);

  if (!user) return null;

  const navItems = roleNavItems[user.role] || [];

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* User Card */}
      <div className="p-4 border-b border-border">
        <div className={cn('flex items-center gap-3', collapsed && 'justify-center')}>
          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
            {user.avatar ? (
              <img src={user.avatar} alt={user.name} className="w-10 h-10 rounded-full object-cover" />
            ) : (
              <User className="w-5 h-5 text-primary" />
            )}
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground truncate">{user.name}</p>
              <span className={cn('inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold mt-0.5', roleColors[user.role])}>
                {roleLabels[user.role]}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
        {navItems.map((item) => {
          // Compare full path including query params for accurate matching
          const [itemPath, itemSearch] = item.path.split('?');
          const currentPath = location.pathname;
          const currentSearch = location.search;
          
          let isActive = false;
          if (itemSearch) {
            // Items with query params: match both pathname AND search
            isActive = currentPath === itemPath && currentSearch === `?${itemSearch}`;
          } else {
            // Items without query params (like Dashboard): match pathname exactly AND no query string
            isActive = currentPath === itemPath && !currentSearch;
          }
          
          return (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={onMobileClose}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200',
                isActive
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:bg-primary/10 hover:text-primary',
                collapsed && 'justify-center px-2'
              )}
            >
              <item.icon className={cn('w-5 h-5 flex-shrink-0', isActive && 'text-primary-foreground')} />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </NavLink>
          );
        })}
      </nav>

      {/* Bottom Actions */}
      <div className="p-3 border-t border-border space-y-1">
        <NavLink
          to="/profile"
          onClick={onMobileClose}
          className={cn(
            'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-muted-foreground hover:bg-primary/10 hover:text-primary transition-all',
            collapsed && 'justify-center'
          )}
        >
          <User className="w-5 h-5" />
          {!collapsed && <span>Profile</span>}
        </NavLink>
        <NavLink
          to="/settings"
          onClick={onMobileClose}
          className={cn(
            'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-muted-foreground hover:bg-primary/10 hover:text-primary transition-all',
            collapsed && 'justify-center'
          )}
        >
          <Settings className="w-5 h-5" />
          {!collapsed && <span>Settings</span>}
        </NavLink>
        <button
          onClick={logout}
          className={cn(
            'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-muted-foreground hover:bg-red-50 hover:text-red-600 transition-all',
            collapsed && 'justify-center'
          )}
        >
          <LogOut className="w-5 h-5" />
          {!collapsed && <span>Logout</span>}
        </button>
      </div>

      {/* Collapse Toggle (Desktop only) */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="hidden lg:flex absolute -right-3 top-20 w-6 h-6 bg-card border border-border rounded-full items-center justify-center shadow-sm hover:shadow-md transition-shadow"
      >
        {collapsed ? <ChevronRight className="w-3 h-3" /> : <ChevronLeft className="w-3 h-3" />}
      </button>
    </div>
  );

  return (
    <>
      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={onMobileClose} />
      )}
      {/* Mobile sidebar */}
      <aside className={cn(
        'fixed top-0 left-0 z-50 h-full bg-card border-r border-border shadow-lg transition-transform duration-300 lg:hidden',
        mobileOpen ? 'translate-x-0' : '-translate-x-full',
        'w-[260px]'
      )}>
        <div className="flex items-center justify-between p-4 border-b border-border">
          <span className="font-bold text-primary">AASTU IIC</span>
          <button onClick={onMobileClose}><X className="w-5 h-5" /></button>
        </div>
        {sidebarContent}
      </aside>
      {/* Desktop sidebar */}
      <aside className={cn(
        'hidden lg:flex fixed top-0 left-0 h-full bg-card border-r border-border flex-col transition-all duration-300',
        collapsed ? 'w-[70px]' : 'w-[260px]'
      )}>
        <div className={cn('flex items-center h-16 px-4 border-b border-border', collapsed && 'justify-center px-2')}>
          {!collapsed ? (
            <span className="font-bold text-lg text-primary">AASTU IIC</span>
          ) : (
            <span className="font-bold text-sm text-primary">IIC</span>
          )}
        </div>
        {sidebarContent}
      </aside>
    </>
  );
}
