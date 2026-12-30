import { ShieldCheck } from "lucide-react";

import { PublicFooter } from "@/components/public-footer";
import { PublicNavbar } from "@/components/public-navbar";
import { Badge } from "@/components/ui/badge";

const ROLES = [
  "Business Analyst",
  "Customer Experience Manager",
  "Product Manager",
  "Supply Chain Manager",
  "Brand Manager",
  "Administrator",
];

const STACK = [
  {
    layer: "Frontend",
    value: "Next.js 15 · React 19 · TypeScript · Tailwind · Framer Motion · R3F",
  },
  { layer: "Backend", value: "Python 3.11 · FastAPI · Pydantic v2 · SQLAlchemy 2.0 · Alembic" },
  { layer: "Database", value: "PostgreSQL (Prod/Docker) & SQLite (Zero-setup Dev) · 20 Tables" },
  { layer: "ML & Stats", value: "Scikit-learn · XGBoost · SHAP · SciPy · Statsmodels · Pandas" },
  { layer: "AI Copilot", value: "Typed Tool-Calling + sqlglot AST Validator + Read-Only DB Role" },
  {
    layer: "Quality & CI",
    value: "Pytest · Ruff · ESLint · Prettier · TypeScript · GitHub Actions",
  },
];

export default function AboutPage() {
  return (
    <div className="fitguard-stage flex min-h-screen flex-col">
      <PublicNavbar />
      <main className="mx-auto w-full max-w-5xl flex-1 space-y-12 px-6 py-14">
        <div className="max-w-3xl space-y-4">
          <Badge variant="sunset">
            <ShieldCheck className="h-3.5 w-3.5" />
            Architecture &amp; Integrity
          </Badge>
          <h1 className="font-display text-4xl font-bold tracking-tight text-[var(--text-primary)] sm:text-5xl">
            Built for honesty, rigor, and real business decisions.
          </h1>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
            FitGuard AI never fabricates retailer metrics, never joins incompatible public datasets
            row-by-row, and never deploys opaque black-box scores without explanations and
            sample-size guardrails.
          </p>
        </div>

        <section className="glass-panel rounded-3xl p-7">
          <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
            Technology Stack
          </h2>
          <div className="mt-5 divide-y divide-[var(--border-subtle)]">
            {STACK.map((item) => (
              <div
                key={item.layer}
                className="flex flex-col gap-1 py-3.5 sm:flex-row sm:justify-between"
              >
                <span className="font-mono text-xs text-[var(--accent-primary)]">{item.layer}</span>
                <span className="text-sm text-[var(--text-primary)]">{item.value}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="glass-panel rounded-3xl p-7">
          <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
            Designed Around 6 Operational Roles
          </h2>
          <div className="mt-4 flex flex-wrap gap-2.5">
            {ROLES.map((role) => (
              <Badge key={role} variant="neutral" className="px-3.5 py-1.5 text-xs">
                {role}
              </Badge>
            ))}
          </div>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
