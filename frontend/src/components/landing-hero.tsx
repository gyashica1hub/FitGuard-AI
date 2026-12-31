"use client";

import { motion } from "framer-motion";
import { ArrowRight, CheckCircle2, ShieldAlert, ShieldCheck, Sparkles } from "lucide-react";
import { useState } from "react";

import { HeroParcelStage } from "@/components/hero-parcel-stage";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button-link";

function AuroraBeams({ protectedMode }: { protectedMode: boolean }) {
  return (
    <svg
      viewBox="0 0 1440 520"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-[260px] -z-0 h-[420px] w-full opacity-90 sm:top-[285px]"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient
          id="beamLeft"
          x1="0"
          y1="60"
          x2="720"
          y2="280"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor={protectedMode ? "#10B981" : "#F43F8C"} stopOpacity="0" />
          <stop offset="55%" stopColor={protectedMode ? "#10B981" : "#F43F8C"} stopOpacity="0.65" />
          <stop
            offset="100%"
            stopColor={protectedMode ? "#34D399" : "#FB7185"}
            stopOpacity="0.85"
          />
        </linearGradient>
        <linearGradient
          id="beamRight"
          x1="1440"
          y1="60"
          x2="720"
          y2="280"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor={protectedMode ? "#34D399" : "#F97316"} stopOpacity="0" />
          <stop offset="55%" stopColor={protectedMode ? "#10B981" : "#F97316"} stopOpacity="0.65" />
          <stop
            offset="100%"
            stopColor={protectedMode ? "#34D399" : "#FB923C"}
            stopOpacity="0.85"
          />
        </linearGradient>
        <linearGradient
          id="beamSpine"
          x1="720"
          y1="220"
          x2="720"
          y2="520"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor={protectedMode ? "#34D399" : "#FB7185"} stopOpacity="0.9" />
          <stop offset="65%" stopColor={protectedMode ? "#10B981" : "#F97316"} stopOpacity="0.55" />
          <stop offset="100%" stopColor={protectedMode ? "#10B981" : "#F97316"} stopOpacity="0" />
        </linearGradient>
        <filter id="beamBlur" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="14" />
        </filter>
      </defs>

      <g filter="url(#beamBlur)">
        <path d="M-40 40 C 260 120, 470 210, 720 235" stroke="url(#beamLeft)" strokeWidth="26" />
        <path d="M1480 40 C 1180 120, 970 210, 720 235" stroke="url(#beamRight)" strokeWidth="26" />
        <path d="M720 220 L720 510" stroke="url(#beamSpine)" strokeWidth="18" />
      </g>

      <path
        d="M-20 42 C 260 122, 470 210, 720 235"
        stroke="url(#beamLeft)"
        strokeWidth="2.2"
        strokeOpacity="0.85"
      />
      <path
        d="M1460 42 C 1180 122, 970 210, 720 235"
        stroke="url(#beamRight)"
        strokeWidth="2.2"
        strokeOpacity="0.85"
      />
      <path d="M720 235 L720 490" stroke="url(#beamSpine)" strokeWidth="2" strokeOpacity="0.8" />
    </svg>
  );
}

