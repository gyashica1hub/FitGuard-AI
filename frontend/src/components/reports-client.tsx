"use client";

import { Download, FileSpreadsheet, FileText, Printer } from "lucide-react";
import { useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { CustomSelect } from "@/components/ui/custom-select";
import {
  fetchDashboardBreakdowns,
  fetchDashboardFilters,
  fetchDashboardOverview,
  formatINR,
  type DashboardBreakdownsResponse,
  type DashboardFilterOptions,
  type DashboardOverviewResponse,
} from "@/lib/dashboard-api";

const ARTIFACT_REPORTS = [
  {
    name: "Data Quality & Integrity Report",
    path: "reports/data_quality_report.md",
    summary: "61,800+ orders, 0 integrity violations, SC-01/SC-02 z-tests and provenance split.",
  },
  {
    name: "Return Risk ML Evaluation Report",
    path: "reports/ml_evaluation_report.md",
    summary: "Chronological holdout comparing LR, DT, RF (Champion PR-AUC 0.4684), and XGBoost.",
  },
  {
    name: "NLP Aspect & Sentiment Report",
    path: "reports/nlp_evaluation_report.json",
    summary: "TF-IDF + Logistic Regression vs. ComplementNB on linked customer reviews.",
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

function csvCell(val: string | number | null | undefined): string {
  const s = String(val ?? "");
  return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

function downloadCsv(filename: string, headers: string[], rows: (string | number | null)[][]) {
  const lines = [headers.map(csvCell).join(","), ...rows.map((r) => r.map(csvCell).join(","))].join(
    "\n"
  );
  const blob = new Blob([lines], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function ReportsClient() {
  const [filters, setFilters] = useState<DashboardFilterOptions | null>(null);
  const [brandCode, setBrandCode] = useState("");
  const [overview, setOverview] = useState<DashboardOverviewResponse | null>(null);
  const [breakdowns, setBreakdowns] = useState<DashboardBreakdownsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardFilters()
      .then(setFilters)
      .catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const q = brandCode ? { brand_code: brandCode } : {};
    Promise.all([fetchDashboardOverview(q), fetchDashboardBreakdowns(q)])
      .then(([ov, bd]) => {
        setOverview(ov);
        setBreakdowns(bd);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [brandCode]);

  const handleExportBrands = () => {
    if (!breakdowns) return;
    downloadCsv(
      `fitguard_brand_summary_${brandCode || "all"}.csv`,
      [
        "Brand",
        "Code",
        "Delivered Items",
        "Returned Items",
        "Return Rate (%)",
        "Delivered Revenue (INR)",
        "Net Return Loss (INR)",
      ],
      breakdowns.by_brand.map((b) => [
        b.label,
        b.sublabel ?? "",
        b.delivered_items,
        b.returned_items,
        b.return_rate_pct,
        b.delivered_revenue_inr,
        b.net_return_economic_loss_inr,
      ])
    );
  };

  const handleExportSkus = () => {
    if (!breakdowns) return;
    downloadCsv(
      `fitguard_top_risky_skus_${brandCode || "all"}.csv`,
      [
        "SKU",
        "Product",
        "Brand",
        "Category",
        "Size",
        "Delivered Items",
        "Returned Items",
        "Return Rate (%)",
        "Size Returns",
        "Quality Returns",
        "Net Economic Loss (INR)",
      ],
      breakdowns.top_risky_skus.map((s) => [
        s.sku,
        s.product_name,
        s.brand_name,
        s.category_name,
        s.selected_size,
        s.delivered_items,
        s.returned_items,
        s.return_rate_pct,
        s.size_returns,
        s.quality_returns,
        s.net_return_economic_loss_inr,
      ])
    );
  };

  const handleExportChannels = () => {
    if (!breakdowns) return;
    downloadCsv(
      `fitguard_channel_summary_${brandCode || "all"}.csv`,
      [
        "Channel",
        "Channel Key",
        "Delivered Items",
        "Returned Items",
        "Return Rate (%)",
        "Delivered Revenue (INR)",
        "Net Return Loss (INR)",
      ],
      breakdowns.by_channel.map((c) => [
        c.label,
        c.sublabel ?? "",
        c.delivered_items,
        c.returned_items,
        c.return_rate_pct,
        c.delivered_revenue_inr,
        c.net_return_economic_loss_inr,
      ])
    );
  };

  const curr = overview?.current;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <Badge variant="sunset">
            <FileText className="h-3.5 w-3.5" />
            Executive Exports &amp; Documentation
          </Badge>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Reports &amp; <span className="text-sunset-gradient">Boardroom Brief</span>
          </h1>
          <p className="max-w-2xl text-xs text-[var(--text-secondary)]">
            Generate live CSV exports for Excel / Power BI or print a clean PDF executive brief
            directly from SQL-verified database views.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 print:hidden">
          <CustomSelect
            ariaLabel="Filter report by brand"
            value={brandCode}
            onChange={setBrandCode}
            className="min-w-[185px]"
            options={[{ value: "", label: "All Brands (Portfolio)" }, ...(filters?.brands ?? [])]}
          />
          <button
            type="button"
            onClick={() => window.print()}
            className="sunset-beam-cta inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold"
          >
            <Printer className="h-3.5 w-3.5" />
            Print / Save PDF Brief
          </button>
        </div>
      </div>

      {/* Live Executive Snapshot */}
      <section className="glass-panel space-y-5 rounded-3xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
              Live Executive Snapshot
            </h2>
            <p className="font-mono text-[11px] text-[var(--text-secondary)]">
              {overview
                ? `Window: ${overview.start_date} → ${overview.end_date} · Scope: ${brandCode || "All Brands"}`
                : "Loading latest window…"}
            </p>
          </div>
          <Badge variant="emerald">SQL-Verified View</Badge>
        </div>

        {loading || !curr ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-20 animate-pulse rounded-2xl bg-[var(--surface-elevated)]"
              />
            ))}
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/70 p-4">
              <p className="text-[11px] text-[var(--text-secondary)]">Total Orders</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[var(--text-primary)]">
                {curr.total_orders.toLocaleString("en-IN")}
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/70 p-4">
              <p className="text-[11px] text-[var(--text-secondary)]">Return Rate</p>
              <p className="text-sunset-gradient mt-1 font-mono text-2xl font-bold">
                {curr.return_rate_pct}%
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/70 p-4">
              <p className="text-[11px] text-[var(--text-secondary)]">Net Retained Revenue</p>
              <p className="mt-1 font-mono text-2xl font-bold text-semantic-emerald">
                {formatINR(curr.net_retained_revenue_inr, true)}
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/70 p-4">
              <p className="text-[11px] text-[var(--text-secondary)]">Net Economic Return Loss</p>
              <p className="mt-1 font-mono text-2xl font-bold text-semantic-rose">
                {formatINR(curr.net_return_economic_loss_inr, true)}
              </p>
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-3 border-t border-[var(--border-subtle)] pt-4 print:hidden">
          <button
            type="button"
            disabled={!breakdowns}
            onClick={handleExportBrands}
            className="glass-pill inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] disabled:opacity-50"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            Export Brand Summary CSV
          </button>
          <button
            type="button"
            disabled={!breakdowns}
            onClick={handleExportSkus}
            className="glass-pill inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            Export Top Risky SKUs CSV
          </button>
          <button
            type="button"
            disabled={!breakdowns}
            onClick={handleExportChannels}
            className="glass-pill inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] disabled:opacity-50"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-semantic-emerald" />
            Export Channel Performance CSV
          </button>
        </div>
      </section>

      {/* Printable top risky SKUs summary */}
      {breakdowns && breakdowns.top_risky_skus.length > 0 && (
        <section className="glass-panel overflow-hidden rounded-3xl p-6">
          <h2 className="mb-3 font-display text-base font-semibold text-[var(--text-primary)]">
            Top Priority Risky SKUs (Included in PDF Brief)
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] font-mono text-[10px] uppercase text-[var(--text-secondary)]">
                <tr>
                  <th className="pb-2 pr-3">SKU</th>
                  <th className="pb-2 pr-3">Brand</th>
                  <th className="pb-2 pr-3">Product</th>
                  <th className="pb-2 pr-3 text-right">Return %</th>
                  <th className="pb-2 text-right">Net Loss</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {breakdowns.top_risky_skus.slice(0, 6).map((s) => (
                  <tr key={`${s.sku}-${s.selected_size}`}>
                    <td className="py-2 pr-3 font-mono text-[var(--accent-primary)]">{s.sku}</td>
                    <td className="py-2 pr-3 text-[var(--text-primary)]">{s.brand_name}</td>
                    <td className="py-2 pr-3 text-[var(--text-secondary)]">{s.product_name}</td>
                    <td className="py-2 pr-3 text-right font-mono text-semantic-rose">
                      {s.return_rate_pct}%
                    </td>
                    <td className="py-2 text-right font-mono">
                      {formatINR(s.net_return_economic_loss_inr, true)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Repository Artifacts Index */}
      <div className="grid gap-4 sm:grid-cols-2 print:hidden">
        {ARTIFACT_REPORTS.map((r) => (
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
