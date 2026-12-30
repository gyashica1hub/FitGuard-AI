import { ArrowRight, CheckCircle2, Layers3 } from "lucide-react";

import { PublicFooter } from "@/components/public-footer";
import { PublicNavbar } from "@/components/public-navbar";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button-link";

const MODULES = [
  {
    num: "01",
    name: "Executive Intelligence Dashboard",
    phase: 5,
    role: "Executives & Analysts",
    status: "Next (Phase 5)",
  },
  {
    num: "02",
    name: "Intelligent Return Risk Prediction",
    phase: 6,
    role: "Product & Ops",
    status: "Planned",
  },
  {
    num: "03",
    name: "AI Size & Fit Recommendation",
    phase: 7,
    role: "Product & CX",
    status: "Planned",
  },
  {
    num: "04",
    name: "Return Root Cause Analysis Engine",
    phase: 8,
    role: "Analysts & Brands",
    status: "Planned · Flagship",
  },
  {
    num: "05",
    name: "Customer Review Intelligence (NLP)",
    phase: 9,
    role: "CX & Brand Managers",
    status: "Planned",
  },
  {
    num: "06",
    name: "Return Cost & Financial Impact",
    phase: 10,
    role: "Finance & Leadership",
    status: "Planned",
  },
  {
    num: "07",
    name: "What-If Scenario Simulator",
    phase: 10,
    role: "Strategy & PMs",
    status: "Planned",
  },
  {
    num: "08",
    name: "Anomaly Detection & Smart Alerts",
    phase: 8,
    role: "Supply Chain & Ops",
    status: "Planned",
  },
  { num: "09", name: "Business Action Tracker", phase: 11, role: "All Teams", status: "Planned" },
  {
    num: "10",
    name: "AI Business Analyst Copilot",
    phase: 12,
    role: "All Roles (Read-Only)",
    status: "Planned",
  },
];

export default function FeaturesPage() {
  return (
    <div className="fitguard-stage flex min-h-screen flex-col">
      <PublicNavbar />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-12 px-6 py-14">
        <div className="max-w-3xl space-y-4">
          <Badge variant="sunset">
            <Layers3 className="h-3.5 w-3.5" />
            Platform Capabilities
          </Badge>
          <h1 className="font-display text-4xl font-bold tracking-tight text-[var(--text-primary)] sm:text-5xl">
            Ten modules built as <span className="text-sunset-gradient">one closed loop</span>.
          </h1>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
            FitGuard AI intentionally sequences KPI reporting, causal investigation, ML risk
            prevention, customer feedback NLP, cost modeling, and action tracking on one unified
            database schema.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {MODULES.map((m) => (
            <div
              key={m.num}
              className="glass-panel glass-card-hover flex items-start justify-between gap-4 rounded-2xl p-5"
            >
              <div className="space-y-1.5">
                <p className="font-mono text-xs text-[var(--accent-primary)]">
                  MODULE {m.num} · TARGET PHASE {m.phase}
                </p>
                <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                  {m.name}
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">Primary role: {m.role}</p>
              </div>
              <Badge variant={m.phase === 5 ? "sunset" : "neutral"}>{m.status}</Badge>
            </div>
          ))}
        </div>

        <div className="glass-panel flex flex-wrap items-center justify-between gap-4 rounded-3xl p-7">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-5 w-5 text-semantic-emerald" />
            <p className="text-sm text-[var(--text-primary)]">
              Phases 1–3 foundations are already complete (20 tables, 60k synthetic orders, SQL
              views, 9/9 Pytest pass).
            </p>
          </div>
          <ButtonLink href="/app" variant="primary" size="md">
            Preview Workspace
            <ArrowRight className="h-4 w-4" />
          </ButtonLink>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
