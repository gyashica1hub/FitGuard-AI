"use client";

import { Activity, AlertTriangle, SearchCheck, Star } from "lucide-react";
import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Badge } from "@/components/ui/badge";
import { formatINR } from "@/lib/dashboard-api";
import {
  fetchDrilldownEvidence,
  fetchMixDecomposition,
  fetchRcaAnalysis,
  type DrilldownEvidenceResponse,
  type MixDecompositionResponse,
  type RcaAnalyzeResponse,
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
  const [rca, setRca] = useState<RcaAnalyzeResponse | null>(null);
  const [mixBrand, setMixBrand] = useState("BR-MTC");
  const [mixData, setMixData] = useState<MixDecompositionResponse | null>(null);
  const [drill, setDrill] = useState<DrilldownEvidenceResponse | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    fetchRcaAnalysis(dimension, minSample)
      .then((res) => {
        setRca(res);
        if (res.contributors[0]) {
          setSelectedKey(res.contributors[0].segment_key);
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load RCA."));
  }, [dimension, minSample]);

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
              Phase 8 · Flagship Analytics Engine
            </Badge>
            <Badge variant="neutral">Wilson 95% CI · Two-Proportion z-test</Badge>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Return <span className="text-sunset-gradient">Root Cause Analysis</span>
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Automatically isolates statistically significant return spikes, quantifies excess
            returns, and separates <strong>order-mix shifts</strong> from real rate changes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="RCA dimension"
            value={dimension}
            onChange={(e) => setDimension(e.target.value)}
            className="rounded-xl border border-[var(--border-glass)] bg-[var(--surface-card)] px-3 py-2 text-xs text-[var(--text-primary)]"
          >
            {DIMENSIONS.map((d) => (
              <option key={d.value} value={d.value}>
                Group by: {d.label}
              </option>
            ))}
          </select>
          <select
            aria-label="Minimum sample size"
            value={minSample}
            onChange={(e) => setMinSample(Number(e.target.value))}
            className="rounded-xl border border-[var(--border-glass)] bg-[var(--surface-card)] px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
          >
            <option value={20}>Min n ≥ 20</option>
            <option value={30}>Min n ≥ 30</option>
            <option value={75}>Min n ≥ 75</option>
            <option value={150}>Min n ≥ 150</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="glass-panel flex items-center gap-2 rounded-2xl p-4 text-xs text-semantic-rose">
          <AlertTriangle className="h-4 w-4" />
          <span>{error}</span>
        </div>
      )}

      {rca && (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="glass-panel rounded-2xl p-4">
            <p className="text-[11px] text-[var(--text-secondary)]">Baseline Rate</p>
            <p className="mt-1 font-mono text-2xl font-bold text-[var(--text-primary)]">
              {rca.overall.baseline_rate_pct}%
            </p>
            <p className="font-mono text-[10px] text-[var(--text-secondary)]">
              {rca.baseline_window}
            </p>
          </div>
          <div className="glass-panel rounded-2xl p-4">
            <p className="text-[11px] text-[var(--text-secondary)]">Current Rate</p>
            <p className="mt-1 font-mono text-2xl font-bold text-semantic-rose">
              {rca.overall.current_rate_pct}%
            </p>
            <p className="font-mono text-[10px] text-[var(--text-secondary)]">
              {rca.current_window}
            </p>
          </div>
          <div className="glass-panel rounded-2xl p-4">
            <p className="text-[11px] text-[var(--text-secondary)]">Excess Returns</p>
            <p className="text-sunset-gradient mt-1 font-mono text-2xl font-bold">
              +{rca.overall.excess_returns.toLocaleString("en-IN")}
            </p>
            <p className="font-mono text-[10px] text-[var(--text-secondary)]">
              Δ {rca.overall.delta_pp >= 0 ? "+" : ""}
              {rca.overall.delta_pp} pp (z = {rca.overall.z_score})
            </p>
          </div>
          <div className="glass-panel rounded-2xl p-4">
            <p className="text-[11px] text-[var(--text-secondary)]">Noise Filtered</p>
            <p className="mt-1 font-mono text-2xl font-bold text-semantic-emerald">
              {rca.skipped_low_volume_segments}
            </p>
            <p className="text-[10px] text-[var(--text-secondary)]">
              Segments skipped (&lt; {rca.min_sample} items)
            </p>
          </div>
        </section>
      )}

      {/* Ranked Contributors Table + Evidence Drill-Down */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="glass-panel overflow-hidden rounded-3xl p-6 lg:col-span-8">
          <h2 className="mb-1 font-display text-base font-semibold text-[var(--text-primary)]">
            Ranked Excess Return Contributors (Click row to inspect evidence)
          </h2>
          <p className="mb-4 text-[11px] text-[var(--text-secondary)]">{rca?.methodology_note}</p>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] font-mono text-[10px] uppercase tracking-wider text-[var(--text-secondary)]">
                <tr>
                  <th className="pb-3 pr-3">Segment</th>
                  <th className="pb-3 pr-3 text-right">Base %</th>
                  <th className="pb-3 pr-3 text-right">Curr % (95% CI)</th>
                  <th className="pb-3 pr-3 text-right">Δ pp</th>
                  <th className="pb-3 pr-3 text-right">Excess Ret.</th>
                  <th className="pb-3 pr-3 text-right">Pareto %</th>
                  <th className="pb-3 text-right">Sig.</th>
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
                        <span className="block font-mono text-[10px] text-[var(--text-secondary)]">
                          n={c.current_n} · Loss {formatINR(c.excess_loss_inr, true)}
                        </span>
                      </td>
                      <td className="py-3 pr-3 text-right font-mono">{c.baseline_rate_pct}%</td>
                      <td className="py-3 pr-3 text-right font-mono">
                        {c.current_rate_pct}%
                        <span className="block text-[9px] text-[var(--text-secondary)]">
                          [{c.current_ci_low}–{c.current_ci_high}]
                        </span>
                      </td>
                      <td
                        className={`py-3 pr-3 text-right font-mono font-semibold ${
                          c.delta_pp > 0 ? "text-semantic-rose" : "text-semantic-emerald"
                        }`}
                      >
                        {c.delta_pp > 0 ? "+" : ""}
                        {c.delta_pp}
                      </td>
                      <td className="py-3 pr-3 text-right font-mono font-semibold">
                        {c.excess_returns > 0 ? "+" : ""}
                        {c.excess_returns}
                      </td>
                      <td className="py-3 pr-3 text-right font-mono">{c.pareto_share_pct}%</td>
                      <td className="py-3 text-right">
                        <Badge variant={c.statistically_significant ? "rose" : "neutral"}>
                          {c.statistically_significant ? `z=${c.z_score}` : "NS"}
                        </Badge>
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
              Traceable Evidence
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
          <select
            aria-label="Decomposition brand"
            value={mixBrand}
            onChange={(e) => setMixBrand(e.target.value)}
            className="rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
          >
            <option value="BR-MTC">Mitti &amp; Co. (SC-05)</option>
            <option value="BR-URS">UrbanSutra (SC-01)</option>
            <option value="BR-KYT">Kaya Thread (SC-03)</option>
            <option value="BR-DCD">Deccan Drape (SC-04)</option>
            <option value="BR-VSL">Vastra Loom (Control)</option>
            <option value="ALL">All Brands</option>
          </select>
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
