import { FileText } from "lucide-react";

import { Badge } from "@/components/ui/badge";

const REPORTS = [
  {
    name: "Data Quality & Integrity Report",
    path: "reports/data_quality_report.md",
    summary: "60,000 orders, 75,486 delivered items, 0 integrity violations, SC-01/SC-02 z-tests.",
  },
  {
    name: "Return Risk ML Evaluation Report",
    path: "reports/ml_evaluation_report.md",
    summary: "Chronological holdout comparing LR, DT, RF (Champion PR-AUC 0.4684), and XGBoost.",
  },
  {
    name: "NLP Aspect & Sentiment Report",
    path: "reports/nlp_evaluation_report.json",
    summary: "TF-IDF + Logistic Regression vs. ComplementNB on 28,287 linked reviews.",
  },
  {
    name: "Executive KPI Dictionary",
    path: "docs/KPI_DICTIONARY.md",
    summary: "Exact formulas, denominators, and zero double-counting accounting definitions.",
  },
  {
    name: "Dataset Inventory & License Audit",
    path: "docs/DATASET_INVENTORY.md",
    summary: "Public dataset licenses (CC0, CC BY 4.0, CC BY-NC-SA 4.0) separated from synthetic.",
  },
  {
    name: "Standalone SQL & BI Case Study",
    path: "database/analytics_queries.sql",
    summary: "CTEs, window functions, Pareto loss, Kitagawa mix-shift SQL & Excel/Power BI guide.",
  },
];

export default function ReportsPage() {
  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <Badge variant="sunset">
          <FileText className="h-3.5 w-3.5" />
          Generated Documentation &amp; Artifacts
        </Badge>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
          Reports &amp; <span className="text-sunset-gradient">Methodology Index</span>
        </h1>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {REPORTS.map((r) => (
          <article key={r.path} className="glass-panel space-y-2 rounded-2xl p-5">
            <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
              {r.name}
            </h2>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{r.summary}</p>
            <p className="font-mono text-[11px] text-[var(--accent-primary)]">{r.path}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
