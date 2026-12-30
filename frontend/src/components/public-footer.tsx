import Link from "next/link";

import { BrandLogo } from "@/components/brand-logo";

export function PublicFooter() {
  return (
    <footer className="mt-24 border-t border-[var(--border-subtle)] px-6 py-12">
      <div className="mx-auto flex max-w-6xl flex-col gap-10 md:flex-row md:items-start md:justify-between">
        <div className="max-w-sm space-y-3">
          <BrandLogo />
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            Predict Returns. Understand Customers. Prevent Losses. Built as a cohesive decision
            intelligence platform using reproducible synthetic operational data clearly separated
            from public reference datasets.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-8 text-xs sm:grid-cols-3">
          <div className="space-y-2.5">
            <p className="font-display font-semibold text-[var(--text-primary)]">Product</p>
            <ul className="space-y-2 text-[var(--text-secondary)]">
              <li>
                <Link href="/features" className="hover:text-[var(--text-primary)]">
                  Features
                </Link>
              </li>
              <li>
                <Link href="/how-it-works" className="hover:text-[var(--text-primary)]">
                  How It Works
                </Link>
              </li>
              <li>
                <Link href="/app" className="hover:text-[var(--text-primary)]">
                  Interactive Demo
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <p className="font-display font-semibold text-[var(--text-primary)]">Engineering</p>
            <ul className="space-y-2 text-[var(--text-secondary)]">
              <li>
                <Link href="/case-study" className="hover:text-[var(--text-primary)]">
                  Case Study
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-[var(--text-primary)]">
                  Methodology
                </Link>
              </li>
              <li>
                <Link href="/system" className="hover:text-[var(--text-primary)]">
                  System Status
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <p className="font-display font-semibold text-[var(--text-primary)]">Access</p>
            <ul className="space-y-2 text-[var(--text-secondary)]">
              <li>
                <Link href="/login" className="hover:text-[var(--text-primary)]">
                  Sign in
                </Link>
              </li>
              <li>
                <Link href="/signup" className="hover:text-[var(--text-primary)]">
                  Create account
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div className="mx-auto mt-10 flex max-w-6xl flex-wrap items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-6 text-[11px] text-[var(--text-secondary)]">
        <p>© 2026 FitGuard AI · Demonstration platform (no real retailer data).</p>
        <p className="font-mono">Phase 4 · Obsidian &amp; Pink-Orange Sunset Design System</p>
      </div>
    </footer>
  );
}
