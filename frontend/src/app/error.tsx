"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";

import { BrandLogo } from "@/components/brand-logo";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("FitGuard AI UI error boundary:", error);
  }, [error]);

  return (
    <div className="fitguard-stage flex min-h-screen items-center justify-center px-6 py-12">
      <div className="glass-panel w-full max-w-md space-y-6 rounded-3xl p-8 text-center">
        <BrandLogo className="justify-center" />
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-semantic-amber/15 text-semantic-amber">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <div className="space-y-2">
          <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">
            Something went wrong
          </h1>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            This view ran into a temporary issue (the analytics server may still be waking up). Try
            reloading this screen.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="sunset-beam-cta inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Try Again
          </button>
          <Link
            href="/"
            className="glass-pill inline-flex items-center rounded-full px-4 py-2.5 text-xs font-medium text-[var(--text-primary)]"
          >
            Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}
