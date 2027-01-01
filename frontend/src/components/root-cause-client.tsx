"use client";

import { Activity, AlertTriangle, Clock, SearchCheck, ShieldCheck, Star } from "lucide-react";
import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Badge } from "@/components/ui/badge";
import { CustomSelect } from "@/components/ui/custom-select";
import { formatINR } from "@/lib/dashboard-api";
import {
  fetchDrilldownEvidence,
  fetchMixDecomposition,
  fetchRcaAnalysis,
  fetchReturnLagCurve,
  type DrilldownEvidenceResponse,
  type MixDecompositionResponse,
  type RcaAnalyzeResponse,
  type ReturnLagCurveResponse,
} from "@/lib/rca-api";

const TOOLTIP_STYLE = {
  backgroundColor: "#140D10",
  border: "1px solid rgba(255,255,255,0.14)",
  borderRadius: "12px",
  color: "#FAF6F5",
  fontSize: "12px",
};

const DIMENSIONS = [
  { value: "style_code", label: "Style / Product" },
  { value: "sku", label: "SKU (Size Level)" },
  { value: "brand", label: "Brand" },
  { value: "category", label: "Category" },
  { value: "warehouse", label: "Warehouse" },
  { value: "carrier", label: "Delivery Carrier" },
  { value: "size", label: "Size" },
  { value: "payment_method", label: "Payment Method" },
  { value: "region", label: "Region" },
];

