import { ArrowRight, GitBranch } from "lucide-react";

import { PublicFooter } from "@/components/public-footer";
import { PublicNavbar } from "@/components/public-navbar";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button-link";

const STAGES = [
  {
    idx: "01",
    title: "Data Provenance & Ingestion",
    desc: "Order, shipment, return, size-chart, and review records live in a normalized 20-table schema with strict `data_source` tags separating real public reference sets from reproducible synthetic operations data.",
  },
  {
    idx: "02",
    title: "Detection & Root Cause Isolation",
    desc: "Rolling statistical monitors raise alerts only above minimum sample floors (n ≥ 30). Root Cause Analysis computes Wilson CIs, z-tests, Pareto loss, and separates mix shift from within-segment rate spikes.",
  },
  {
    idx: "03",
    title: "Preventive AI (Never Punitive)",
    desc: "Pre-purchase risk scoring (chronological split, zero leakage, SHAP explanations) and brand-normalized fit recommendations nudge helpful sizing guidance—never unfairly blocking shoppers.",
  },
  {
    idx: "04",
    title: "Unit Economics, Simulation & Action",
    desc: "Refunds, resale recovery, reverse shipping, and processing costs are modeled without double-counting. Teams simulate conservative/expected/optimistic ROI and track fixes through resolution.",
  },
];

export default function HowItWorksPage() {
  return (
    <div className="fitguard-stage flex min-h-screen flex-col">
      <PublicNavbar />
      <main className="mx-auto w-full max-w-5xl flex-1 space-y-12 px-6 py-14">
        <div className="max-w-3xl space-y-4">
          <Badge variant="sunset">
            <GitBranch className="h-3.5 w-3.5" />
            End-to-End Pipeline
          </Badge>
          <h1 className="font-display text-4xl font-bold tracking-tight text-[var(--text-primary)] sm:text-5xl">
            How <span className="text-sunset-gradient">FitGuard AI</span> works.
          </h1>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
            From raw transactional events to statistically verified root causes, preventive
            recommendations, and measurable post-intervention review.
          </p>
        </div>

        <div className="space-y-5">
          {STAGES.map((stage) => (
            <div
              key={stage.idx}
              className="glass-panel flex flex-col gap-3 rounded-3xl p-7 sm:flex-row sm:items-start sm:gap-6"
            >
              <span className="text-sunset-gradient font-mono text-2xl font-bold">{stage.idx}</span>
              <div className="space-y-2">
                <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
                  {stage.title}
                </h2>
                <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{stage.desc}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="flex justify-center pt-4">
          <ButtonLink href="/case-study" variant="primary" size="lg">
            Inspect Verified Data Case Study
            <ArrowRight className="h-4 w-4" />
          </ButtonLink>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
