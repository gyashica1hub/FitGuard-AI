"use client";

import { motion } from "framer-motion";
import {
  Activity,
  ArrowRight,
  BarChart3,
  Bot,
  Calculator,
  ClipboardCheck,
  Database,
  MessageSquareText,
  Ruler,
  SearchCheck,
  ShieldAlert,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button-link";

const WORKFLOW_STEPS = [
  {
    step: "01",
    question: "What is happening?",
    title: "Monitor Returns & KPIs",
    desc: "Track return rates, refunds, incremental handling cost, SLA delays, and period-over-period shifts with documented SQL formulas.",
    icon: BarChart3,
  },
  {
    step: "02",
    question: "Why is it happening?",
    title: "Isolate Root Causes",
    desc: "Separate genuine within-segment spikes from order-mix shifts (e.g., COD surges) using Wilson CIs, z-tests, Pareto loss, and NLP reviews.",
    icon: SearchCheck,
  },
  {
    step: "03",
    question: "What happens next?",
    title: "Predict & Prevent",
    desc: "Estimate pre-purchase return risk (SHAP-explained) and recommend brand-calibrated garment sizes before dispatch.",
    icon: Ruler,
  },
  {
    step: "04",
    question: "Did the fix work?",
    title: "Simulate & Track Action",
    desc: "Estimate ROI across conservative/expected/optimistic scenarios, assign owners, and compare pre- vs. post-intervention performance.",
    icon: ClipboardCheck,
  },
];

const CAPABILITIES = [
  {
    title: "Root Cause Analysis Engine",
    phase: "Phase 8 · Flagship",
    desc: "Kitagawa mix-vs-rate decomposition, minimum sample guardrails, statistical significance, and SKU drill-downs.",
    icon: Activity,
  },
  {
    title: "Intelligent Return Risk ML",
    phase: "Phase 6",
    desc: "Chronological holdout, zero target leakage, calibrated probabilities, cost-sensitive thresholds, and per-order SHAP drivers.",
    icon: ShieldAlert,
  },
  {
    title: "AI Size & Fit Recommendation",
    phase: "Phase 7 · Flagship",
    desc: "Brand-specific size charts, fit ease rules (slim/regular/oversized), cold-start handling, and transparent fit reasoning.",
    icon: Ruler,
  },
  {
    title: "Customer Review Intelligence",
    phase: "Phase 9",
    desc: "Sentiment & 10-aspect complaint classification linking anonymized review evidence directly to return spikes.",
    icon: MessageSquareText,
  },
  {
    title: "Cost & What-If Simulator",
    phase: "Phase 10",
    desc: "Zero double-counting unit economics separating actual vs. estimated costs with transparent ROI uncertainty bands.",
    icon: Calculator,
  },
  {
    title: "SQL-Validated AI Copilot",
    phase: "Phase 12",
    desc: "Read-only analytical query layer with AST SQL validation, typed tools, evidence citations, and zero invented metrics.",
    icon: Bot,
  },
];

const DATASET_PROOF = [
  { value: "60,000", label: "Synthetic Orders", sub: "18 months (Jul 2025 – Dec 2026)" },
  { value: "27.99%", label: "Item Return Rate", sub: "21,127 / 75,486 delivered items" },
  { value: "20", label: "Normalized Tables", sub: "PostgreSQL & SQLite Alembic schema" },
  { value: "0", label: "Integrity Violations", sub: "Verified across 7 automated checks" },
];

export function LandingSections() {
  return (
    <div className="space-y-24 px-6">
      <div className="sunset-divider mx-auto max-w-5xl" />

      {/* Closed-loop workflow */}
      <section className="mx-auto max-w-6xl space-y-12">
        <div className="max-w-2xl space-y-3">
          <Badge variant="sunset">Closed-Loop Decision Intelligence</Badge>
          <h2 className="font-display text-3xl font-bold tracking-tight text-[var(--text-primary)] sm:text-4xl">
            From raw return spikes to tracked business outcomes.
          </h2>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
            Every FitGuard AI module connects into one operational sequence—never a disconnected
            pile of charts or generic dashboards.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {WORKFLOW_STEPS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <motion.article
                key={item.step}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.45, delay: idx * 0.06 }}
                className="glass-panel glass-card-hover flex flex-col gap-4 rounded-3xl p-6"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-primary)]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="font-mono text-xs text-[var(--text-secondary)]">
                    {item.step}
                  </span>
                </div>
                <p className="font-mono text-[11px] uppercase tracking-wide text-[var(--accent-primary)]">
                  {item.question}
                </p>
                <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                  {item.title}
                </h3>
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{item.desc}</p>
              </motion.article>
            );
          })}
        </div>
      </section>

      {/* Capabilities grid */}
      <section className="mx-auto max-w-6xl space-y-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl space-y-3">
            <Badge variant="neutral">10 Cohesive Modules</Badge>
            <h2 className="font-display text-3xl font-bold tracking-tight text-[var(--text-primary)] sm:text-4xl">
              Engineered for real fashion retail operations.
            </h2>
          </div>
          <ButtonLink href="/features" variant="glass" size="sm">
            View Full Module Matrix
            <ArrowRight className="h-3.5 w-3.5" />
          </ButtonLink>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {CAPABILITIES.map((cap, idx) => {
            const Icon = cap.icon;
            return (
              <motion.article
                key={cap.title}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.45, delay: idx * 0.05 }}
                className="glass-panel glass-card-hover space-y-4 rounded-3xl p-6"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-[var(--accent-primary)]/25 bg-[var(--accent-soft)] text-[var(--accent-primary)]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                    {cap.phase}
                  </span>
                </div>
                <h3 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                  {cap.title}
                </h3>
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{cap.desc}</p>
              </motion.article>
            );
          })}
        </div>
      </section>

      {/* Real Phase 3 dataset proof strip (honestly labeled) */}
      <section className="mx-auto max-w-6xl">
        <div className="glass-panel rounded-3xl p-8 sm:p-10">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-6">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 font-mono text-xs text-[var(--accent-primary)]">
                <Database className="h-4 w-4" />
                Verified Phase 3 Database Footprint
              </div>
              <h2 className="font-display text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
                Transparent synthetic scale built for rigorous testing.
              </h2>
            </div>
            <Badge variant="amber">Clearly Labeled Synthetic Data</Badge>
          </div>

          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {DATASET_PROOF.map((stat) => (
              <div key={stat.label} className="space-y-1">
                <p className="text-sunset-gradient font-mono text-3xl font-bold tracking-tight sm:text-4xl">
                  {stat.value}
                </p>
                <p className="font-display text-sm font-semibold text-[var(--text-primary)]">
                  {stat.label}
                </p>
                <p className="text-xs text-[var(--text-secondary)]">{stat.sub}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="mx-auto max-w-5xl text-center">
        <div className="glass-panel relative overflow-hidden rounded-3xl px-6 py-14 sm:px-12">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 -bottom-24 mx-auto h-56 max-w-xl rounded-full blur-3xl"
            style={{
              background:
                "linear-gradient(90deg, rgba(244,63,140,0.32) 0%, rgba(249,115,22,0.32) 100%)",
            }}
          />
          <div className="relative z-10 space-y-5">
            <h2 className="font-display text-3xl font-bold tracking-tight text-[var(--text-primary)] sm:text-4xl">
              Step inside the FitGuard AI workspace.
            </h2>
            <p className="mx-auto max-w-xl text-sm text-[var(--text-secondary)]">
              Explore the 5-group workspace shell now, inspect live API health in System Status, or
              review the architecture and dataset methodology.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <ButtonLink href="/app" variant="primary" size="lg">
                Open Workspace Shell
                <ArrowRight className="h-4 w-4" />
              </ButtonLink>
              <ButtonLink href="/system" variant="glass" size="lg">
                Check Live API Status
              </ButtonLink>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
