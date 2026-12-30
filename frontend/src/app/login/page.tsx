import Link from "next/link";
import { Lock, Sparkles } from "lucide-react";

import { BrandLogo } from "@/components/brand-logo";
import { PublicNavbar } from "@/components/public-navbar";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button-link";

export default function LoginPage() {
  return (
    <div className="fitguard-stage flex min-h-screen flex-col">
      <PublicNavbar />
      <main className="mx-auto flex w-full max-w-md flex-1 items-center px-6 py-16">
        <div className="glass-panel w-full space-y-6 rounded-3xl p-8">
          <div className="space-y-3 text-center">
            <BrandLogo className="justify-center" />
            <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">
              Sign in to FitGuard AI
            </h1>
            <Badge variant="amber" className="mx-auto">
              <Lock className="h-3 w-3" />
              Auth &amp; RBAC wired in Phase 13
            </Badge>
          </div>

          <form className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--text-secondary)]" htmlFor="email">
                Work email
              </label>
              <input
                id="email"
                type="email"
                disabled
                placeholder="analyst@fitguard.demo"
                className="w-full rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] opacity-70"
              />
            </div>
            <div className="space-y-1.5">
              <label
                className="text-xs font-medium text-[var(--text-secondary)]"
                htmlFor="password"
              >
                Password
              </label>
              <input
                id="password"
                type="password"
                disabled
                placeholder="••••••••"
                className="w-full rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] opacity-70"
              />
            </div>
            <ButtonLink href="/app" variant="primary" size="lg" className="w-full">
              <Sparkles className="h-4 w-4" />
              Continue in Demo Mode
            </ButtonLink>
          </form>

          <p className="text-center text-xs text-[var(--text-secondary)]">
            No account yet?{" "}
            <Link href="/signup" className="text-[var(--accent-primary)] hover:underline">
              Create account
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
