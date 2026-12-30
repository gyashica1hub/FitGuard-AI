import { FileBarChart2 } from "lucide-react";

import { PublicFooter } from "@/components/public-footer";
import { PublicNavbar } from "@/components/public-navbar";
import { Badge } from "@/components/ui/badge";

const SCENARIOS = [
  {
    id: "SC-01",
    title: "UrbanSutra Slim-Fit Sizing Drift",
    finding: "30.06% → 54.79% return rate post-Nov 2026 (n=721, z=12.539, p < 0.0001)",
    action: "Audit batch B-2026-Q4 measurements & show pre-purchase size-up guidance.",
  },
  {
    id: "SC-02",
    title: "WH-MUM + SwiftRoute SLA Degradation",
    finding: "0.37d → 3.51d avg delay; return rate 26.52% → 46.85% (z=15.428, p < 0.0001)",
    action: "Rebalance carrier allocation away from SwiftRoute on West COD lanes.",
  },
  {
    id: "SC-03",
    title: "Kaya Thread Dresses Quality Defect",
    finding: "Batch B-2026-Q3 stitching/fabric complaints correlated with damaged QC grades.",
    action: "Hold defective lot for QC inspection & evaluate vendor SLA chargeback.",
  },
  {
    id: "SC-04",
    title: "Deccan Drape Color / Photo Mismatch",
    finding: "Low description clarity (0.38–0.44) drives appearance-mismatch returns.",
    action: "Re-shoot color-calibrated imagery & clarify fabric sheen in listing copy.",
  },
  {
    id: "SC-05",
    title: "Mitti & Co. Order-Mix Shift Illusion",
    finding:
      "Higher Q4 COD & heavy-discount share elevates blended return rate without quality drop.",
    action: "Use Kitagawa decomposition before blaming product quality teams.",
  },
];

export default function CaseStudyPage() {
  return (
    <div className="fitguard-stage flex min-h-screen flex-col">
      <PublicNavbar />
      <main className="mx-auto w-full max-w-5xl flex-1 space-y-12 px-6 py-14">
        <div className="max-w-3xl space-y-4">
          <Badge variant="amber">
            <FileBarChart2 className="h-3.5 w-3.5" />
            Synthetic Dataset Case Study · Seed 42
          </Badge>
          <h1 className="font-display text-4xl font-bold tracking-tight text-[var(--text-primary)] sm:text-5xl">
            Verified operational scenarios inside our dataset.
          </h1>
          <p className="text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
            Every figure below is computed directly from our Phase 3 seeded dataset (
            <span className="font-mono">60,000</span> orders ·{" "}
            <span className="font-mono">75,486</span> delivered items ·{" "}
            <span className="font-mono">data_source = &apos;synthetic&apos;</span>). Public
            reference datasets (Women&apos;s Clothing Reviews, ModCloth/RentTheRunway, Olist) are
            documented separately in <span className="font-mono">docs/DATASET_INVENTORY.md</span>.
          </p>
        </div>

        <div className="space-y-4">
          {SCENARIOS.map((sc) => (
            <article key={sc.id} className="glass-panel rounded-3xl p-6 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-[var(--accent-primary)]">
                  {sc.id}
                </span>
                <Badge variant="neutral">Ground Truth Scenario</Badge>
              </div>
              <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                {sc.title}
              </h2>
              <p className="text-sm text-[var(--text-primary)]/90">{sc.finding}</p>
              <p className="text-xs text-[var(--text-secondary)]">
                <span className="font-medium text-semantic-emerald">Expected action:</span>{" "}
                {sc.action}
              </p>
            </article>
          ))}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
