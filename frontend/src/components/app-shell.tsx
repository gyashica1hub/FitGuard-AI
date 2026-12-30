"use client";

import {
  Activity,
  BarChart3,
  Bell,
  Bot,
  Calculator,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FileText,
  FlaskConical,
  Home,
  LogIn,
  LogOut,
  MessageSquareText,
  Ruler,
  Settings,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  UploadCloud,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { BrandLogo } from "@/components/brand-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { getApiBaseUrl } from "@/lib/api";
import { cn } from "@/lib/utils";

interface SessionUser {
  id: number;
  email: string;
  full_name: string;
  role: string;
  permissions?: string[];
}

function formatRoleLabel(role: string): string {
  return role
    .split("_")
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ""))
    .join(" ");
}

const NAV_GROUPS = [
  {
    label: "Overview",
    items: [
      { label: "Executive Overview", href: "/app", icon: BarChart3, phase: 5, ready: true },
      { label: "Guided Demo (3 min)", href: "/app/demo", icon: TrendingUp, phase: 14, ready: true },
    ],
  },
  {
    label: "Intelligence",
    items: [
      {
        label: "Root Cause Analysis",
        href: "/app/root-cause-analysis",
        icon: Activity,
        phase: 8,
        ready: true,
      },
      { label: "Smart Alerts", href: "/app/alerts", icon: Bell, phase: 8, ready: true },
    ],
  },
  {
    label: "Prevention & AI",
    items: [
      {
        label: "Risk Prediction",
        href: "/app/risk-prediction",
        icon: ShieldAlert,
        phase: 6,
        ready: true,
      },
      {
        label: "Fit Recommendation",
        href: "/app/fit-recommendation",
        icon: Ruler,
        phase: 7,
        ready: true,
      },
      {
        label: "Customer Feedback",
        href: "/app/customer-feedback",
        icon: MessageSquareText,
        phase: 9,
        ready: true,
      },
      { label: "AI Analyst Copilot", href: "/app/copilot", icon: Bot, phase: 12, ready: true },
    ],
  },
  {
    label: "Finance & Strategy",
    items: [
      {
        label: "Cost Analytics",
        href: "/app/cost-analytics",
        icon: Calculator,
        phase: 10,
        ready: true,
      },
      {
        label: "Scenario Simulator",
        href: "/app/scenario-simulator",
        icon: FlaskConical,
        phase: 10,
        ready: true,
      },
      {
        label: "Action Tracker",
        href: "/app/action-tracker",
        icon: ClipboardCheck,
        phase: 11,
        ready: true,
      },
    ],
  },
  {
    label: "System & Trust",
    items: [
      {
        label: "Model Performance",
        href: "/app/model-performance",
        icon: TrendingUp,
        phase: 6,
        ready: true,
      },
      {
        label: "CSV Data Import",
        href: "/app/data-import",
        icon: UploadCloud,
        phase: 17,
        ready: true,
      },
      { label: "Reports & Docs", href: "/app/reports", icon: FileText, phase: 14, ready: true },
      { label: "Settings & RBAC", href: "/app/settings", icon: Settings, phase: 13, ready: true },
      { label: "System Status", href: "/system", icon: Activity, phase: 2, ready: true },
    ],
  },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [user, setUser] = useState<SessionUser | null>(null);

  useEffect(() => {
    const token = window.localStorage.getItem("fitguard_token");
    const cached = window.localStorage.getItem("fitguard_user");
    if (!token) {
      setUser(null);
      return;
    }
    if (cached) {
      try {
        setUser(JSON.parse(cached) as SessionUser);
      } catch {
        setUser(null);
      }
    }
    // Verify token against backend so expired/revoked sessions drop back to Demo Mode
    let cancelled = false;
    fetch(`${getApiBaseUrl()}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    })
      .then(async (res) => {
        if (cancelled) return;
        if (!res.ok) {
          window.localStorage.removeItem("fitguard_token");
          window.localStorage.removeItem("fitguard_user");
          setUser(null);
          return;
        }
        const verified = (await res.json()) as SessionUser;
        window.localStorage.setItem("fitguard_user", JSON.stringify(verified));
        setUser(verified);
      })
      .catch(() => {
        // Keep cached display state when backend is temporarily unreachable
      });
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  const handleSignOut = () => {
    window.localStorage.removeItem("fitguard_token");
    window.localStorage.removeItem("fitguard_user");
    setUser(null);
    router.refresh();
  };

  return (
    <div className="fitguard-stage flex min-h-screen">
      <aside
        className={cn(
          "glass-panel sticky top-0 hidden h-screen shrink-0 flex-col border-y-0 border-l-0 transition-all duration-200 md:flex",
          collapsed ? "w-[74px]" : "w-64"
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-[var(--border-subtle)] px-4">
          <Link href="/" className="overflow-hidden">
            <BrandLogo showWordmark={!collapsed} />
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="space-y-1">
              {!collapsed && (
                <p className="px-2.5 pb-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                  {group.label}
                </p>
              )}
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href && item.ready;
                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    title={collapsed ? `${item.label} (Phase ${item.phase})` : undefined}
                    className={cn(
                      "flex items-center gap-3 rounded-xl px-2.5 py-2 text-xs font-medium transition",
                      active
                        ? "bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                        : "text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {!collapsed && (
                      <>
                        <span className="flex-1 truncate">{item.label}</span>
                        {!item.ready && (
                          <span className="font-mono text-[10px] opacity-65">P{item.phase}</span>
                        )}
                      </>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="border-t border-[var(--border-subtle)] p-3">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]"
          >
            <Home className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Back to Landing</span>}
          </Link>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="glass-pill sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-x-0 border-t-0 px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="md:hidden">
              <BrandLogo />
            </span>
            {user ? (
              <div className="flex min-w-0 items-center gap-2">
                <Badge variant="emerald" className="truncate">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    {user.full_name} · {formatRoleLabel(user.role)}
                  </span>
                </Badge>
                <span className="hidden font-mono text-[10px] text-[var(--text-secondary)] sm:inline">
                  Demo &amp; Uploaded Data
                </span>
              </div>
            ) : (
              <Badge variant="amber">Demo Mode · Synthetic Data</Badge>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2.5">
            {user ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition hover:border-semantic-rose/50 hover:text-semantic-rose"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
              >
                <LogIn className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                <span className="hidden sm:inline">Sign In</span>
              </Link>
            )}
            <ThemeToggle />
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 p-6 sm:p-8">{children}</main>
      </div>
    </div>
  );
}
