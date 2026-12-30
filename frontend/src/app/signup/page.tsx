import Link from "next/link";
import { Sparkles, UserPlus } from "lucide-react";

import { BrandLogo } from "@/components/brand-logo";
import { PublicNavbar } from "@/components/public-navbar";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button-link";

export default function SignupPage() {
  return (
    <div className="fitguard-stage flex min-h-screen flex-col">
      <PublicNavbar />
      <main className="mx-auto flex w-full max-w-md flex-1 items-center px-6 py-16">
        <div className="glass-panel w-full space-y-6 rounded-3xl p-8">
          <div className="space-y-3 text-center">
            <BrandLogo className="justify-center" />
            <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">
              Create workspace account
            </h1>
            <Badge variant="amber" className="mx-auto">
              <UserPlus className="h-3 w-3" />
              Registration activates in Phase 13
            </Badge>
          </div>

          <p className="text-center text-xs leading-relaxed text-[var(--text-secondary)]">
            To keep security honest, sign-up stays disabled until backend password hashing, session
            cookies, and 6-role RBAC land in Phase 13. Use Demo Mode right now without an account.
          </p>

          <ButtonLink href="/app" variant="primary" size="lg" className="w-full">
            <Sparkles className="h-4 w-4" />
            Explore Demo Workspace
          </ButtonLink>

          <p className="text-center text-xs text-[var(--text-secondary)]">
            Already have access?{" "}
            <Link href="/login" className="text-[var(--accent-primary)] hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
