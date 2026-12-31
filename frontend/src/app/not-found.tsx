import { ArrowLeft, Compass } from "lucide-react";
import Link from "next/link";

import { BrandLogo } from "@/components/brand-logo";

export default function NotFound() {
  return (
    <div className="fitguard-stage flex min-h-screen items-center justify-center px-6 py-12">
      <div className="glass-panel w-full max-w-md space-y-6 rounded-3xl p-8 text-center">
        <BrandLogo className="justify-center" />
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
          <Compass className="h-6 w-6" />
        </div>
        <div className="space-y-2">
          <p className="font-mono text-xs font-semibold uppercase tracking-widest text-[var(--accent-primary)]">
            404 · Page Not Found
          </p>
          <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">
            We couldn&apos;t find that page
          </h1>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            The link may be outdated or moved. Head back to your FitGuard AI workspace or explore
            the guided demo.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/app"
            className="sunset-beam-cta inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold"
          >
            Open Dashboard
          </Link>
          <Link
            href="/"
            className="glass-pill inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-medium text-[var(--text-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Home
          </Link>
        </div>
      </div>
    </div>
  );
}