export function RootCauseClient() {
  const [dimension, setDimension] = useState("style_code");
  const [minSample, setMinSample] = useState(30);
  const [matureOnly, setMatureOnly] = useState(true);
  const [lagBrand, setLagBrand] = useState("ALL");
  const [lagData, setLagData] = useState<ReturnLagCurveResponse | null>(null);
  const [rca, setRca] = useState<RcaAnalyzeResponse | null>(null);
  const [mixBrand, setMixBrand] = useState("BR-MTC");
  const [mixData, setMixData] = useState<MixDecompositionResponse | null>(null);
  const [drill, setDrill] = useState<DrilldownEvidenceResponse | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    fetchRcaAnalysis(dimension, minSample, matureOnly)
      .then((res) => {
        setRca(res);
        if (res.contributors[0]) {
          setSelectedKey(res.contributors[0].segment_key);
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load RCA."));
  }, [dimension, minSample, matureOnly]);

  useEffect(() => {
    fetchReturnLagCurve(lagBrand)
      .then(setLagData)
      .catch(() => {});
  }, [lagBrand]);

  useEffect(() => {
    fetchMixDecomposition(mixBrand, "payment_group")
      .then(setMixData)
      .catch(() => {});
  }, [mixBrand]);

  useEffect(() => {
    if (!selectedKey) return;
    fetchDrilldownEvidence(dimension, selectedKey)
      .then(setDrill)
      .catch(() => {});
  }, [dimension, selectedKey]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="sunset">
              <SearchCheck className="h-3.5 w-3.5" />
              Flagship Root Cause Engine
            </Badge>
            <Badge variant="neutral">Verified Spike Ranking</Badge>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Return <span className="text-sunset-gradient">Root Cause Analysis</span>
          </h1>
          <p className="max-w-2xl text-xs text-[var(--text-secondary)]">
            Find which products, brands, sizes, or warehouses caused returns to jump — and click any
            row to see the real customer complaints behind it.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <CustomSelect
            ariaLabel="Group results by"
            value={dimension}
            onChange={setDimension}
            className="min-w-[180px]"
            triggerClassName="bg-[var(--surface-card)]"
            options={DIMENSIONS.map((d) => ({ value: d.value, label: `Group by: ${d.label}` }))}
          />
          <CustomSelect
            ariaLabel="Minimum orders"
            value={String(minSample)}
            onChange={(val) => setMinSample(Number(val))}
            className="min-w-[140px]"
            triggerClassName="bg-[var(--surface-card)]"
            options={[
              { value: "20", label: "Min 20 orders" },
              { value: "30", label: "Min 30 orders" },
              { value: "75", label: "Min 75 orders" },
              { value: "150", label: "Min 150 orders" },
            ]}
          />
          <button
            type="button"
            onClick={() => setMatureOnly((prev) => !prev)}
            title="Wait for each category's full 10–14 day return window before scoring a batch, so brand-new deliveries don't make return rates look artificially low."
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition ${
              matureOnly
                ? "border-[var(--accent-primary)]/50 bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                : "border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Mature Orders Only: {matureOnly ? "On" : "Off"}</span>
          </button>
        </div>
      </div>

      {rca && rca.immature_items_count > 0 && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-2.5 text-xs ${
            matureOnly
              ? "border-semantic-emerald/35 bg-semantic-emerald/10 text-semantic-emerald"
              : "border-semantic-amber/35 bg-semantic-amber/10 text-semantic-amber"
          }`}
        >
          <span className="inline-flex items-center gap-2">
            <Clock className="h-3.5 w-3.5 shrink-0" />
            {matureOnly ? (
              <span>
                <strong>Fair Comparison Active:</strong> Holding back{" "}
                <strong>{rca.immature_items_count.toLocaleString("en-IN")}</strong> recent orders
                still inside their 10–14 day return window (as of {rca.as_of_date}).
              </span>
            ) : (
              <span>
                <strong>Heads up:</strong>{" "}
                <strong>{rca.immature_items_count.toLocaleString("en-IN")}</strong> recent orders
                are still inside their return window — return rates for new items may look lower
                than final numbers.
              </span>
            )}
          </span>
        </div>
      )}

      {error && (
        <div className="glass-panel flex items-center gap-2 rounded-2xl p-4 text-xs text-semantic-rose">
          <AlertTriangle className="h-4 w-4" />
          <span>{error}</span>
        </div>
      )}

      {rca && (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="glass-panel rounded-2xl p-4">
            <p className="text-[11px] text-[var(--text-secondary)]">Before (Normal Period)</p>
            <p className="mt-1 font-mono text-2xl font-bold text-[var(--text-primary)]">
              {rca.overall.baseline_rate_pct}%
            </p>
            <p className="font-mono text-[10px] text-[var(--text-secondary)]">
              {rca.baseline_window}
            </p>
          </div>
          <div className="glass-panel rounded-2xl p-4">
            <p className="text-[11px] text-[var(--text-secondary)]">Now (Recent Period)</p>
            <p className="mt-1 font-mono text-2xl font-bold text-semantic-rose">
              {rca.overall.current_rate_pct}%
            </p>
            <p className="font-mono text-[10px] text-[var(--text-secondary)]">
              {rca.current_window}
            </p>
          </div>
          <div className="glass-panel rounded-2xl p-4">
            <p className="text-[11px] text-[var(--text-secondary)]">Extra Returns</p>
            <p className="text-sunset-gradient mt-1 font-mono text-2xl font-bold">
              +{Math.round(rca.overall.excess_returns).toLocaleString("en-IN")}
            </p>
            <p className="text-[10px] text-[var(--text-secondary)]">
              {rca.overall.delta_pp >= 0 ? "+" : ""}
              {rca.overall.delta_pp} pts higher than before
            </p>
          </div>
          <div className="glass-panel rounded-2xl p-4">
            <p className="text-[11px] text-[var(--text-secondary)]">Small Samples Hidden</p>
            <p className="mt-1 font-mono text-2xl font-bold text-semantic-emerald">
              {rca.skipped_low_volume_segments}
            </p>
            <p className="text-[10px] text-[var(--text-secondary)]">
              Skipped (under {rca.min_sample} orders)
            </p>
          </div>
        </section>
      )}

      {/* Ranked Contributors Table + Evidence Drill-Down */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="glass-panel overflow-hidden rounded-3xl p-6 lg:col-span-8">
          <h2 className="mb-1 font-display text-base font-semibold text-[var(--text-primary)]">
            Biggest Return Drivers
          </h2>
          <p className="mb-4 text-[11px] text-[var(--text-secondary)]">
            Click any row to see the main return reasons and customer feedback on the right. Small
            items with too few orders are filtered out automatically.
          </p>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] font-mono text-[10px] uppercase tracking-wider text-[var(--text-secondary)]">
                <tr>
                  <th className="pb-3 pr-3">Item</th>
                  <th className="pb-3 pr-3 text-right">Before</th>
                  <th className="pb-3 pr-3 text-right">Now</th>
                  <th className="pb-3 pr-3 text-right">Change</th>
                  <th className="pb-3 pr-3 text-right">Extra Ret.</th>
                  <th className="pb-3 pr-3 text-right">Share</th>
                  <th className="pb-3 text-right">Signal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {(rca?.contributors ?? []).slice(0, 12).map((c) => {
                  const selected = c.segment_key === selectedKey;
                  return (
                    <tr
                      key={c.segment_key}
                      onClick={() => setSelectedKey(c.segment_key)}
                      className={`cursor-pointer transition ${
                        selected
                          ? "bg-[var(--accent-soft)]"
                          : "hover:bg-[var(--surface-elevated)]/40"
                      }`}
                    >
                      <td className="py-3 pr-3 font-medium text-[var(--text-primary)]">
                        {c.segment_label}
                        <span className="block text-[10px] text-[var(--text-secondary)]">
                          {c.current_n} orders · Est. loss {formatINR(c.excess_loss_inr, true)}
                        </span>
                      </td>
                      <td className="py-3 pr-3 text-right font-mono">{c.baseline_rate_pct}%</td>
                      <td
                        className="py-3 pr-3 text-right font-mono font-medium"
                        title={`95% range: ${c.current_ci_low}%–${c.current_ci_high}%`}
                      >
                        {c.current_rate_pct}%
                      </td>
                      <td
                        className={`py-3 pr-3 text-right font-mono font-semibold ${
                          c.delta_pp > 0 ? "text-semantic-rose" : "text-semantic-emerald"
                        }`}
                      >
                        {c.delta_pp > 0 ? "+" : ""}
                        {c.delta_pp} pts
                      </td>
                      <td className="py-3 pr-3 text-right font-mono font-semibold">
                        {c.excess_returns > 0 ? "+" : ""}
                        {Math.round(c.excess_returns)}
                      </td>
                      <td className="py-3 pr-3 text-right font-mono">{c.pareto_share_pct}%</td>
                      <td className="py-3 text-right">
                        <span title={`z-score: ${c.z_score}`}>
                          <Badge variant={c.statistically_significant ? "rose" : "neutral"}>
                            {c.statistically_significant ? "Real Spike" : "Normal"}
                          </Badge>
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Evidence Panel */}
        <section className="glass-panel space-y-4 rounded-3xl p-6 lg:col-span-4">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-[var(--accent-primary)]" />
            <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
              Why It Happened
            </h2>
          </div>
          {drill ? (
            <>
              <p className="font-mono text-[11px] text-[var(--accent-primary)]">
                {drill.segment_key} · {drill.window}
              </p>

              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                  Top Return Reasons
                </p>
                {drill.top_reasons.map((r) => (
                  <div
                    key={r.reason}
                    className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/70 px-3 py-2 text-xs"
                  >
                    <span className="truncate pr-2 text-[var(--text-primary)]">{r.reason}</span>
                    <span className="shrink-0 font-mono text-[11px] text-[var(--accent-primary)]">
                      {r.count}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                  Anonymized Low-Rating Reviews
                </p>
                {drill.sample_reviews.length === 0 ? (
                  <p className="text-xs text-[var(--text-secondary)]">No reviews in this slice.</p>
                ) : (
                  drill.sample_reviews.map((rv, i) => (
                    <div
                      key={i}
                      className="space-y-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/70 p-3 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[var(--text-primary)]">{rv.title}</span>
                        <span className="inline-flex items-center gap-0.5 font-mono text-[10px] text-semantic-amber">
                          <Star className="h-3 w-3 fill-current" />
                          {rv.rating}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)]">{rv.text}</p>
                    </div>
                  ))
                )}
              </div>
            </>
          ) : (
            <p className="text-xs text-[var(--text-secondary)]">
              Click any segment row to inspect return reasons &amp; review evidence.
            </p>
          )}
        </section>
      </div>

      {/* Return Speed Lag Curve (Day 1 to Day 14 — Right-Censoring Safe) */}
      <section className="glass-panel rounded-3xl p-6">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="emerald">
                <Clock className="h-3.5 w-3.5" />
                Matched-Age Comparison
              </Badge>
            </div>
            <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
              Return Speed Curve (Day 1 to Day 14 After Delivery)
            </h2>
            <p className="max-w-2xl text-xs text-[var(--text-secondary)]">
              Even before a fresh batch finishes its full 14-day return window, this compares Day-3
              and Day-7 return rates against past Day-3 and Day-7 averages — catching sizing issues
              early without undercounting new orders.
            </p>
          </div>
          <CustomSelect
            ariaLabel="Return speed brand"
            value={lagBrand}
            onChange={setLagBrand}
            className="min-w-[190px]"
            triggerClassName="bg-[var(--surface-card)]"
            options={[
              { value: "ALL", label: "All Brands" },
              { value: "BR-URS", label: "UrbanSutra (Sizing)" },
              { value: "BR-MTC", label: "Mitti & Co." },
              { value: "BR-KYT", label: "Kaya Thread" },
              { value: "BR-DCD", label: "Deccan Drape" },
              { value: "BR-NRW", label: "NoirWeave" },
              { value: "BR-VSL", label: "Vastra Loom" },
            ]}
          />
        </div>

        {lagData && (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-5">
              <div className="grid grid-cols-3 gap-3 text-center">
                {[3, 7, 14].map((day) => {
                  const pt = lagData.points.find((p) => p.day === day);
                  if (!pt) return null;
                  return (
                    <div
                      key={day}
                      className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/70 p-3"
                    >
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                        Day {day}
                      </p>
                      <p className="mt-0.5 font-mono text-lg font-bold text-[var(--text-primary)]">
                        {pt.current_rate_pct}%
                      </p>
                      <p
                        className={`font-mono text-[10px] font-semibold ${
                          pt.delta_pp > 0 ? "text-semantic-rose" : "text-semantic-emerald"
                        }`}
                      >
                        {pt.delta_pp > 0 ? "+" : ""}
                        {pt.delta_pp} pts
                      </p>
                    </div>
                  );
                })}
              </div>
              <p className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/70 p-3.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                {lagData.summary}
              </p>
              <p className="text-[10px] text-[var(--text-secondary)]">
                Only orders that have had at least <em>d</em> full days since delivery are counted
                at each Day <em>d</em> checkpoint (
                {lagData.immature_within_14d.toLocaleString("en-IN")} recent items still inside Day
                14).
              </p>
            </div>

            <div className="h-56 w-full lg:col-span-7">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={lagData.points} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(168,162,158,0.16)" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#9E9390" }} />
                  <YAxis
                    tickFormatter={(v) => `${v}%`}
                    tick={{ fontSize: 11, fill: "#9E9390" }}
                    width={46}
                  />
                  <Tooltip
                    contentStyle={TOOLTIP_STYLE}
                    formatter={(val, name) => [
                      `${Number(val ?? 0).toFixed(2)}%`,
                      String(name ?? ""),
                    ]}
                  />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                  <Line
                    type="monotone"
                    dataKey="baseline_rate_pct"
                    name="Before (Normal)"
                    stroke="#F97316"
                    strokeWidth={2}
                    strokeDasharray="5 4"
                    dot={{ r: 3 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="current_rate_pct"
                    name="Now (Recent)"
                    stroke="#F43F8C"
                    strokeWidth={2.5}
                    dot={{ r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </section>

      {/* Kitagawa Mix-Shift vs Rate-Change Decomposition */}
      <section className="glass-panel rounded-3xl p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
              Kitagawa Decomposition: Order-Mix Shift vs. Within-Segment Rate Change
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Select <strong>Mitti &amp; Co. (SC-05)</strong> to separate COD mix-shift from
              concurrent festival/discount/SLA rate changes.
            </p>
          </div>
          <CustomSelect
            ariaLabel="Decomposition brand"
            value={mixBrand}
            onChange={setMixBrand}
            className="min-w-[190px]"
            options={[
              { value: "BR-MTC", label: "Mitti & Co. (SC-05)" },
              { value: "BR-URS", label: "UrbanSutra (SC-01)" },
              { value: "BR-KYT", label: "Kaya Thread (SC-03)" },
              { value: "BR-DCD", label: "Deccan Drape (SC-04)" },
              { value: "BR-VSL", label: "Vastra Loom (Control)" },
              { value: "ALL", label: "All Brands" },
            ]}
          />
        </div>

        {mixData && (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-5">
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/70 p-3">
                  <p className="font-mono text-lg font-bold text-[var(--text-primary)]">
                    {mixData.total_delta_pp >= 0 ? "+" : ""}
                    {mixData.total_delta_pp} pp
                  </p>
                  <p className="text-[10px] text-[var(--text-secondary)]">Total Δ</p>
                </div>
                <div className="rounded-2xl border border-semantic-amber/35 bg-semantic-amber/10 p-3">
                  <p className="font-mono text-lg font-bold text-semantic-amber">
                    {mixData.total_mix_effect_pp >= 0 ? "+" : ""}
                    {mixData.total_mix_effect_pp} pp
                  </p>
                  <p className="text-[10px] text-[var(--text-secondary)]">Mix Shift</p>
                </div>
                <div className="rounded-2xl border border-[var(--accent-primary)]/35 bg-[var(--accent-soft)] p-3">
                  <p className="font-mono text-lg font-bold text-[var(--accent-primary)]">
                    {mixData.total_rate_effect_pp >= 0 ? "+" : ""}
                    {mixData.total_rate_effect_pp} pp
                  </p>
                  <p className="text-[10px] text-[var(--text-secondary)]">Rate Change</p>
                </div>
              </div>
              <p className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/70 p-3.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                {mixData.interpretation}
              </p>
            </div>

            <div className="h-52 w-full lg:col-span-7">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={mixData.groups}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(168,162,158,0.14)" />
                  <XAxis dataKey="group" tick={{ fontSize: 11, fill: "#9E9390" }} />
                  <YAxis
                    tickFormatter={(v) => `${v} pp`}
                    tick={{ fontSize: 11, fill: "#9E9390" }}
                  />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <ReferenceLine y={0} stroke="rgba(255,255,255,0.28)" />
                  <Bar
                    dataKey="mix_effect_pp"
                    name="Mix-Shift Effect (pp)"
                    fill="#F97316"
                    radius={[6, 6, 0, 0]}
                  />
                  <Bar
                    dataKey="rate_effect_pp"
                    name="Rate-Change Effect (pp)"
                    fill="#F43F8C"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
