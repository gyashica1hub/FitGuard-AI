"use client";

import { AlertTriangle, CheckCircle2, Ruler, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { FitEnvelopeStage } from "@/components/fit-envelope-stage";
import { Badge } from "@/components/ui/badge";
import {
  fetchFitCatalog,
  fetchFitValidation,
  requestFitRecommendation,
  type FitCatalogItem,
  type FitRecommendResponse,
  type FitValidationResponse,
} from "@/lib/fit-api";

const TOOLTIP_STYLE = {
  backgroundColor: "#140D10",
  border: "1px solid rgba(255,255,255,0.14)",
  borderRadius: "12px",
  color: "#FAF6F5",
  fontSize: "12px",
};

export function FitRecommendationClient() {
  const [catalog, setCatalog] = useState<FitCatalogItem[]>([]);
  const [validation, setValidation] = useState<FitValidationResponse | null>(null);
  const [productId, setProductId] = useState<number>(1);
  const [chestCm, setChestCm] = useState<string>("96");
  const [waistCm, setWaistCm] = useState<string>("80");
  const [hipCm, setHipCm] = useState<string>("102");
  const [usualSize, setUsualSize] = useState<string>("M");
  const [preferredFit, setPreferredFit] = useState<"slim" | "regular" | "oversized">("regular");
  const [useEmpirical, setUseEmpirical] = useState<boolean>(true);
  const [result, setResult] = useState<FitRecommendResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([fetchFitCatalog(), fetchFitValidation()])
      .then(([cat, val]) => {
        setCatalog(cat);
        setValidation(val);
        const urs = cat.find((c) => c.style_code === "URS-KRT-SLM1");
        if (urs) setProductId(urs.product_id);
        else if (cat[0]) setProductId(cat[0].product_id);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load fit catalog."));
  }, []);

  const runRecommend = async (overrideColdStart = false) => {
    setLoading(true);
    setError(null);
    try {
      const res = await requestFitRecommendation({
        product_id: productId,
        chest_cm: overrideColdStart || !chestCm ? null : Number(chestCm),
        waist_cm: overrideColdStart || !waistCm ? null : Number(waistCm),
        hip_cm: overrideColdStart || !hipCm ? null : Number(hipCm),
        usual_size:
          overrideColdStart || !usualSize
            ? null
            : (usualSize as "XS" | "S" | "M" | "L" | "XL" | "XXL"),
        preferred_fit: preferredFit,
        use_empirical_adjustment: useEmpirical,
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Fit recommendation failed.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (catalog.length > 0) {
      void runRecommend(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalog.length, productId, useEmpirical, preferredFit]);

  const confVariant =
    result?.confidence_level === "high"
      ? "emerald"
      : result?.confidence_level === "medium"
        ? "amber"
        : "rose";

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="sunset">Phase 7 · Flagship Size &amp; Fit Engine</Badge>
          <Badge variant="neutral">Rule Baseline + Empirical Fit Skew</Badge>
        </div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
          AI Size &amp; Fit <span className="text-sunset-gradient">Recommendation</span>
        </h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Compares customer measurements against brand-specific size charts, fit ease, and real
          historical <span className="font-mono">too_small / too_large</span> return feedback.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Controls */}
        <section className="glass-panel space-y-4 rounded-3xl p-6 lg:col-span-5">
          <h2 className="flex items-center gap-2 font-display text-base font-semibold text-[var(--text-primary)]">
            <Ruler className="h-4 w-4 text-[var(--accent-primary)]" />
            Product &amp; Measurements
          </h2>

          <label className="block space-y-1 text-[11px] text-[var(--text-secondary)]">
            <span>Select Product</span>
            <select
              value={productId}
              onChange={(e) => setProductId(Number(e.target.value))}
              className="w-full rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
            >
              {catalog.map((p) => (
                <option key={p.product_id} value={p.product_id}>
                  {p.brand_name} — {p.name} ({p.fit_type})
                </option>
              ))}
            </select>
          </label>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="space-y-1 text-[11px] text-[var(--text-secondary)]">
              <span>Chest (cm)</span>
              <input
                type="number"
                value={chestCm}
                onChange={(e) => setChestCm(e.target.value)}
                placeholder="96"
                className="w-full rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
              />
            </label>
            <label className="space-y-1 text-[11px] text-[var(--text-secondary)]">
              <span>Waist (cm)</span>
              <input
                type="number"
                value={waistCm}
                onChange={(e) => setWaistCm(e.target.value)}
                placeholder="80"
                className="w-full rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
              />
            </label>
            <label className="space-y-1 text-[11px] text-[var(--text-secondary)]">
              <span>Hip (cm)</span>
              <input
                type="number"
                value={hipCm}
                onChange={(e) => setHipCm(e.target.value)}
                placeholder="102"
                className="w-full rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-[11px] text-[var(--text-secondary)]">
              <span>Usual Size (Fallback)</span>
              <select
                value={usualSize}
                onChange={(e) => setUsualSize(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
              >
                <option value="">None (Cold Start)</option>
                {["XS", "S", "M", "L", "XL", "XXL"].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-[11px] text-[var(--text-secondary)]">
              <span>Preferred Fit</span>
              <select
                value={preferredFit}
                onChange={(e) =>
                  setPreferredFit(e.target.value as "slim" | "regular" | "oversized")
                }
                className="w-full rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
              >
                <option value="slim">Slim / Tailored</option>
                <option value="regular">Regular</option>
                <option value="oversized">Oversized / Relaxed</option>
              </select>
            </label>
          </div>

          <label className="flex items-center gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/70 p-3 text-xs text-[var(--text-primary)]">
            <input
              type="checkbox"
              checked={useEmpirical}
              onChange={(e) => setUseEmpirical(e.target.checked)}
              className="h-4 w-4 accent-[#F43F8C]"
            />
            <span>Apply empirical return-feedback skew adjustment</span>
          </label>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => void runRecommend(false)}
              className="sunset-beam-cta inline-flex flex-1 items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold hover:brightness-110 disabled:opacity-60"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {loading ? "Calculating…" : "Recommend Size"}
            </button>
            <button
              type="button"
              onClick={() => {
                setChestCm("");
                setWaistCm("");
                setHipCm("");
                setUsualSize("");
                void runRecommend(true);
              }}
              className="glass-pill rounded-full px-3.5 py-2.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              Test Cold Start
            </button>
          </div>
        </section>

        {/* Recommendation + 3D Fit Envelope */}
        <section className="glass-panel flex flex-col gap-5 rounded-3xl p-6 lg:col-span-7">
          {error && (
            <div className="flex items-center gap-2 rounded-2xl border border-semantic-rose/30 bg-semantic-rose/10 p-3 text-xs text-semantic-rose">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {result && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
                    Recommended Size · {result.brand_name} ({result.garment_fit})
                  </p>
                  <div className="mt-1 flex items-baseline gap-3">
                    <span className="text-sunset-gradient font-display text-5xl font-bold">
                      {result.recommended_size}
                    </span>
                    <span className="text-xs text-[var(--text-secondary)]">
                      Alt:{" "}
                      <strong className="font-mono text-[var(--text-primary)]">
                        {result.alternative_size}
                      </strong>{" "}
                      · Baseline:{" "}
                      <strong className="font-mono text-[var(--text-primary)]">
                        {result.baseline_size}
                      </strong>
                    </span>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  <Badge variant={confVariant} className="uppercase">
                    {result.confidence_level} confidence (
                    {Math.round(result.confidence_score * 100)}
                    %)
                  </Badge>
                  {result.empirical_shift_steps !== 0 && (
                    <Badge variant="sunset">
                      Adjusted {result.empirical_shift_steps > 0 ? "+" : ""}
                      {result.empirical_shift_steps} size from feedback
                    </Badge>
                  )}
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/70 p-3">
                  <p className="mb-1 text-center font-mono text-[10px] uppercase tracking-wider text-[var(--text-secondary)]">
                    3D Fit Envelope (Drag to rotate)
                  </p>
                  <FitEnvelopeStage fitZones={result.fit_zones} />
                  <div className="mt-1 flex justify-center gap-3 font-mono text-[10px] text-[var(--text-secondary)]">
                    <span className="text-semantic-emerald">● Ideal</span>
                    <span className="text-semantic-rose">● Tight</span>
                    <span className="text-semantic-orange">● Relaxed</span>
                  </div>
                </div>

                <div className="flex flex-col justify-between gap-3">
                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={result.size_scores}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(168,162,158,0.14)" />
                        <XAxis dataKey="size" tick={{ fontSize: 11, fill: "#9E9390" }} />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: "#9E9390" }} />
                        <Tooltip contentStyle={TOOLTIP_STYLE} />
                        <Bar dataKey="score" name="Fit Score (0–100)" radius={[6, 6, 0, 0]}>
                          {result.size_scores.map((s) => (
                            <Cell
                              key={s.size}
                              fill={s.size === result.recommended_size ? "#10B981" : "#F43F8C"}
                              fillOpacity={s.size === result.recommended_size ? 1 : 0.45}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="space-y-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/70 p-3 text-xs">
                    <p className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                      <CheckCircle2 className="h-3.5 w-3.5 text-semantic-emerald" />
                      Why this recommendation?
                    </p>
                    <ul className="list-disc space-y-1 pl-4 text-[11px] text-[var(--text-secondary)]">
                      {result.reasons.map((r, i) => (
                        <li key={i}>{r}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </>
          )}
        </section>
      </div>

      {/* Transparent Validation Card */}
      {validation && (
        <section className="glass-panel rounded-3xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                Transparent Fit Validation (Consented Profiles with Fit Returns)
              </h2>
              <p className="max-w-3xl text-xs text-[var(--text-secondary)]">
                {validation.methodology_note}
              </p>
            </div>
            <div className="flex flex-wrap gap-3 text-center">
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/70 px-4 py-2.5">
                <p className="font-mono text-lg font-bold text-[var(--text-primary)]">
                  {validation.rule_baseline_alignment_pct}%
                </p>
                <p className="text-[10px] text-[var(--text-secondary)]">Rule Baseline</p>
              </div>
              <div className="rounded-2xl border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] px-4 py-2.5">
                <p className="font-mono text-lg font-bold text-[var(--accent-primary)]">
                  {validation.feedback_adjusted_alignment_pct}%
                </p>
                <p className="text-[10px] text-[var(--text-secondary)]">
                  Feedback-Adjusted ({validation.delta_pp >= 0 ? "+" : ""}
                  {validation.delta_pp} pp)
                </p>
              </div>
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/70 px-4 py-2.5">
                <p className="font-mono text-lg font-bold text-[var(--text-primary)]">
                  {validation.evaluated_fit_returns}
                </p>
                <p className="text-[10px] text-[var(--text-secondary)]">Evaluated Returns</p>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
