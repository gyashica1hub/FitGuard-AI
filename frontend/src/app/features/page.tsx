import { ArrowRight, CheckCircle2, Layers3 } from "lucide-react";

import { PublicFooter } from "@/components/public-footer";
import { PublicNavbar } from "@/components/public-navbar";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button-link";

const MODULES = [
  {
    num: "01",
    name: "Executive Intelligence Dashboard",
    tag: "Core BI",
    role: "Executives & Analysts",
    status: "Live",
  },
  {
    num: "02",
    name: "Intelligent Return Risk Prediction",
    tag: "ML + SHAP",
    role: "Product & Ops",
    status: "Live",
  },
  {
    num: "03",
    name: "AI Size & Fit Recommendation",
    tag: "Flagship",
    role: "Product & CX",
    status: "Live · Flagship",
  },
  {
    num: "04",
    name: "Return Root Cause Analysis Engine",
    tag: "Flagship",
    role: "Analysts & Brands",
    status: "Live · Flagship",
  },
  {
    num: "05",
    name: "Customer Review Intelligence (NLP)",
    tag: "Aspect NLP",
    role: "CX & Brand Managers",
    status: "Live",
  },
  {
    num: "06",
    name: "Return Cost & Financial Impact",
    tag: "Economics",
    role: "Finance & Leadership",
    status: "Live",
  },
  {
    num: "07",
    name: "What-If Scenario Simulator",
    tag: "Strategy",
    role: "Strategy & PMs",
    status: "Live",
  },
  {
    num: "08",
    name: "Anomaly Detection & Smart Alerts",
    tag: "Monitoring",
    role: "Supply Chain & Ops",
    status: "Live",
  },
  {
    num: "09",
    name: "Business Action Tracker",
    tag: "Workflow",
    role: "All Teams",
    status: "Live",
  },
  {
    num: "10",
    name: "AI Business Analyst Copilot",
    tag: "SQL-Guarded AI",
    role: "All Roles (Read-Only)",
    status: "Live",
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
                  MODULE {m.num} · {m.tag.toUpperCase()}
                </p>
                <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                  {m.name}
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">Primary role: {m.role}</p>
              </div>
              <Badge variant={m.tag === "Flagship" ? "sunset" : "emerald"}>{m.status}</Badge>
            </div>
          ))}
        </div>

        <div className="glass-panel flex flex-wrap items-center justify-between gap-4 rounded-3xl p-7">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-5 w-5 text-semantic-emerald" />
            <p className="text-sm text-[var(--text-primary)]">
              All 10 platform modules are live end-to-end across 20 normalized database tables, SQL
              analytical views, calibrated ML, NLP, and RBAC security.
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