export function LandingHero() {
  const [protectedMode, setProtectedMode] = useState(false);

  return (
    <section className="relative overflow-hidden px-6 pb-20 pt-8 sm:pt-12">
      <AuroraBeams protectedMode={protectedMode} />

      <div className="relative z-10 mx-auto flex max-w-5xl flex-col items-center text-center">
        {/* 3D Interactive Parcel Focal Point */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.65, ease: "easeOut" }}
          className="w-full max-w-xl"
        >
          <HeroParcelStage protectedMode={protectedMode} />
        </motion.div>

        {/* Interactive Mode Switch */}
        <div
          role="group"
          aria-label="Preview parcel protection mode"
          className="glass-pill -mt-2 inline-flex items-center gap-1 rounded-full p-1"
        >
          <button
            type="button"
            onClick={() => setProtectedMode(false)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
              !protectedMode
                ? "sunset-beam-cta"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            Unmitigated Risk
          </button>
          <button
            type="button"
            onClick={() => setProtectedMode(true)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
              protectedMode
                ? "bg-semantic-emerald px-3.5 py-1.5 text-[#041108] shadow-[0_0_24px_-4px_rgba(16,185,129,0.55)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            FitGuard Protected
          </button>
        </div>

        {/* Hero Copy */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.12 }}
          className="mt-7 space-y-5"
        >
          <Badge variant="sunset">
            <Sparkles className="h-3 w-3" />
            Fashion E-Commerce Return Intelligence
          </Badge>

          <h1 className="mx-auto max-w-3xl font-display text-4xl font-bold leading-[1.06] tracking-tight text-[var(--text-primary)] sm:text-6xl">
            AI-powered <span className="text-sunset-gradient">return prevention</span> platform.
          </h1>

          <p className="mx-auto max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
            Predict avoidable returns before dispatch, isolate root causes behind abnormal spikes,
            recommend accurate garment sizes, and quantify every business intervention—backed by
            explainable ML and auditable SQL analytics.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <ButtonLink href="/app" variant="primary" size="lg">
              Explore Live Demo
              <ArrowRight className="h-4 w-4" />
            </ButtonLink>
            <ButtonLink href="/case-study" variant="glass" size="lg">
              Read Case Study
            </ButtonLink>
          </div>
          <p className="font-mono text-[11px] text-[var(--text-secondary)]">
            No login required for Demo Mode · Drag the 3D parcel above to inspect
          </p>
        </motion.div>

        {/* Converging-beam showcase card (honestly marked as preview) */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.24 }}
          className="glass-panel mt-14 w-full max-w-xl rounded-3xl p-5 text-left sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3.5">
            <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
              Demo Example · Sample Data
            </span>
            {protectedMode ? (
              <Badge variant="emerald">
                <CheckCircle2 className="h-3 w-3" />
                Size Guidance Active
              </Badge>
            ) : (
              <Badge variant="rose">
                <ShieldAlert className="h-3 w-3" />
                High Return Risk
              </Badge>
            )}
          </div>

          <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p className="font-display text-base font-semibold text-[var(--text-primary)]">
                UrbanSutra Tailored Cotton Kurta
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                Slim Fit ·{" "}
                {protectedMode ? (
                  <span className="font-medium text-semantic-emerald">
                    Suggested Size L (better fit)
                  </span>
                ) : (
                  <span className="font-medium text-[var(--accent-primary)]">
                    Selected Size M (runs small)
                  </span>
                )}
              </p>
            </div>

            <div className="shrink-0 text-left sm:text-right">
              <p className="font-mono text-xl font-bold text-[var(--text-primary)]">₹2,199</p>
              <p className="text-[11px] text-[var(--text-secondary)]">
                {protectedMode ? "Helpful tip before checkout" : "Common issue: Too tight"}
              </p>
            </div>
          </div>

          <div className="mt-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/70 p-3.5 text-xs leading-relaxed text-[var(--text-secondary)]">
            {protectedMode ? (
              <>
                <span className="font-semibold text-semantic-emerald">How FitGuard helps:</span>{" "}
                Show a friendly tip (&ldquo;Runs slightly tight — try Size L&rdquo;) before checkout
                and double-check the size chart with the supplier.
              </>
            ) : (
              <>
                <span className="font-semibold text-[var(--accent-primary)]">What happened:</span>{" "}
                Returns on Slim-fit Kurtas &amp; Trousers (sizes M &amp; L) jumped from{" "}
                <span className="font-mono text-[var(--text-primary)]">30%</span> to{" "}
                <span className="font-mono text-[var(--text-primary)]">55%</span> after Nov 2026
                because buyers found them too tight.
              </>
            )}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
