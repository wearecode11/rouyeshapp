"use client";

import * as React from "react";
import {
  LayoutDashboard, Sparkles, BookOpen, Moon, Target, TreePine,
  Trophy, Library, PenTool, CalendarDays, FolderOpen, User,
  Bell, Settings, HelpCircle, LogOut, Menu, Sun, MoonStar,
  Search, ChevronLeft, Shield, Network,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Sheet, SheetContent, SheetTrigger, SheetHeader, SheetTitle,
} from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { useTheme } from "next-themes";
import { useHashRoute, type ViewKey } from "@/hooks/use-hash-route";
import { cn } from "@/lib/utils";
import type { SessionUser } from "@/hooks/use-session";
import { ROLE_LABELS_FA } from "@/lib/rbac";
import { toFa } from "@/lib/quran-data";
import { CommandPalette } from "@/components/command-palette";

type NavItem = {
  view: ViewKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  staffOnly?: boolean;
  adminOnly?: boolean;
};

const STUDENT_NAV: NavItem[] = [
  { view: "dashboard", label: "خانه", icon: LayoutDashboard },
  { view: "ai", label: "یار رشد", icon: Sparkles },
  { view: "quran", label: "قرآن", icon: BookOpen },
  { view: "knowledge", label: "دانش قرآن", icon: Network },
  { view: "prayer", label: "نماز", icon: Moon },
  { view: "missions", label: "مأموریت‌ها", icon: Target },
  { view: "growth", label: "درخت رشد", icon: TreePine },
  { view: "competitions", label: "مسابقات", icon: Trophy },
  { view: "library", label: "کتابخانه", icon: Library },
  { view: "whiteboard", label: "تخته هوشمند", icon: PenTool },
  { view: "activities", label: "فعالیت‌ها", icon: CalendarDays },
  { view: "portfolio", label: "نمونه‌کارها", icon: FolderOpen },
];

const STAFF_NAV: NavItem[] = [
  { view: "dashboard", label: "داشبورد", icon: LayoutDashboard },
  { view: "ai", label: "یار رشد", icon: Sparkles },
  { view: "quran", label: "قرآن", icon: BookOpen },
  { view: "knowledge", label: "دانش قرآن", icon: Network },
  { view: "prayer", label: "نماز", icon: Moon },
  { view: "competitions", label: "مسابقات", icon: Trophy },
  { view: "library", label: "کتابخانه", icon: Library },
  { view: "whiteboard", label: "تخته هوشمند", icon: PenTool },
  { view: "activities", label: "فعالیت‌ها", icon: CalendarDays },
];

const ADMIN_NAV: NavItem[] = [
  { view: "admin", label: "پنل مدیریت", icon: Shield },
];

