import { useState, useEffect } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { applicationService } from "@/services/applicationService";
import { getMentorActionSummary } from "@/services/evaluationService";
import {
  GraduationCap,
  Users,
  LayoutDashboard,
  UserCheck,
  Briefcase,
  BarChart3,
  Crown,
  ChevronLeft,
  ChevronRight,
  X,
  Bell,
  Settings,
  User,
  LogOut,
  FileEdit,
  BookOpen,
  Calendar,
  Package,
  Star,
  Trophy,
  UserCircle,
  Link2,
  FileText,
  Building2,
  Handshake,
  MessageSquare,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useNotifications } from "@/context/NotificationContext";
import { useSocket } from "@/context/SocketContext";

// Nav item types
type LinkItem = {
  type?: never;
  label: string;
  path: string;
  icon: React.ElementType;
  urgent?: boolean;
  relatedTabs?: string[];
};
type DividerItem = { type: "divider"; label: string };
type GroupItem = {
  type: "group";
  label: string;
  icon: React.ElementType;
  children: LinkItem[];
};
type NavItem = LinkItem | DividerItem | GroupItem;

const roleNavItems: Record<string, NavItem[]> = {
  innovator: [
    { label: "Dashboard", path: "/dashboard/innovator", icon: LayoutDashboard },
    { label: "Apply", path: "/dashboard/innovator/apply", icon: FileEdit },
    {
      label: "My Startup",
      path: "/dashboard/innovator?tab=startup",
      icon: GraduationCap,
    },
    {
      label: "Competitions",
      path: "/dashboard/innovator?tab=competitions",
      icon: Crown,
    },
    {
      label: "Incubation",
      path: "/dashboard/innovator?tab=incubation",
      icon: FileText,
    },
    { label: "Advisors", path: "/dashboard/innovator/advisors", icon: Link2 },
    {
      label: "Events",
      path: "/dashboard/innovator?tab=events",
      icon: Calendar,
    },
    {
      label: "Opportunities",
      path: "/dashboard/innovator?tab=opportunities",
      icon: Star,
    },
    {
      label: "Resources",
      path: "/dashboard/innovator?tab=resources",
      icon: Package,
    },
    { label: "Messages", path: "/messages", icon: MessageSquare },
    { label: "Notifications", path: "/notifications", icon: Bell },
  ],

  mentor: [
    { label: "Dashboard", path: "/dashboard/mentor", icon: LayoutDashboard },
    {
      label: "Assessments",
      path: "/dashboard/mentor?tab=assessments",
      icon: UserCheck,
    },
    {
      label: "My Startups",
      path: "/dashboard/mentor?tab=startups",
      icon: Users,
    },
    { label: "Events", path: "/dashboard/mentor?tab=events", icon: Calendar },
    { label: "Opportunities", path: "/dashboard/mentor?tab=opportunities", icon: Star },
    {
      label: "Resource Listings",
      path: "/dashboard/mentor?tab=resource-listings",
      icon: Briefcase,
    },
    { label: "Messages", path: "/messages", icon: MessageSquare },
    { label: "Notifications", path: "/notifications", icon: Bell },
  ],

  // ── Coordinator — flat links (sub-tabs live inside each page) ─────────────
  coordinator: [
    {
      label: "Overview",
      path: "/dashboard/coordinator",
      icon: LayoutDashboard,
    },
    {
      label: "Startup Pipeline",
      path: "/dashboard/coordinator?tab=pipeline",
      icon: BarChart3,
      relatedTabs: ["pipeline", "window", "assignments"],
    },
    {
      label: "Evaluations",
      path: "/dashboard/coordinator?tab=eval-results",
      icon: Star,
      relatedTabs: ["eval-results", "evaluations", "rubrics"],
    },
    {
      label: "Events & Competitions",
      path: "/dashboard/coordinator?tab=events",
      icon: Calendar,
      relatedTabs: ["events", "competitions"],
    },
    {
      label: "Incubation & Grants",
      path: "/dashboard/coordinator?tab=grants",
      icon: Building2,
      relatedTabs: ["grants", "award-letters"],
    },
    {
      label: "Team & Users",
      path: "/dashboard/coordinator?tab=advisors",
      icon: Users,
      relatedTabs: ["advisors", "users"],
    },
    { label: "Messages", path: "/messages", icon: MessageSquare },
    { label: "Notifications", path: "/notifications", icon: Bell },
  ],

  advisor: [
    { label: "Dashboard", path: "/dashboard/advisor", icon: LayoutDashboard },
    {
      label: "Browse Projects",
      path: "/dashboard/advisor?tab=projects",
      icon: BookOpen,
    },
    {
      label: "My Startups",
      path: "/dashboard/advisor?tab=startups",
      icon: Users,
    },
    {
      label: "Resources",
      path: "/dashboard/advisor?tab=resources",
      icon: Package,
    },
    {
      label: "Document Reviews",
      path: "/dashboard/advisor?tab=reviews",
      icon: FileText,
    },
    { label: "Messages", path: "/messages", icon: MessageSquare },
    { label: "Notifications", path: "/notifications", icon: Bell },
  ],

  uil: [
    { label: "Dashboard", path: "/dashboard/uil", icon: LayoutDashboard },
    { label: "Budgets", path: "/dashboard/uil?tab=budgets", icon: BarChart3 },
    { label: "Partners", path: "/dashboard/uil?tab=partners", icon: Users },
    {
      label: "Introductions",
      path: "/dashboard/uil?tab=introductions",
      icon: Briefcase,
    },
    {
      label: "Investor Apps",
      path: "/dashboard/uil?tab=investor-applications",
      icon: Building2,
    },
    {
      label: "Agreements",
      path: "/dashboard/uil?tab=agreements",
      icon: FileText,
    },
    {
      label: "Award Letters",
      path: "/dashboard/uil?tab=award-letters",
      icon: Trophy,
    },
    { label: "Messages", path: "/messages", icon: MessageSquare },
    { label: "Notifications", path: "/notifications", icon: Bell },
  ],

  vp: [
    { label: "Dashboard", path: "/dashboard/vp", icon: LayoutDashboard },
    { label: "Metrics", path: "/dashboard/vp?tab=metrics", icon: BarChart3 },
    { label: "Budgets", path: "/dashboard/vp?tab=budgets", icon: Briefcase },
    {
      label: "Agreements",
      path: "/dashboard/vp?tab=agreements",
      icon: FileText,
    },
    {
      label: "Award Letters",
      path: "/dashboard/vp?tab=award-letters",
      icon: Trophy,
    },
    {
      label: "Cohorts",
      path: "/dashboard/vp?tab=cohorts",
      icon: GraduationCap,
    },
    { label: "Messages", path: "/messages", icon: MessageSquare },
    { label: "Notifications", path: "/notifications", icon: Bell },
  ],

  president: [
    { label: "Dashboard", path: "/dashboard/president", icon: LayoutDashboard },
    {
      label: "Impact",
      path: "/dashboard/president?tab=impact",
      icon: BarChart3,
    },
    {
      label: "Performance",
      path: "/dashboard/president?tab=performance",
      icon: Crown,
    },
    { label: "Stories", path: "/dashboard/president?tab=stories", icon: Users },
    {
      label: "Graduation",
      path: "/dashboard/president?tab=graduation",
      icon: GraduationCap,
    },
    { label: "Messages", path: "/messages", icon: MessageSquare },
    { label: "Notifications", path: "/notifications", icon: Bell },
  ],

  investor: [
    { label: "Dashboard", path: "/dashboard/investor", icon: LayoutDashboard },
    { type: "divider", label: "Startups" },
    {
      label: "Browse Startups",
      path: "/dashboard/investor?tab=browse",
      icon: Building2,
    },
    {
      label: "My Interests",
      path: "/dashboard/investor?tab=interests",
      icon: Handshake,
    },
    { type: "divider", label: "Account" },
    {
      label: "Company Profile",
      path: "/dashboard/investor?tab=profile",
      icon: UserCircle,
    },
    { label: "Messages", path: "/messages", icon: MessageSquare },
    { label: "Notifications", path: "/notifications", icon: Bell },
  ],
};

