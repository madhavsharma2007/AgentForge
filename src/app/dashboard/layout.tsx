"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bot,
  Sparkles,
  LayoutTemplate,
  BarChart3,
  HelpCircle,
  MessageSquareText,
  UserPlus,
  HeadphonesIcon,
  Store,
  Users,
  LogOut,
  Menu,
  X,
  Plus,
  Loader2,
} from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { WorkspaceProvider, useWorkspace } from "@/components/workspace-provider";
import { ThemeToggle } from "@/components/theme-toggle";
import { ConfigBanner } from "@/components/config-banner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Agents", icon: Bot, exact: true },
  { href: "/dashboard/master-ai", label: "Master AI", icon: Sparkles },
  { href: "/dashboard/templates", label: "Templates", icon: LayoutTemplate },
  { href: "/dashboard/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/dashboard/unanswered", label: "Unanswered", icon: HelpCircle },
  { href: "/dashboard/logs", label: "Chat Logs", icon: MessageSquareText },
  { href: "/dashboard/leads", label: "Leads", icon: UserPlus },
  { href: "/dashboard/handoffs", label: "Handoffs", icon: HeadphonesIcon },
  { href: "/dashboard/marketplace", label: "Marketplace", icon: Store },
  { href: "/dashboard/team", label: "Team", icon: Users },
];

function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading: authLoading, configured, signOut } = useAuth();
  const { workspaces, activeWorkspace, setActiveWorkspaceId, configError, services } =
    useWorkspace();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (!authLoading && configured && !user) {
      router.replace("/login");
    }
  }, [authLoading, configured, user, router]);

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  const missingList: string[] = [];
  if (services) {
    if (!services.firebaseClient) missingList.push(...services.missing.firebaseClient);
    if (!services.firebaseAdmin) missingList.push(...services.missing.firebaseAdmin);
    if (!services.supabase) missingList.push(...services.missing.supabase);
    if (!services.gemini) missingList.push(...services.missing.gemini);
  }

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-4 h-16 border-b">
        <Link href="/dashboard" className="flex items-center gap-2 font-bold text-lg">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
            <Sparkles className="h-4 w-4" />
          </span>
          AgentForge
        </Link>
        <Button
          variant="ghost"
          size="icon"
          className="lg:hidden"
          onClick={() => setSidebarOpen(false)}
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      {workspaces.length > 0 && (
        <div className="px-3 py-3 border-b">
          <label className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground px-1">
            Workspace
          </label>
          <select
            className="mt-1.5 flex h-9 w-full rounded-lg border bg-background px-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-ring"
            value={activeWorkspace?.id || ""}
            onChange={(e) => setActiveWorkspaceId(e.target.value)}
          >
            {workspaces.map((ws) => (
              <option key={ws.id} value={ws.id}>
                {ws.name} ({ws.role})
              </option>
            ))}
          </select>
        </div>
      )}

      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const active = item.exact
            ? pathname === item.href
            : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setSidebarOpen(false)}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="p-3 border-t space-y-2">
        <Button asChild size="sm" className="w-full">
          <Link href="/dashboard/agents/new" onClick={() => setSidebarOpen(false)}>
            <Plus className="h-4 w-4" />
            New Agent
          </Link>
        </Button>
        <div className="flex items-center justify-between gap-2 rounded-lg bg-muted/60 px-2.5 py-2">
          <div className="min-w-0">
            <p className="truncate text-xs font-medium">
              {user?.displayName || user?.email || "Setup Mode"}
            </p>
            <p className="truncate text-[11px] text-muted-foreground">
              {user ? user.email : "Add keys in .env.local"}
            </p>
          </div>
          {user ? (
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 shrink-0"
              title="Sign out"
              onClick={async () => {
                await signOut();
                router.push("/login");
              }}
            >
              <LogOut className="h-3.5 w-3.5" />
            </Button>
          ) : (
            <Button asChild variant="outline" size="sm" className="h-7 text-xs">
              <Link href="/login">Login</Link>
            </Button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-background">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r bg-card">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[80vw] bg-card border-r h-full">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 border-b bg-background/80 backdrop-blur flex items-center justify-between px-4 lg:px-6 gap-3">
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </Button>
            <span className="text-sm text-muted-foreground hidden sm:inline">
              {activeWorkspace ? activeWorkspace.name : "AgentForge Console"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm" className="hidden sm:inline-flex">
              <Link href="/dashboard/master-ai">
                <Sparkles className="h-3.5 w-3.5" />
                Ask Master AI
              </Link>
            </Button>
            <ThemeToggle />
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 space-y-4 max-w-7xl w-full mx-auto">
          {configError ? (
            <ConfigBanner
              title="Backend Configuration Needed"
              message={configError.message}
              missingKeys={configError.missing}
            />
          ) : (
            missingList.length > 0 && (
              <ConfigBanner
                title="Add your API keys in .env.local to unlock all features"
                message="Some integrations are not configured yet. Follow SETUP.md to connect Firebase, Supabase, and Gemini."
                missingKeys={Array.from(new Set(missingList))}
              />
            )
          )}
          {children}
        </main>
      </div>
    </div>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <WorkspaceProvider>
      <DashboardShell>{children}</DashboardShell>
    </WorkspaceProvider>
  );
}
