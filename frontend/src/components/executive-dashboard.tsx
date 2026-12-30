"use client";

import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Filter,
  Info,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Badge } from "@/components/ui/badge";
import {
  fetchDashboardBreakdowns,
  fetchDashboardFilters,
  fetchDashboardOverview,
  fetchDashboardTrends,
  formatINR,
  type DashboardBreakdownsResponse,
  type DashboardFilterOptions,
  type DashboardOverviewResponse,
  type DashboardQuery,
  type DashboardTrendsResponse,
} from "@/lib/dashboard-api";

// Strictly Zero-Blue Sunset Pink-Orange + Semantic Palette
const CHART_COLORS = ["#F43F8C", "#F97316", "#FB7185", "#FB923C", "#E11D48", "#F59E0B", "#10B981"];

function subtractDays(iso: string, days: number): string {
  const dt = new Date(`${iso}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() - days);
  return dt.toISOString().slice(0, 10);
}

interface KpiCardProps {
  label: string;
  value: string;
  sublabel?: string;
  delta?: number | null;
  deltaSuffix?: string;
  lowerIsBetter?: boolean;
  definition: string;
  highlight?: boolean;
}

function KpiCard({
  label,
  value,
  sublabel,
  delta,
  deltaSuffix = "%",
  lowerIsBetter = false,
  definition,
  highlight = false,
}: KpiCardProps) {
  const hasDelta = delta !== undefined && delta !== null;
  const isPositive = hasDelta ? (lowerIsBetter ? delta < 0 : delta > 0) : false;
  const isNegative = hasDelta ? (lowerIsBetter ? delta > 0 : delta < 0) : false;

  return (
    <article
      className={`glass-panel glass-card-hover flex flex-col justify-between gap-2.5 rounded-2xl p-4 sm:p-5 ${
        highlight ? "border-[var(--accent-primary)]/40" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-[var(--text-secondary)]">{label}</p>
        <span
          title={definition}
          aria-label={definition}
          className="cursor-help text-[var(--text-secondary)]/70 hover:text-[var(--accent-primary)]"
        >
          <Info className="h-3.5 w-3.5" />
        </span>
      </div>

      <p className="font-mono text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-2xl">
        {value}
      </p>

      <div className="flex flex-wrap items-center justify-between gap-2">
        {sublabel && <span className="text-[11px] text-[var(--text-secondary)]">{sublabel}</span>}
        {hasDelta ? (
          <span
            className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
              isPositive
                ? "bg-semantic-emerald/15 text-semantic-emerald"
                : isNegative
                  ? "bg-semantic-rose/15 text-semantic-rose"
                  : "bg-[var(--surface-elevated)] text-[var(--text-secondary)]"
            }`}
          >
            {delta > 0 ? (
              <ArrowUpRight className="h-3 w-3" />
            ) : delta < 0 ? (
              <ArrowDownRight className="h-3 w-3" />
            ) : null}
            {delta > 0 ? "+" : ""}
            {delta.toFixed(deltaSuffix === " pp" ? 2 : 1)}
            {deltaSuffix}
          </span>
        ) : (
          <span className="font-mono text-[10px] text-[var(--text-secondary)]/65">
            vs prev: N/A
          </span>
        )}
      </div>
    </article>
  );
}

function ChartTooltipStyle() {
  return {
    backgroundColor: "#140D10",
    border: "1px solid rgba(255,255,255,0.14)",
    borderRadius: "12px",
    color: "#FAF6F5",
    fontSize: "12px",
    boxShadow: "0 16px 40px -12px rgba(0,0,0,0.7)",
  };
}

export function ExecutiveDashboard() {
  const [options, setOptions] = useState<DashboardFilterOptions | null>(null);
  const [query, setQuery] = useState<DashboardQuery>({});
  const [granularity, setGranularity] = useState<"day" | "week" | "month">("week");
  const [overview, setOverview] = useState<DashboardOverviewResponse | null>(null);
  const [trends, setTrends] = useState<DashboardTrendsResponse | null>(null);
  const [breakdowns, setBreakdowns] = useState<DashboardBreakdownsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const activeFilterCount = useMemo(
    () => Object.values(query).filter((val) => Boolean(val)).length,
    [query]
  );

  useEffect(() => {
    fetchDashboardFilters()
      .then((opts) => {
        setOptions(opts);
        setQuery({
          start_date: subtractDays(opts.max_date, 89),
          end_date: opts.max_date,
        });
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Failed to load filter options.");
        setLoading(false);
      });
  }, []);

  const loadData = useCallback(async () => {
    if (!options) return;
    setLoading(true);
    setError(null);
    try {
      const [ov, tr, bd] = await Promise.all([
        fetchDashboardOverview(query),
        fetchDashboardTrends(query, granularity),
        fetchDashboardBreakdowns(query),
      ]);
      setOverview(ov);
      setTrends(tr);
      setBreakdowns(bd);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard data.");
    } finally {
      setLoading(false);
    }
  }, [options, query, granularity]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function applyPreset(days: number | "all") {
    if (!options) return;
    if (days === "all") {
      setQuery((prev) => ({
        ...prev,
        start_date: options.min_date,
        end_date: options.max_date,
      }));
      setGranularity("month");
      return;
    }
    setQuery((prev) => ({
      ...prev,
      start_date: subtractDays(options.max_date, days - 1),
      end_date: options.max_date,
    }));
    setGranularity(days <= 30 ? "day" : "week");
  }

  function resetFilters() {
    if (!options) return;
    setQuery({
      start_date: subtractDays(options.max_date, 89),
      end_date: options.max_date,
    });
    setGranularity("week");
  }

  const updateFilter = (key: keyof DashboardQuery, value: string) => {
    setQuery((prev) => ({ ...prev, [key]: value || undefined }));
  };

  if (error && !overview) {
    return (
      <div className="glass-panel flex flex-col items-start gap-4 rounded-3xl p-8">
        <div className="flex items-center gap-2 text-semantic-rose">
          <AlertTriangle className="h-5 w-5" />
          <h2 className="font-display text-lg font-semibold">Dashboard API Unavailable</h2>
        </div>
        <p className="text-sm text-[var(--text-secondary)]">
          Could not fetch live analytics from FastAPI: <span className="font-mono">{error}</span>
        </p>
        <button
          type="button"
          onClick={() => void loadData()}
          className="sunset-beam-cta inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Retry
        </button>
      </div>
    );
  }

  const curr = overview?.current;
  const deltas = overview?.deltas ?? {};

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="sunset">Phase 5 · SQL-Verified Live Analytics</Badge>
            <Badge variant="amber">Synthetic Demo Dataset</Badge>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Executive Intelligence <span className="text-sunset-gradient">Dashboard</span>
          </h1>
          {overview && (
            <p className="font-mono text-xs text-[var(--text-secondary)]">
              Window: {overview.start_date} → {overview.end_date} · Compared to{" "}
              {overview.prev_start_date} → {overview.prev_end_date}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { label: "30D", val: 30 },
              { label: "90D", val: 90 },
              { label: "6M", val: 180 },
              { label: "All 18M", val: "all" },
            ] as const
          ).map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => applyPreset(preset.val)}
              className="glass-pill rounded-full px-3 py-1.5 font-mono text-xs font-medium text-[var(--text-primary)] transition hover:border-[var(--accent-primary)]"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Multi-dimensional filter toolbar */}
      <section className="glass-panel rounded-2xl p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
            <Filter className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            Filters
            {activeFilterCount > 0 && (
              <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 font-mono text-[10px] text-[var(--accent-primary)]">
                {activeFilterCount} active
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <input
            type="date"
            aria-label="Start date"
            value={query.start_date ?? ""}
            min={options?.min_date}
            max={options?.max_date}
            onChange={(e) => updateFilter("start_date", e.target.value)}
            className="rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
          />
          <input
            type="date"
            aria-label="End date"
            value={query.end_date ?? ""}
            min={options?.min_date}
            max={options?.max_date}
            onChange={(e) => updateFilter("end_date", e.target.value)}
            className="rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
          />
          <select
            aria-label="Filter by brand"
            value={query.brand_code ?? ""}
            onChange={(e) => updateFilter("brand_code", e.target.value)}
            className="rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
          >
            <option value="">All Brands</option>
            {options?.brands.map((b) => (
              <option key={b.value} value={b.value}>
                {b.label}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by category"
            value={query.category_code ?? ""}
            onChange={(e) => updateFilter("category_code", e.target.value)}
            className="rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
          >
            <option value="">All Categories</option>
            {options?.categories.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by size"
            value={query.size ?? ""}
            onChange={(e) => updateFilter("size", e.target.value)}
            className="rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
          >
            <option value="">All Sizes</option>
            {options?.sizes.map((s) => (
              <option key={s} value={s}>
                Size {s}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by region"
            value={query.region ?? ""}
            onChange={(e) => updateFilter("region", e.target.value)}
            className="rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
          >
            <option value="">All Regions</option>
            {options?.regions.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by warehouse"
            value={query.warehouse_code ?? ""}
            onChange={(e) => updateFilter("warehouse_code", e.target.value)}
            className="rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
          >
            <option value="">All Warehouses</option>
            {options?.warehouses.map((w) => (
              <option key={w.value} value={w.value}>
                {w.label}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by payment method"
            value={query.payment_method ?? ""}
            onChange={(e) => updateFilter("payment_method", e.target.value)}
            className="rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
          >
            <option value="">All Payments</option>
            {options?.payment_methods.map((pm) => (
              <option key={pm} value={pm}>
                {pm}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by customer segment"
            value={query.customer_segment ?? ""}
            onChange={(e) => updateFilter("customer_segment", e.target.value)}
            className="rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
          >
            <option value="">All Segments</option>
            {options?.customer_segments.map((seg) => (
              <option key={seg} value={seg}>
                {seg}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by return reason"
            value={query.reason_code ?? ""}
            onChange={(e) => updateFilter("reason_code", e.target.value)}
            className="rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
          >
            <option value="">All Return Reasons</option>
            {options?.return_reasons.map((rr) => (
              <option key={rr.value} value={rr.value}>
                {rr.label}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Loading skeleton */}
      {loading && !curr ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="glass-panel h-28 animate-pulse rounded-2xl" />
          ))}
        </div>
      ) : curr && curr.total_orders === 0 ? (
        <div className="glass-panel rounded-3xl p-10 text-center">
          <p className="font-display text-lg font-semibold text-[var(--text-primary)]">
            No orders match the current filters
          </p>
          <p className="mt-2 text-xs text-[var(--text-secondary)]">
            Try widening the date range or clearing one of the dropdown filters.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="sunset-beam-cta mt-5 rounded-full px-4 py-2 text-xs font-semibold"
          >
            Reset Filters
          </button>
        </div>
      ) : curr ? (
        <div className={loading ? "opacity-65 transition-opacity" : "transition-opacity"}>
          {/* KPI Grid */}
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              label="Total Orders"
              value={curr.total_orders.toLocaleString("en-IN")}
              sublabel={`Delivered: ${curr.delivered_orders.toLocaleString("en-IN")}`}
              delta={deltas.total_orders_pct}
              definition="COUNT(DISTINCT order_id) across delivered and cancelled orders."
            />
            <KpiCard
              label="Item Return Rate"
              value={`${curr.return_rate_pct.toFixed(2)}%`}
              sublabel={`${curr.returned_items.toLocaleString("en-IN")} / ${curr.delivered_items.toLocaleString("en-IN")} items`}
              delta={deltas.return_rate_pp}
              deltaSuffix=" pp"
              lowerIsBetter
              highlight
              definition="100 × returned_items / delivered_items (excludes cancelled orders)."
            />
            <KpiCard
              label="Net Return Economic Loss"
              value={formatINR(curr.net_return_economic_loss_inr, true)}
              sublabel={`Handling: ${formatINR(curr.incremental_return_cost_inr, true)}`}
              delta={deltas.net_return_economic_loss_pct}
              lowerIsBetter
              highlight
              definition="(COGS - recovery_value) + fwd_shipping + packaging + reverse_shipping + processing + restocking. Zero double-counting."
            />
            <KpiCard
              label="Delivered Revenue"
              value={formatINR(curr.delivered_revenue_inr, true)}
              sublabel={`Retained: ${formatINR(curr.net_retained_revenue_inr, true)}`}
              delta={deltas.delivered_revenue_pct}
              definition="SUM(unit_price × quantity) on delivered items; Retained subtracts refunds."
            />
            <KpiCard
              label="Average Order Value"
              value={formatINR(curr.aov_inr)}
              sublabel={`Avoidable returns: ${curr.avoidable_return_share_pct}%`}
              delta={deltas.aov_pct}
              definition="delivered_revenue / delivered_orders."
            />
            <KpiCard
              label="Late Delivery Rate"
              value={`${curr.late_delivery_rate_pct.toFixed(2)}%`}
              sublabel={`Avg resolution: ${curr.avg_resolution_days ?? "—"}d`}
              delta={deltas.late_delivery_rate_pp}
              deltaSuffix=" pp"
              lowerIsBetter
              definition="Share of delivered orders arriving after promised_date (delay_days > 0)."
            />
            <KpiCard
              label="Cancellation Rate"
              value={`${curr.cancellation_rate_pct.toFixed(2)}%`}
              sublabel={`${curr.cancelled_orders.toLocaleString("en-IN")} cancelled`}
              delta={deltas.cancellation_rate_pp}
              deltaSuffix=" pp"
              lowerIsBetter
              definition="100 × cancelled_orders / total_orders."
            />
            <KpiCard
              label="Avg Review Rating"
              value={curr.avg_review_rating !== null ? `${curr.avg_review_rating} / 5` : "—"}
              sublabel={`Repeat customers: ${curr.repeat_customer_rate_pct}%`}
              delta={deltas.avg_review_rating_diff}
              deltaSuffix=" pts"
              definition="AVG(rating) on linked reviews within current filters."
            />
          </section>

          {/* Honest provenance / cost-basis footer strip */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)]/60 px-4 py-2.5 text-[11px] text-[var(--text-secondary)]">
            <span>
              Elevated-risk rule proxy (COD + ≥30% discount or slim fit):{" "}
              <strong className="font-mono text-[var(--text-primary)]">
                {curr.high_risk_proxy_items.toLocaleString("en-IN")} items (
                {curr.high_risk_proxy_pct}%)
              </strong>{" "}
              — replaced by ML predictions in Phase 6.
            </span>
            <span className="font-mono">
              Actual-recorded cost basis: {curr.actual_cost_basis_pct}% · Salvaged:{" "}
              {formatINR(curr.recovered_inventory_value_inr, true)}
            </span>
          </div>

          {/* Trend Chart */}
          <section className="glass-panel mt-6 rounded-3xl p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                  Return Rate &amp; Economic Loss Trend
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Track spikes directly across your active filter window
                </p>
              </div>
              <div className="glass-pill inline-flex rounded-full p-1">
                {(["day", "week", "month"] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGranularity(g)}
                    className={`rounded-full px-3 py-1 font-mono text-[11px] capitalize transition ${
                      granularity === g
                        ? "sunset-beam-cta font-semibold"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trends?.points ?? []}>
                  <defs>
                    <linearGradient id="returnRateFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#F43F8C" stopOpacity={0.38} />
                      <stop offset="95%" stopColor="#F97316" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(168,162,158,0.16)" />
                  <XAxis
                    dataKey="period"
                    tick={{ fontSize: 11, fill: "#9E9390" }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    yAxisId="rate"
                    tickFormatter={(v) => `${v}%`}
                    tick={{ fontSize: 11, fill: "#9E9390" }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    yAxisId="loss"
                    orientation="right"
                    tickFormatter={(v) => formatINR(Number(v), true)}
                    tick={{ fontSize: 11, fill: "#9E9390" }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip contentStyle={ChartTooltipStyle()} />
                  <Area
                    yAxisId="rate"
                    type="monotone"
                    dataKey="return_rate_pct"
                    name="Return Rate (%)"
                    stroke="#F43F8C"
                    strokeWidth={2.4}
                    fill="url(#returnRateFill)"
                  />
                  <Area
                    yAxisId="loss"
                    type="monotone"
                    dataKey="net_return_economic_loss_inr"
                    name="Net Loss (INR)"
                    stroke="#F97316"
                    strokeWidth={2}
                    fill="transparent"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Breakdown Charts Grid */}
          <section className="mt-6 grid gap-6 lg:grid-cols-2">
            {/* By Brand */}
            <div className="glass-panel rounded-3xl p-6">
              <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                Return Rate by Brand
              </h2>
              <p className="mb-4 text-xs text-[var(--text-secondary)]">
                Notice elevated rates in UrbanSutra &amp; Kaya Thread during Q4 2026
              </p>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={breakdowns?.by_brand ?? []} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(168,162,158,0.14)" />
                    <XAxis
                      type="number"
                      tickFormatter={(v) => `${v}%`}
                      tick={{ fontSize: 11, fill: "#9E9390" }}
                    />
                    <YAxis
                      type="category"
                      dataKey="label"
                      width={110}
                      tick={{ fontSize: 11, fill: "#9E9390" }}
                    />
                    <Tooltip contentStyle={ChartTooltipStyle()} />
                    <Bar dataKey="return_rate_pct" name="Return Rate (%)" radius={[0, 8, 8, 0]}>
                      {(breakdowns?.by_brand ?? []).map((_, idx) => (
                        <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* By Return Reason */}
            <div className="glass-panel rounded-3xl p-6">
              <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                Return Share by Reason
              </h2>
              <p className="mb-4 text-xs text-[var(--text-secondary)]">
                Percentage share of total returned items in active window
              </p>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={(breakdowns?.by_return_reason ?? []).slice(0, 7)}
                    layout="vertical"
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(168,162,158,0.14)" />
                    <XAxis
                      type="number"
                      tickFormatter={(v) => `${v}%`}
                      tick={{ fontSize: 11, fill: "#9E9390" }}
                    />
                    <YAxis
                      type="category"
                      dataKey="label"
                      width={165}
                      tick={{ fontSize: 10, fill: "#9E9390" }}
                    />
                    <Tooltip contentStyle={ChartTooltipStyle()} />
                    <Bar dataKey="return_rate_pct" name="Share (%)" radius={[0, 8, 8, 0]}>
                      {(breakdowns?.by_return_reason ?? []).slice(0, 7).map((_, idx) => (
                        <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* By Payment Method */}
            <div className="glass-panel rounded-3xl p-6">
              <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                Return Rate by Payment Method
              </h2>
              <p className="mb-4 text-xs text-[var(--text-secondary)]">
                Compare COD vs. Prepaid return behavior
              </p>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={breakdowns?.by_payment_method ?? []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(168,162,158,0.14)" />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#9E9390" }} />
                    <YAxis
                      tickFormatter={(v) => `${v}%`}
                      tick={{ fontSize: 11, fill: "#9E9390" }}
                    />
                    <Tooltip contentStyle={ChartTooltipStyle()} />
                    <Bar dataKey="return_rate_pct" name="Return Rate (%)" radius={[8, 8, 0, 0]}>
                      {(breakdowns?.by_payment_method ?? []).map((item, idx) => (
                        <Cell
                          key={idx}
                          fill={item.label === "COD" ? "#E11D48" : CHART_COLORS[(idx + 1) % 5]}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* By Warehouse & Delay */}
            <div className="glass-panel rounded-3xl p-6">
              <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                Warehouse Return Rate &amp; Avg Delay
              </h2>
              <p className="mb-4 text-xs text-[var(--text-secondary)]">
                Monitors fulfillment hub pressure across regions
              </p>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={breakdowns?.by_warehouse ?? []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(168,162,158,0.14)" />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#9E9390" }} />
                    <YAxis
                      tickFormatter={(v) => `${v}%`}
                      tick={{ fontSize: 11, fill: "#9E9390" }}
                    />
                    <Tooltip contentStyle={ChartTooltipStyle()} />
                    <Bar dataKey="return_rate_pct" name="Return Rate (%)" radius={[8, 8, 0, 0]}>
                      {(breakdowns?.by_warehouse ?? []).map((w, idx) => (
                        <Cell key={idx} fill={w.label === "WH-MUM" ? "#F97316" : "#FB7185"} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          {/* Top Risky SKUs Table */}
          <section className="glass-panel mt-6 overflow-hidden rounded-3xl p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                  Top High-Loss SKUs (Sample Guardrail: n ≥ 20)
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Ranked by Net Return Economic Loss (INR) within active filters
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[740px] text-left text-xs">
                <thead className="border-b border-[var(--border-subtle)] font-mono text-[10px] uppercase tracking-wider text-[var(--text-secondary)]">
                  <tr>
                    <th className="pb-3 pr-4">SKU</th>
                    <th className="pb-3 pr-4">Product</th>
                    <th className="pb-3 pr-4">Brand</th>
                    <th className="pb-3 pr-3">Size</th>
                    <th className="pb-3 pr-3 text-right">Delivered</th>
                    <th className="pb-3 pr-3 text-right">Returned</th>
                    <th className="pb-3 pr-3 text-right">Return %</th>
                    <th className="pb-3 pr-3 text-right">Size Ret.</th>
                    <th className="pb-3 pr-3 text-right">Qual. Ret.</th>
                    <th className="pb-3 text-right">Net Loss</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {(breakdowns?.top_risky_skus ?? []).map((sku) => (
                    <tr key={sku.sku} className="hover:bg-[var(--surface-elevated)]/40">
                      <td className="py-3 pr-4 font-mono font-medium text-[var(--accent-primary)]">
                        {sku.sku}
                      </td>
                      <td className="py-3 pr-4 text-[var(--text-primary)]">{sku.product_name}</td>
                      <td className="py-3 pr-4 text-[var(--text-secondary)]">{sku.brand_name}</td>
                      <td className="py-3 pr-3 font-mono">{sku.selected_size}</td>
                      <td className="py-3 pr-3 text-right font-mono">{sku.delivered_items}</td>
                      <td className="py-3 pr-3 text-right font-mono">{sku.returned_items}</td>
                      <td className="py-3 pr-3 text-right font-mono font-semibold text-semantic-rose">
                        {sku.return_rate_pct.toFixed(1)}%
                      </td>
                      <td className="py-3 pr-3 text-right font-mono">{sku.size_returns}</td>
                      <td className="py-3 pr-3 text-right font-mono">{sku.quality_returns}</td>
                      <td className="py-3 text-right font-mono font-semibold text-[var(--text-primary)]">
                        {formatINR(sku.net_return_economic_loss_inr)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