export function AppShell({
  user,
  children,
}: {
  user: SessionUser;
  children?: React.ReactNode;
}) {
  const { view, navigate } = useHashRoute();
  const { theme, setTheme } = useTheme();
  const [sidebarOpen, setSidebarOpen] = React.useState(false);
  const [cmdOpen, setCmdOpen] = React.useState(false);

  const isStaff = user.role !== "STUDENT" && user.role !== "PARENT";
  const isAdmin = ["SUPER_ADMIN", "NATIONAL_ADMIN", "AI_ADMIN", "RAG_ADMIN", "SUPPORT_ADMIN", "PROVINCE_ADMIN", "DISTRICT_ADMIN", "SCHOOL_ADMIN"].includes(user.role);

  const nav = isStaff ? [...STAFF_NAV, ...(isAdmin ? ADMIN_NAV : [])] : STUDENT_NAV;

  // Keyboard shortcut for command palette
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Notifications badge (polling)
  const [unread, setUnread] = React.useState(0);
  React.useEffect(() => {
    let active = true;
    const poll = async () => {
      try {
        const res = await fetch("/api/notifications", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          if (active) setUnread(data.unread ?? 0);
        }
      } catch {
        // ignore
      }
    };
    poll();
    const t = setInterval(poll, 30000);
    return () => {
      active = false;
      clearInterval(t);
    };
  }, [view]);

  const SidebarContent = (
    <nav className="flex flex-col gap-0.5 p-2">
      {nav.map((item) => {
        const Icon = item.icon;
        const active = view === item.view;
        return (
          <button
            key={item.view}
            onClick={() => {
              navigate(item.view);
              setSidebarOpen(false);
            }}
            className={cn(
              "group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors",
              active
                ? "bg-secondary text-foreground font-medium"
                : "text-muted-foreground hover:text-foreground hover:bg-secondary/60"
            )}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="flex-1 text-right">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Header — minimal, ChatGPT-style */}
      <header className="sticky top-0 z-30 glass border-b border-border">
        <div className="flex items-center gap-3 px-3 lg:px-4 h-12">
          {/* Mobile menu */}
          <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden h-8 w-8" aria-label="منو">
                <Menu className="h-4 w-4" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-64 p-0">
              <SheetHeader className="p-3 border-b">
                <SheetTitle className="flex items-center gap-2 text-right text-sm">
                  <Logo />
                  <span>رویش</span>
                </SheetTitle>
              </SheetHeader>
              <div className="flex-1 overflow-y-auto scroll-rouyesh">{SidebarContent}</div>
              <div className="border-t p-2">
                <button
                  onClick={() => { navigate("settings"); setSidebarOpen(false); }}
                  className="w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-secondary/60"
                >
                  <Settings className="h-4 w-4" />
                  <span>تنظیمات</span>
                </button>
                <a href="/api/auth/logout" className="w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-secondary/60">
                  <LogOut className="h-4 w-4" />
                  <span>خروج</span>
                </a>
              </div>
            </SheetContent>
          </Sheet>

          {/* Logo */}
          <button
            onClick={() => navigate("dashboard")}
            className="flex items-center gap-2"
          >
            <Logo />
            <span className="font-semibold text-sm hidden sm:block">رویش</span>
          </button>

          <div className="flex-1" />

          {/* Search trigger */}
          <button
            onClick={() => setCmdOpen(true)}
            className="hidden md:flex items-center gap-2 px-2.5 h-8 rounded-md hover:bg-secondary text-muted-foreground text-xs transition-colors"
          >
            <Search className="h-3.5 w-3.5" />
            <span>جستجو…</span>
            <kbd className="text-[10px] px-1 py-0.5 rounded border bg-muted">⌘K</kbd>
          </button>

          {/* Theme toggle */}
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            aria-label="تغییر تم"
          >
            <Sun className="h-4 w-4 dark:hidden" />
            <MoonStar className="h-4 w-4 hidden dark:block" />
          </Button>

          {/* Notifications */}
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 relative"
            onClick={() => navigate("notifications")}
            aria-label="اعلان‌ها"
          >
            <Bell className="h-4 w-4" />
            {unread > 0 && (
              <span className="absolute top-1 left-1 h-1.5 w-1.5 rounded-full bg-foreground" />
            )}
          </Button>

          {/* User menu */}
          <UserMenu user={user} navigate={navigate} />
        </div>
      </header>

      <div className="flex flex-1">
        {/* Desktop sidebar — minimal */}
        <aside className="hidden lg:flex w-56 shrink-0 flex-col border-l border-border bg-sidebar/50 sticky top-12 h-[calc(100vh-3rem)]">
          <div className="flex-1 overflow-y-auto scroll-rouyesh">{SidebarContent}</div>
          <div className="border-t border-sidebar-border p-2 space-y-0.5">
            <button
              onClick={() => navigate("settings")}
              className={cn(
                "w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors",
                view === "settings"
                  ? "bg-secondary text-foreground"
                  : "text-muted-foreground hover:text-foreground hover:bg-secondary/60"
              )}
            >
              <Settings className="h-4 w-4" />
              <span>تنظیمات</span>
            </button>
            <button
              onClick={() => navigate("help")}
              className={cn(
                "w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors",
                view === "help"
                  ? "bg-secondary text-foreground"
                  : "text-muted-foreground hover:text-foreground hover:bg-secondary/60"
              )}
            >
              <HelpCircle className="h-4 w-4" />
              <span>راهنما</span>
            </button>
          </div>
        </aside>

        {/* Main content */}
        <main className="flex-1 min-w-0">
          <ViewRouter view={view} user={user} />
        </main>
      </div>

      {/* Footer (sticky at bottom when content is short) */}
      <footer className="mt-auto border-t border-border">
        <div className="px-4 lg:px-6 py-3 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <span>رویش</span>
            <span>·</span>
            <span>معاونت پرورشی و فرهنگی آموزش‌وپرورش</span>
          </div>
          <div className="flex items-center gap-3">
            <span>© ۱۴۰۴</span>
          </div>
        </div>
      </footer>

      {/* Command palette */}
      <CommandPalette
        open={cmdOpen}
        onOpenChange={setCmdOpen}
        navigate={navigate}
      />

      {children}
    </div>
  );
}

function Logo({ className }: { className?: string }) {
  return (
    <div className={cn("relative w-6 h-6 rounded-md bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center shadow-sm", className)}>
      <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 text-white" fill="currentColor">
        <path d="M12 3 C 8 6, 6 10, 8 14 C 9 17, 11 19, 12 20 C 13 19, 15 17, 16 14 C 18 10, 16 6, 12 3 Z" opacity="0.95"/>
      </svg>
    </div>
  );
}

function UserMenu({ user, navigate }: { user: SessionUser; navigate: (v: ViewKey) => void }) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const initials = user.name.split(" ").slice(0, 2).map((w) => w[0]).join("");

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 p-0.5 rounded-md hover:bg-secondary transition-colors"
      >
        <Avatar className="h-7 w-7">
          {user.avatarUrl && <img src={user.avatarUrl} alt={user.name} className="h-full w-full object-cover" />}
          <AvatarFallback className="bg-secondary text-foreground text-[10px] font-medium">{initials}</AvatarFallback>
        </Avatar>
      </button>
      {open && (
        <div className="absolute left-0 mt-1 w-56 rounded-lg border bg-popover shadow-md overflow-hidden z-50">
          <div className="p-3 border-b">
            <div className="font-semibold text-sm truncate">{user.name}</div>
            <div className="text-xs text-muted-foreground truncate">{user.email}</div>
            <div className="mt-1.5">
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-secondary text-muted-foreground">{ROLE_LABELS_FA[user.role]}</span>
            </div>
          </div>
          <button
            onClick={() => { navigate("profile"); setOpen(false); }}
            className="w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-secondary text-right"
          >
            <User className="h-3.5 w-3.5" />
            <span>پروفایل</span>
          </button>
          <button
            onClick={() => { navigate("settings"); setOpen(false); }}
            className="w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-secondary text-right"
          >
            <Settings className="h-3.5 w-3.5" />
            <span>تنظیمات</span>
          </button>
          <div className="border-t">
            <a href="/api/auth/logout" className="w-full flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground hover:bg-secondary text-right">
              <LogOut className="h-3.5 w-3.5" />
              <span>خروج</span>
            </a>
          </div>
        </div>
      )}
    </div>
  );
}

// ── View router ──────────────────────────────────────────────
function ViewRouter({ view, user }: { view: ViewKey; user: SessionUser }) {
  const isStaff = user.role !== "STUDENT" && user.role !== "PARENT";
  const isAdmin = ["SUPER_ADMIN", "NATIONAL_ADMIN", "AI_ADMIN", "RAG_ADMIN", "SUPPORT_ADMIN", "PROVINCE_ADMIN", "DISTRICT_ADMIN", "SCHOOL_ADMIN"].includes(user.role);
  const isDeputy = ["EDUCATIONAL_DEPUTY", "CULTURAL_DEPUTY"].includes(user.role);
  const isTeacher = user.role === "TEACHER";

  let effectiveView = view;
  if (view === "dashboard" && isStaff) {
    if (isAdmin) effectiveView = "admin";
    else if (isDeputy) effectiveView = "deputy";
    else if (isTeacher) effectiveView = "teacher";
  }

  return <ViewLoader view={effectiveView} user={user} />;
}

function ViewLoader({ view, user }: { view: ViewKey; user: SessionUser }) {
  const components = useLazyView(view);
  const Comp = components[view];
  if (!Comp) {
    return (
      <div className="p-6">
        <div className="animate-pulse space-y-3">
          <div className="h-6 w-40 bg-muted rounded" />
          <div className="h-32 bg-muted rounded-lg" />
          <div className="h-32 bg-muted rounded-lg" />
        </div>
      </div>
    );
  }
  return <Comp user={user} />;
}

function useLazyView(view: ViewKey) {
  const [components, setComponents] = React.useState<Partial<Record<ViewKey, React.ComponentType<{ user: SessionUser }>>>>({});

  React.useEffect(() => {
    let active = true;
    const map: Partial<Record<ViewKey, () => Promise<any>>> = {
      dashboard: () => import("@/components/views/student-dashboard").then((m) => m.StudentDashboard),
      ai: () => import("@/components/views/ai-workspace").then((m) => m.AIWorkspaceView),
      quran: () => import("@/components/views/quran").then((m) => m.QuranView),
      knowledge: () => import("@/components/quran-knowledge/quran-knowledge-view").then((m) => m.QuranKnowledgeView),
      prayer: () => import("@/components/views/prayer").then((m) => m.PrayerView),
      missions: () => import("@/components/views/missions").then((m) => m.MissionsView),
      growth: () => import("@/components/views/growth-tree").then((m) => m.GrowthTreeView),
      competitions: () => import("@/components/views/competitions").then((m) => m.CompetitionsView),
      library: () => import("@/components/views/library").then((m) => m.LibraryView),
      whiteboard: () => import("@/components/views/whiteboard").then((m) => m.WhiteboardView),
      activities: () => import("@/components/views/activities").then((m) => m.ActivitiesView),
      portfolio: () => import("@/components/views/portfolio").then((m) => m.PortfolioView),
      profile: () => import("@/components/views/profile").then((m) => m.ProfileView),
      notifications: () => import("@/components/views/notifications").then((m) => m.NotificationsView),
      admin: () => import("@/components/views/admin-dashboard").then((m) => m.AdminDashboard),
      teacher: () => import("@/components/views/teacher-dashboard").then((m) => m.TeacherDashboard),
      deputy: () => import("@/components/views/deputy-dashboard").then((m) => m.DeputyDashboard),
      settings: () => import("@/components/views/settings").then((m) => m.SettingsView),
      help: () => import("@/components/views/help").then((m) => m.HelpView),
    };
    if (map[view]) {
      map[view]!().then((Comp) => {
        if (active) {
          setComponents((prev) => ({ ...prev, [view]: Comp }));
        }
      }).catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [view]);

  return components;
}
