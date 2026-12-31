"use client";

import { LogOut, Menu, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { BrandLogo } from "@/components/brand-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { ButtonLink } from "@/components/ui/button-link";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { href: "/features", label: "Features" },
  { href: "/how-it-works", label: "How It Works" },
  { href: "/case-study", label: "Case Study" },
  { href: "/about", label: "About" },
  { href: "/system", label: "System Status" },
];

export function PublicNavbar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [signedInUser, setSignedInUser] = useState<string | null>(null);

  useEffect(() => {
    const token = window.localStorage.getItem("fitguard_token");
    const rawUser = window.localStorage.getItem("fitguard_user");
    if (!token) {
      setSignedInUser(null);
      return;
    }
    try {
      const parsed = rawUser ? (JSON.parse(rawUser) as { full_name?: string }) : null;
      setSignedInUser(parsed?.full_name || "Account");
    } catch {
      setSignedInUser("Account");
    }
  }, [pathname]);

  const handleSignOut = () => {
    window.localStorage.removeItem("fitguard_token");
    window.localStorage.removeItem("fitguard_user");
    setSignedInUser(null);
  };

  return (
    <header className="sticky top-0 z-40 px-4 pt-4 sm:px-6">
      <nav
        aria-label="Primary navigation"
        className="glass-pill mx-auto flex max-w-6xl items-center justify-between gap-4 rounded-full px-4 py-2.5 sm:px-5"
      >
        <Link href="/" className="shrink-0 focus-visible:outline-none">
          <BrandLogo />
        </Link>

        <div className="hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-xs font-medium transition",
                  active
                    ? "bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </div>

        <div className="hidden items-center gap-2.5 sm:flex">
          <ThemeToggle />
          {signedInUser ? (
            <>
              <button
                type="button"
                onClick={handleSignOut}
                title={`Signed in as ${signedInUser}`}
                className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition hover:border-semantic-rose/50 hover:text-semantic-rose"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
              <ButtonLink href="/app" variant="primary" size="sm">
                Dashboard
              </ButtonLink>
            </>
          ) : (
            <>
              <ButtonLink href="/login" variant="glass" size="sm">
                Sign in
              </ButtonLink>
              <ButtonLink href="/app/demo" variant="primary" size="sm">
                <Sparkles className="h-3.5 w-3.5" />
                Live Demo
              </ButtonLink>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 sm:hidden">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            aria-label={open ? "Close menu" : "Open menu"}
            className="glass-pill inline-flex h-9 w-9 items-center justify-center rounded-full text-[var(--text-primary)]"
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </nav>

      {open && (
        <div className="glass-panel mx-auto mt-2 max-w-6xl rounded-3xl p-4 sm:hidden">
          <div className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="rounded-xl px-3.5 py-2.5 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--surface-elevated)]"
              >
                {link.label}
              </Link>
            ))}
          </div>
          <div className="mt-4 flex flex-col gap-2 border-t border-[var(--border-subtle)] pt-4">
            {signedInUser ? (
              <>
                <ButtonLink href="/app" variant="primary" size="md">
                  Dashboard ({signedInUser})
                </ButtonLink>
                <button
                  type="button"
                  onClick={() => {
                    handleSignOut();
                    setOpen(false);
                  }}
                  className="glass-pill inline-flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-medium text-[var(--text-secondary)]"
                >
                  <LogOut className="h-4 w-4" />
                  Sign out
                </button>
              </>
            ) : (
              <>
                <ButtonLink href="/login" variant="glass" size="md">
                  Sign in
                </ButtonLink>
                <ButtonLink href="/app/demo" variant="primary" size="md">
                  <Sparkles className="h-3.5 w-3.5" />
                  Live Demo
                </ButtonLink>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
