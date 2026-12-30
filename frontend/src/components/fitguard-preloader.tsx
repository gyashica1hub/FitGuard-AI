"use client";

import { useEffect, useState } from "react";

const STATUS_STEPS = [
  "Scanning return vectors…",
  "Calibrating fit intelligence…",
  "Workspace ready",
];

/**
 * Theme-aware 3D FitGuard AI logo analysis preloader.
 * Runs only once on initial page load/reload (never blocks SPA sidebar navigation).
 * Respects `prefers-reduced-motion` and uses pure GPU CSS 3D for 0ms startup cost.
 */
export function FitGuardPreloader() {
  const [phase, setPhase] = useState<"visible" | "fading" | "done">("visible");
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    if (reduced) {
      const quick = window.setTimeout(() => setPhase("done"), 180);
      return () => window.clearTimeout(quick);
    }

    const t1 = window.setTimeout(() => setStepIdx(1), 360);
    const t2 = window.setTimeout(() => setStepIdx(2), 760);
    const tFade = window.setTimeout(() => setPhase("fading"), 980);
    const tDone = window.setTimeout(() => setPhase("done"), 1500);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(tFade);
      window.clearTimeout(tDone);
    };
  }, []);

  if (phase === "done") return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading FitGuard AI"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[var(--surface-canvas)] transition-all duration-500 ${
        phase === "fading" ? "pointer-events-none scale-[1.03] opacity-0" : "opacity-100"
      }`}
    >
      {/* Subtle radial pink-orange halo matching active theme */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 42% 36% at 50% 48%, rgba(244, 63, 140, 0.16), rgba(249, 115, 22, 0.10) 45%, transparent 74%)",
        }}
      />

      {/* 3D Logo Cube + Orbiting Analysis Rings */}
      <div className="fg-loader-stage relative flex h-36 w-36 items-center justify-center">
        {/* Orbit ring 1 */}
        <div aria-hidden="true" className="fg-orbit-ring fg-orbit-a" />
        {/* Orbit ring 2 */}
        <div aria-hidden="true" className="fg-orbit-ring fg-orbit-b" />

        {/* Vertical scanning laser plane */}
        <div aria-hidden="true" className="fg-scan-beam" />

        {/* True CSS 3D FitGuard isometric cube */}
        <div aria-hidden="true" className="fg-cube">
          <span className="fg-face fg-front" />
          <span className="fg-face fg-back" />
          <span className="fg-face fg-right" />
          <span className="fg-face fg-left" />
          <span className="fg-face fg-top" />
          <span className="fg-face fg-bottom" />
          {/* Inner glowing core */}
          <span className="fg-core" />
        </div>
      </div>

      {/* Brand wordmark + analysis status */}
      <div className="relative mt-6 flex flex-col items-center gap-2 text-center">
        <p className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)]">
          FitGuard <span className="text-sunset-gradient">AI</span>
        </p>
        <p className="h-4 font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--text-secondary)]">
          {STATUS_STEPS[stepIdx]}
        </p>

        {/* Sleek sunset progress track */}
        <div className="mt-2 h-[3px] w-48 overflow-hidden rounded-full bg-[var(--border-subtle)]">
          <div className="fg-progress-bar h-full rounded-full" />
        </div>
      </div>
    </div>
  );
}