const roleLabels: Record<string, string> = {
  innovator: "Innovator",
  mentor: "Mentor",
  coordinator: "Coordinator",
  advisor: "Advisor",
  uil: "UIL Manager",
  vp: "VP Academic",
  president: "President",
  investor: "Investor",
};

const roleColors: Record<string, string> = {
  innovator: "bg-blue-100 text-blue-700",
  mentor: "bg-amber-100 text-amber-700",
  coordinator: "bg-primary/10 text-primary",
  advisor: "bg-purple-100 text-purple-700",
  uil: "bg-orange-100 text-orange-700",
  vp: "bg-red-100 text-red-700",
  president: "bg-indigo-100 text-indigo-700",
  investor: "bg-teal-100 text-teal-700",
};

const INCUBATION_ONLY_LABELS = new Set(["Incubation", "Advisors"]);
const PROTOTYPE_ONLY_LABELS = new Set(["Resources"]);
const NOTIFICATIONS_PATH = "/notifications";
const MESSAGES_PATH = "/messages";

// Returns true if a link's path matches the current location
function isLinkActive(
  link: LinkItem,
  pathname: string,
  search: string,
): boolean {
  const [linkPath, linkSearch] = link.path.split("?");
  const currentTab = new URLSearchParams(search.replace(/^\?/, "")).get("tab");

  // Section links (coordinator): active when the current tab is in the related set
  if (link.relatedTabs && pathname === linkPath) {
    return link.relatedTabs.includes(currentTab ?? "");
  }

  if (linkSearch) {
    const linkTab = new URLSearchParams(linkSearch).get("tab");
    if (linkTab === "startups")
      return pathname === linkPath && currentTab === "startups";
    return pathname === linkPath && search === `?${linkSearch}`;
  }
  return pathname === linkPath && !search;
}

