"use client";

import { Download, FileSpreadsheet, FileText, Printer } from "lucide-react";
import { useEffect, useState } from "react";

import { BrandLogo } from "@/components/brand-logo";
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
    category: "Data Integrity",
    summary: "61,800+ orders, 0 integrity violations, and verified scenario benchmarks.",
  },
  {
    name: "Return Risk Model Evaluation",
    category: "Risk Intelligence",
    summary: "Chronological holdout comparing four predictive models with calibrated scores.",
  },
  {
    name: "Customer Review Analysis Report",
    category: "Review Intelligence",
    summary: "Aspect-based complaint classification and sentiment benchmarks across reviews.",
  },
  {
    name: "Executive KPI Definitions",
    category: "Metric Guide",
    summary: "Exact formulas, denominators, and zero double-counting accounting definitions.",
  },
  {
    name: "Public Reference Dataset Audit",
    category: "Data Governance",
    summary: "Permitted public benchmark datasets kept separate from demo operations data.",
  },
  {
    name: "Return Analytics Case Study",
    category: "Business Case Study",
    summary: "Multi-dimensional loss analysis, mix-shift breakdowns, and executive takeaways.",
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

  const selectedBrandLabel =
    brandCode === ""
      ? "All Brands (Portfolio)"
      : (filters?.brands.find((b) => b.value === brandCode)?.label ?? brandCode);

  const generatedOn = new Date().toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const handleExportBrands = () => {
    if (!breakdowns) return;
    downloadCsv(
      `fitguard_brand_summary_${brandCode || "all"}.csv`,
      [
        "Brand",
        "Delivered Items",
        "Returned Items",
        "Return Rate (%)",
        "Delivered Revenue (INR)",
        "Net Return Loss (INR)",
      ],
      breakdowns.by_brand.map((b) => [
        b.label,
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
        "Delivered Items",
        "Returned Items",
        "Return Rate (%)",
        "Delivered Revenue (INR)",
        "Net Return Loss (INR)",
      ],
      breakdowns.by_channel.map((c) => [
        c.label,
        c.delivered_items,
        c.returned_items,
        c.return_rate_pct,
        c.delivered_revenue_inr,
        c.net_return_economic_loss_inr,
      ])
    );
  };

  const curr = overview?.current;
  const topReason = breakdowns?.by_return_reason[0];
  const topSku = breakdowns?.top_risky_skus[0];

  return (
    <div className="space-y-6 print:space-y-3">
      {/* Screen Header (hidden in PDF so dedicated letterhead renders cleanly) */}
      <div className="flex flex-wrap items-start justify-between gap-4 print:hidden">
        <div className="space-y-1.5">
          <Badge variant="sunset">
            <FileText className="h-3.5 w-3.5" />
            Executive Exports
          </Badge>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Reports &amp; <span className="text-sunset-gradient">Boardroom Brief</span>
          </h1>
          <p className="max-w-2xl text-xs text-[var(--text-secondary)]">
            Download spreadsheet-ready CSV files for Excel or Power BI, or save a crisp, formatted
            PDF executive brief for team meetings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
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

      {/* Print-Only Professional Letterhead */}
      <header className="hidden border-b-2 border-[#DB2777] pb-3 print:flex print:items-start print:justify-between">
        <div className="space-y-1">
          <BrandLogo />
          <h1 className="pt-1 font-display text-2xl font-bold text-[#1A1012]">
            Executive Return Performance Brief
          </h1>
          <p className="text-xs text-[#6B5855]">
            Scope: <strong>{selectedBrandLabel}</strong> · Period:{" "}
            <strong>
              {overview ? `${overview.start_date} to ${overview.end_date}` : "Latest 90 Days"}
            </strong>
          </p>
        </div>
        <div className="text-right text-xs text-[#6B5855]">
          <p className="font-semibold text-[#1A1012]">Prepared {generatedOn}</p>
          <p className="mt-0.5 text-[11px]">Demo &amp; Uploaded Store Data</p>
        </div>
      </header>

      {/* Live Executive Snapshot */}
      <section className="glass-panel space-y-5 rounded-3xl p-6 print:space-y-3 print:rounded-xl print:p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
              Summary Snapshot
            </h2>
            <p className="text-[11px] text-[var(--text-secondary)]">
              {overview
                ? `${overview.start_date} → ${overview.end_date} · ${selectedBrandLabel}`
                : "Loading latest period…"}
            </p>
          </div>
          <Badge variant="emerald" className="print:hidden">
            Live Store Data
          </Badge>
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
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 print:grid-cols-4">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/70 p-4 print:rounded-lg print:bg-white print:p-3">
              <p className="text-[11px] font-medium text-[#6B5855]">Total Orders</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#1A1012] dark:text-[var(--text-primary)] print:text-xl print:text-[#1A1012]">
                {curr.total_orders.toLocaleString("en-IN")}
              </p>
              <p className="mt-0.5 text-[10px] text-[#6B5855]">
                {curr.delivered_orders.toLocaleString("en-IN")} delivered
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/70 p-4 print:rounded-lg print:bg-white print:p-3">
              <p className="text-[11px] font-medium text-[#6B5855]">Return Rate</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#DB2777] print:text-xl print:text-[#DB2777]">
                {curr.return_rate_pct}%
              </p>
              <p className="mt-0.5 text-[10px] text-[#6B5855]">
                {curr.returned_items.toLocaleString("en-IN")} items returned
              </p>
            </div>
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/70 p-4 print:rounded-lg print:bg-white print:p-3">
              <p className="text-[11px] font-medium text-[#6B5855]">Revenue Kept</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#059669] print:text-xl print:text-[#059669]">
                {formatINR(curr.net_retained_revenue_inr, true)}
              </p>
              <p className="mt-0.5 text-[10px] text-[#6B5855]">After refunds</p>
            </div>
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/70 p-4 print:rounded-lg print:bg-white print:p-3">
              <p className="text-[11px] font-medium text-[#6B5855]">Return Loss</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#E11D48] print:text-xl print:text-[#E11D48]">
                {formatINR(curr.net_return_economic_loss_inr, true)}
              </p>
              <p className="mt-0.5 text-[10px] text-[#6B5855]">Shipping, handling &amp; damage</p>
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

      {/* Executive Key Takeaways */}
      {curr && (
        <section className="glass-panel space-y-2.5 rounded-3xl p-6 print:space-y-1.5 print:rounded-xl print:p-3.5">
          <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
            Key Takeaways
          </h2>
          <ul className="list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-[var(--text-secondary)] print:text-[#3D2F2C]">
            <li>
              <strong>Overall return rate is {curr.return_rate_pct}%</strong> across{" "}
              {curr.total_orders.toLocaleString("en-IN")} orders, resulting in{" "}
              <strong>{formatINR(curr.net_return_economic_loss_inr, true)}</strong> in total return
              losses.
            </li>
            {topReason && (
              <li>
                <strong>Top return reason:</strong> {topReason.label} (
                {topReason.returned_items.toLocaleString("en-IN")} items,{" "}
                {topReason.return_rate_pct}% of all returns).
              </li>
            )}
            {topSku && (
              <li>
                <strong>Highest-priority item to review:</strong> {topSku.brand_name}{" "}
                {topSku.product_name} (Size {topSku.selected_size}) at{" "}
                <strong>{topSku.return_rate_pct}%</strong> return rate.
              </li>
            )}
            <li>
              <strong>Late deliveries:</strong> {curr.late_delivery_rate_pct}% of orders arrived
              late (average refund resolution: {curr.avg_resolution_days ?? "—"} days).
            </li>
          </ul>
        </section>
      )}

      {/* Top Priority Products Table */}
      {breakdowns && breakdowns.top_risky_skus.length > 0 && (
        <section className="glass-panel overflow-hidden rounded-3xl p-6 print:rounded-xl print:p-3.5">
          <h2 className="mb-3 font-display text-base font-semibold text-[var(--text-primary)] print:mb-1.5 print:text-sm">
            Top Products Needing Attention
          </h2>
          <div className="overflow-x-auto print:overflow-visible">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] text-[10px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                <tr>
                  <th className="pb-2 pr-3">Product</th>
                  <th className="pb-2 pr-3">Brand</th>
                  <th className="pb-2 pr-3 text-center">Size</th>
                  <th className="pb-2 pr-3 text-right">Orders</th>
                  <th className="pb-2 pr-3 text-right">Return %</th>
                  <th className="pb-2 text-right">Est. Loss</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {breakdowns.top_risky_skus.slice(0, 6).map((s, idx) => (
                  <tr
                    key={`${s.sku}-${s.selected_size}`}
                    className={idx >= 5 ? "print:hidden" : ""}
                  >
                    <td className="py-2 pr-3 font-medium text-[var(--text-primary)] print:py-1 print:text-[11px]">
                      {s.product_name}
                      <span className="block font-mono text-[10px] font-normal text-[var(--text-secondary)]">
                        {s.sku}
                      </span>
                    </td>
                    <td className="py-2 pr-3 text-[var(--text-secondary)] print:py-1 print:text-[11px]">
                      {s.brand_name}
                    </td>
                    <td className="py-2 pr-3 text-center font-mono print:py-1 print:text-[11px]">
                      {s.selected_size}
                    </td>
                    <td className="py-2 pr-3 text-right font-mono print:py-1 print:text-[11px]">
                      {s.delivered_items}
                    </td>
                    <td className="py-2 pr-3 text-right font-mono font-semibold text-[#E11D48] print:py-1 print:text-[11px]">
                      {s.return_rate_pct}%
                    </td>
                    <td className="py-2 text-right font-mono print:py-1 print:text-[11px]">
                      {formatINR(s.net_return_economic_loss_inr, true)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Print-Only Return Reason Summary + Footer */}
      {breakdowns && breakdowns.by_return_reason.length > 0 && (
        <section className="hidden rounded-xl border border-[#E5DAD6] bg-white p-3.5 print:block print:break-inside-avoid">
          <h2 className="mb-1.5 font-display text-sm font-semibold text-[#1A1012]">
            Main Reasons Customers Returned Orders
          </h2>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E5DAD6] text-[10px] font-semibold uppercase tracking-wide text-[#6B5855]">
              <tr>
                <th className="pb-1.5">Reason</th>
                <th className="pb-1.5 text-right">Returned Items</th>
                <th className="pb-1.5 text-right">Share</th>
                <th className="pb-1.5 text-right">Est. Loss</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0E8E5]">
              {breakdowns.by_return_reason.slice(0, 5).map((r) => (
                <tr key={r.label}>
                  <td className="py-1 text-[#1A1012]">{r.label}</td>
                  <td className="py-1 text-right font-mono">{r.returned_items}</td>
                  <td className="py-1 text-right font-mono">{r.return_rate_pct}%</td>
                  <td className="py-1 text-right font-mono">
                    {formatINR(r.net_return_economic_loss_inr, true)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2.5 border-t border-[#E5DAD6] pt-2 text-[10px] text-[#6B5855]">
            Generated by FitGuard AI · Recommended next steps: verify size charts for top-returning
            items, review carrier delivery delays, and track progress inside the Business Action
            Tracker.
          </p>
        </section>
      )}

      {/* Documentation & Methodology Index (screen only) */}
      <div className="grid gap-4 sm:grid-cols-2 print:hidden">
        {ARTIFACT_REPORTS.map((r) => (
          <article key={r.name} className="glass-panel space-y-2 rounded-2xl p-5">
            <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
              {r.name}
            </h2>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{r.summary}</p>
            <p className="text-[11px] font-medium text-[var(--accent-primary)]">{r.category}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