export function Sidebar({
  mobileOpen,
  onMobileClose,
}: {
  mobileOpen: boolean;
  onMobileClose: () => void;
}) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const { unreadCount } = useNotifications();
  const { unreadMessageCount } = useSocket();
  const [collapsed, setCollapsed] = useState(false);
  const [openGroups, setOpenGroups] = useState<Set<string>>(new Set());
  const [innovatorStage, setInnovatorStage] = useState<number | null>(null);
  const [applyNavStatus, setApplyNavStatus] = useState<string | null>(null);
  const [mentorBadges, setMentorBadges] = useState<Record<string, number>>({});

  // Auto-open the group that contains the currently active route
  useEffect(() => {
    const items = roleNavItems[user?.role ?? ""] ?? [];
    const toOpen: string[] = [];
    for (const item of items) {
      if (item.type === "group") {
        const hasActive = item.children.some((c) =>
          isLinkActive(c, location.pathname, location.search),
        );
        if (hasActive) toOpen.push(item.label);
      }
    }
    if (toOpen.length > 0) {
      queueMicrotask(() =>
        setOpenGroups((prev) => new Set([...prev, ...toOpen])),
      );
    }
  }, [location.pathname, location.search, user?.role]);

  useEffect(() => {
    if (!user || user.role !== "mentor") return;
    (async () => {
      const [statsRes, summaryRes] = await Promise.allSettled([
        applicationService.getMentorDashboardStats(),
        getMentorActionSummary(),
      ]);
      const badges: Record<string, number> = {};
      if (statsRes.status === "fulfilled") {
        const s = statsRes.value.stats;
        const n = parseInt(s.pending) + parseInt(s.under_review);
        if (n > 0) badges["Assessments"] = n;
      }
      if (summaryRes.status === "fulfilled") {
        const t = summaryRes.value.data.totals.startups;
        if (t > 0) badges["My Startups"] = t;
      }
      setMentorBadges(badges);
    })();
  }, [user]);

  useEffect(() => {
    if (!user || user.role !== "innovator") return;
    applicationService
      .getMyApplications()
      .then((apps) => {
        const stageApp =
          apps.find((a) => a.pipeline_stage != null && a.startup_id) ??
          apps.find((a) => a.pipeline_stage != null);
        setInnovatorStage(stageApp?.pipeline_stage ?? 0);

        const revision = apps.find((a) => a.status === "revision_requested");
        const blocking = apps.find((a) =>
          ["submitted", "under_review", "approved"].includes(a.status),
        );
        const draft = apps.find((a) => a.status === "draft");
        setApplyNavStatus(
          revision
            ? "revision_requested"
            : blocking
              ? blocking.status
              : draft
                ? "draft"
                : null,
        );
      })
      .catch(() => {
        setInnovatorStage(0);
        setApplyNavStatus(null);
      });
  }, [user]);

  if (!user) return null;

  const allNavItems = roleNavItems[user.role] || [];

  const navItems: NavItem[] = (
    user.role === "innovator"
      ? allNavItems.filter((item) => {
          if (item.type === "divider") return true;
          if (INCUBATION_ONLY_LABELS.has(item.label))
            return innovatorStage != null && innovatorStage >= 4;
          if (PROTOTYPE_ONLY_LABELS.has(item.label))
            return innovatorStage != null && innovatorStage >= 2;
          if (
            item.label === "Apply" &&
            ["submitted", "under_review", "approved"].includes(
              applyNavStatus ?? "",
            )
          )
            return false;
          return true;
        })
      : allNavItems
  ).map((item) => {
    if (item.type === "divider" || item.type === "group") return item;
    if (item.label === "Apply" && applyNavStatus === "revision_requested")
      return { ...item, label: "Revise Application", urgent: true };
    return item;
  });

  const toggleGroup = (label: string) => {
    setOpenGroups((prev) => {
      const next = new Set(prev);
      if (next.has(label)) {
        next.delete(label);
      } else {
        next.add(label);
      }
      return next;
    });
  };

  // Renders a single link row (shared by flat links and group children)
  const renderLink = (item: LinkItem, indent = false) => {
    const active = isLinkActive(item, location.pathname, location.search);
    const notifBadge = item.path === NOTIFICATIONS_PATH ? unreadCount : 0;
    const msgBadge = item.path === MESSAGES_PATH ? unreadMessageCount : 0;
    const mentorBadge =
      user.role === "mentor" ? (mentorBadges[item.label] ?? 0) : 0;
    const badgeCount =
      item.path === NOTIFICATIONS_PATH
        ? notifBadge
        : item.path === MESSAGES_PATH
          ? msgBadge
          : mentorBadge;

    const linkClass = cn(
      "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 w-full",
      active
        ? "bg-primary text-primary-foreground shadow-sm"
        : "text-muted-foreground hover:bg-primary/10 hover:text-primary",
      collapsed && "justify-center px-2",
      indent && !collapsed && "pl-8",
    );

    return (
      <NavLink
        key={item.path}
        to={item.path}
        onClick={onMobileClose}
        className={linkClass}
      >
        <span className="relative shrink-0">
          <item.icon
            className={cn("w-5 h-5", active && "text-primary-foreground")}
          />
          {collapsed && badgeCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 min-w-[14px] h-[14px] flex items-center justify-center rounded-full bg-red-500 text-white text-[9px] font-black px-0.5">
              {badgeCount > 99 ? "99+" : badgeCount}
            </span>
          )}
        </span>
        {!collapsed && <span className="truncate">{item.label}</span>}
        {!collapsed && item.urgent && (
          <span className="ml-auto w-2 h-2 rounded-full bg-orange-500 animate-pulse shrink-0" />
        )}
        {!collapsed && badgeCount > 0 && (
          <span
            className={cn(
              "ml-auto min-w-[20px] h-5 flex items-center justify-center rounded-full text-[10px] font-black px-1 shrink-0",
              active
                ? "bg-white/20 text-white"
                : "bg-red-100 text-red-600 dark:bg-red-500/20 dark:text-red-400",
            )}
          >
            {badgeCount > 99 ? "99+" : badgeCount}
          </span>
        )}
      </NavLink>
    );
  };

  // ── Shared sidebar body ────────────────────────────────────────────────────
  const sidebarContent = (
    <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
      {/* User card */}
      <div
        className={cn(
          "shrink-0 p-4 border-b border-border",
          collapsed && "px-2",
        )}
      >
        <div
          className={cn(
            "flex items-center gap-3",
            collapsed && "justify-center",
          )}
        >
          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
            {user.avatar ? (
              <img
                src={user.avatar}
                alt={user.name}
                className="w-10 h-10 rounded-full object-cover"
              />
            ) : (
              <User className="w-5 h-5 text-primary" />
            )}
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground truncate">
                {user.name}
              </p>
              <span
                className={cn(
                  "inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold mt-0.5",
                  roleColors[user.role],
                )}
              >
                {roleLabels[user.role]}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Scrollable navigation */}
      <nav className="flex-1 min-h-0 overflow-y-auto py-3 px-2 space-y-0.5">
        {navItems.map((item, idx) => {
          // ── Divider (non-coordinator roles) ───────────────────────────────
          if (item.type === "divider") {
            return collapsed ? (
              <div key={`div-${idx}`} className="my-2 mx-1 h-px bg-border/60" />
            ) : (
              <div key={`div-${idx}`} className="pt-3 pb-1 px-2">
                <p className="text-[9px] font-black uppercase tracking-[0.15em] text-muted-foreground/50 select-none">
                  {item.label}
                </p>
              </div>
            );
          }

          // ── Collapsible group ──────────────────────────────────────────────
          if (item.type === "group") {
            const isOpen = openGroups.has(item.label);
            const hasActive = item.children.some((c) =>
              isLinkActive(c, location.pathname, location.search),
            );

            // Collapsed sidebar: render children as flat icon links
            if (collapsed) {
              return (
                <div key={item.label}>
                  {item.children.map((child) => renderLink(child))}
                </div>
              );
            }

            return (
              <div key={item.label}>
                {/* Group header button */}
                <button
                  onClick={() => toggleGroup(item.label)}
                  className={cn(
                    "flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm font-semibold transition-all duration-150",
                    hasActive
                      ? "text-primary bg-primary/5"
                      : "text-muted-foreground hover:bg-primary/10 hover:text-primary",
                  )}
                >
                  <item.icon className="w-5 h-5 shrink-0" />
                  <span className="flex-1 text-left truncate">
                    {item.label}
                  </span>
                  <ChevronRight
                    className={cn(
                      "w-4 h-4 shrink-0 transition-transform duration-200",
                      isOpen && "rotate-90",
                    )}
                  />
                </button>

                {/* Group children */}
                {isOpen && (
                  <div className="mt-0.5 space-y-0.5">
                    {item.children.map((child) => renderLink(child, true))}
                  </div>
                )}
              </div>
            );
          }

          // ── Regular link ───────────────────────────────────────────────────
          return renderLink(item);
        })}
      </nav>

      {/* Bottom actions */}
      <div
        className={cn(
          "shrink-0 border-t border-border p-2 space-y-0.5",
          collapsed && "px-1",
        )}
      >
        <NavLink
          to="/profile"
          onClick={onMobileClose}
          className={cn(
            "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-muted-foreground hover:bg-primary/10 hover:text-primary transition-all",
            collapsed && "justify-center px-2",
          )}
        >
          <User className="w-5 h-5 shrink-0" />
          {!collapsed && <span>Profile</span>}
        </NavLink>
        <NavLink
          to="/settings"
          onClick={onMobileClose}
          className={cn(
            "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-muted-foreground hover:bg-primary/10 hover:text-primary transition-all",
            collapsed && "justify-center px-2",
          )}
        >
          <Settings className="w-5 h-5 shrink-0" />
          {!collapsed && <span>Settings</span>}
        </NavLink>
        <button
          onClick={logout}
          className={cn(
            "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-muted-foreground hover:bg-red-50 hover:text-red-600 transition-all",
            collapsed && "justify-center px-2",
          )}
        >
          <LogOut className="w-5 h-5 shrink-0" />
          {!collapsed && <span>Logout</span>}
        </button>
      </div>

      {/* Collapse toggle — desktop only */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="hidden lg:flex absolute -right-3 top-20 w-6 h-6 bg-card border border-border rounded-full items-center justify-center shadow-sm hover:shadow-md transition-shadow z-10"
      >
        {collapsed ? (
          <ChevronRight className="w-3 h-3" />
        ) : (
          <ChevronLeft className="w-3 h-3" />
        )}
      </button>
    </div>
  );

  return (
    <>
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={onMobileClose}
        />
      )}

      {/* Mobile sidebar */}
      <aside
        className={cn(
          "fixed top-0 left-0 z-50 h-full bg-card border-r border-border shadow-lg flex flex-col transition-transform duration-300 lg:hidden w-[260px]",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="shrink-0 flex items-center justify-between px-4 h-14 border-b border-border">
          <span className="font-bold text-primary">AASTU IIC</span>
          <button
            onClick={onMobileClose}
            className="p-1 rounded-lg hover:bg-secondary transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        {sidebarContent}
      </aside>

      {/* Desktop sidebar */}
      <aside
        className={cn(
          "hidden lg:flex fixed top-0 left-0 h-full bg-card border-r border-border flex-col transition-all duration-300",
          collapsed ? "w-[70px]" : "w-[260px]",
        )}
      >
        <div
          className={cn(
            "shrink-0 flex items-center h-16 px-4 border-b border-border",
            collapsed && "justify-center px-2",
          )}
        >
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
