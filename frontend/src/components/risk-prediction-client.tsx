"use client";

import { AlertTriangle, CheckCircle2, ShieldAlert, Sparkles } from "lucide-react";
import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Badge } from "@/components/ui/badge";
import {
  predictOrderRisk,
  type RiskPredictionRequest,
  type RiskPredictionResponse,
} from "@/lib/risk-api";

const HIGH_RISK_PRESET: RiskPredictionRequest = {
  unit_price: 2499,
  discount_pct: 45,
  quantity: 1,
  promised_delivery_days: 5,
  description_clarity_score: 0.44,
  avg_rating: 3.5,
  is_festival_sale: 1,
  order_month: 11,
  order_dayofweek: 6,
  customer_prior_items: 5,
  customer_prior_return_rate: 0.52,
  product_prior_items: 120,
  product_prior_return_rate: 0.46,
  brand_code: "BR-URS",
  category_code: "CAT-KRT",
  fit_type: "slim",
  selected_size: "M",
  payment_method: "COD",
  customer_segment: "value_hunter",
  region: "West",
  sales_channel: "mobile_app",
  low_threshold: 0.25,
  high_threshold: 0.4,
};

const LOW_RISK_PRESET: RiskPredictionRequest = {
  unit_price: 899,
  discount_pct: 5,
  quantity: 1,
  promised_delivery_days: 3,
  description_clarity_score: 0.92,
  avg_rating: 4.6,
  is_festival_sale: 0,
  order_month: 3,
  order_dayofweek: 2,
  customer_prior_items: 9,
  customer_prior_return_rate: 0.08,
  product_prior_items: 220,
  product_prior_return_rate: 0.14,
  brand_code: "BR-VSL",
  category_code: "CAT-TSH",
  fit_type: "oversized",
  selected_size: "L",
  payment_method: "CARD",
  customer_segment: "loyal",
  region: "South",
  sales_channel: "web",
  low_threshold: 0.25,
  high_threshold: 0.4,
};

const TOOLTIP_STYLE = {
  backgroundColor: "#140D10",
  border: "1px solid rgba(255,255,255,0.14)",
  borderRadius: "12px",
  color: "#FAF6F5",
  fontSize: "12px",
};

export function RiskPredictionClient() {
  const [form, setForm] = useState<RiskPredictionRequest>(HIGH_RISK_PRESET);
  const [result, setResult] = useState<RiskPredictionResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runPrediction = async (payload: RiskPredictionRequest = form) => {
    setLoading(true);
    setError(null);
    try {
      const res = await predictOrderRisk(payload);
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Prediction request failed.");
    } finally {
      setLoading(false);
    }
  };

  const update = <K extends keyof RiskPredictionRequest>(
    key: K,
    value: RiskPredictionRequest[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const tierBadge =
    result?.risk_tier === "high" ? "rose" : result?.risk_tier === "medium" ? "amber" : "emerald";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="sunset">Phase 6 · Pre-Purchase ML + SHAP</Badge>
            <Badge variant="neutral">Zero Target Leakage</Badge>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Return Risk <span className="text-sunset-gradient">Prediction</span>
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Estimate calibrated return probability using pre-purchase features only, inspect SHAP
            drivers, and trigger helpful non-punitive nudges.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setForm(HIGH_RISK_PRESET);
              void runPrediction(HIGH_RISK_PRESET);
            }}
            className="glass-pill rounded-full px-3.5 py-1.5 text-xs font-medium text-[var(--accent-primary)] hover:border-[var(--accent-primary)]"
          >
            Preset: High-Risk COD Kurta
          </button>
          <button
            type="button"
            onClick={() => {
              setForm(LOW_RISK_PRESET);
              void runPrediction(LOW_RISK_PRESET);
            }}
            className="glass-pill rounded-full px-3.5 py-1.5 text-xs font-medium text-semantic-emerald hover:border-semantic-emerald"
          >
            Preset: Low-Risk Loyal Tee
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Form Controls */}
        <section className="glass-panel space-y-4 rounded-3xl p-6 lg:col-span-5">
          <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
            Pre-Purchase Order Inputs
          </h2>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-[11px] text-[var(--text-secondary)]">
              <span>Brand</span>
              <select
                value={form.brand_code}
                onChange={(e) => update("brand_code", e.target.value)}
                className="w-full rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
              >
                <option value="BR-URS">UrbanSutra</option>
                <option value="BR-KYT">Kaya Thread</option>
                <option value="BR-DCD">Deccan Drape</option>
                <option value="BR-VSL">Vastra Loom</option>
                <option value="BR-NRW">NoirWeave</option>
                <option value="BR-MTC">Mitti &amp; Co.</option>
              </select>
            </label>

            <label className="space-y-1 text-[11px] text-[var(--text-secondary)]">
              <span>Category</span>
              <select
                value={form.category_code}
                onChange={(e) => update("category_code", e.target.value)}
                className="w-full rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
              >
                <option value="CAT-KRT">Kurtas</option>
                <option value="CAT-DRS">Dresses</option>
                <option value="CAT-TRS">Trousers</option>
                <option value="CAT-SRT">Shirts</option>
                <option value="CAT-SAR">Sarees</option>
                <option value="CAT-ETP">Ethnic Tops</option>
                <option value="CAT-JKT">Jackets</option>
                <option value="CAT-TSH">T-Shirts</option>
              </select>
            </label>

            <label className="space-y-1 text-[11px] text-[var(--text-secondary)]">
              <span>Fit Type</span>
              <select
                value={form.fit_type}
                onChange={(e) =>
                  update("fit_type", e.target.value as RiskPredictionRequest["fit_type"])
                }
                className="w-full rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
              >
                <option value="slim">Slim</option>
                <option value="regular">Regular</option>
                <option value="oversized">Oversized</option>
              </select>
            </label>

            <label className="space-y-1 text-[11px] text-[var(--text-secondary)]">
              <span>Size</span>
              <select
                value={form.selected_size}
                onChange={(e) =>
                  update("selected_size", e.target.value as RiskPredictionRequest["selected_size"])
                }
                className="w-full rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
              >
                {(["XS", "S", "M", "L", "XL", "XXL"] as const).map((sz) => (
                  <option key={sz} value={sz}>
                    {sz}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-[11px] text-[var(--text-secondary)]">
              <span>Payment Method</span>
              <select
                value={form.payment_method}
                onChange={(e) =>
                  update(
                    "payment_method",
                    e.target.value as RiskPredictionRequest["payment_method"]
                  )
                }
                className="w-full rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
              >
                <option value="COD">COD</option>
                <option value="UPI">UPI</option>
                <option value="CARD">CARD</option>
                <option value="WALLET">WALLET</option>
              </select>
            </label>

            <label className="space-y-1 text-[11px] text-[var(--text-secondary)]">
              <span>Customer Segment</span>
              <select
                value={form.customer_segment}
                onChange={(e) =>
                  update(
                    "customer_segment",
                    e.target.value as RiskPredictionRequest["customer_segment"]
                  )
                }
                className="w-full rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
              >
                <option value="new">New</option>
                <option value="regular">Regular</option>
                <option value="loyal">Loyal</option>
                <option value="value_hunter">Value Hunter</option>
              </select>
            </label>

            <label className="space-y-1 text-[11px] text-[var(--text-secondary)]">
              <span>Item Price (INR)</span>
              <input
                type="number"
                value={form.unit_price}
                onChange={(e) => update("unit_price", Number(e.target.value))}
                className="w-full rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
              />
            </label>

            <label className="space-y-1 text-[11px] text-[var(--text-secondary)]">
              <span>Discount (%)</span>
              <input
                type="number"
                min={0}
                max={90}
                value={form.discount_pct}
                onChange={(e) => update("discount_pct", Number(e.target.value))}
                className="w-full rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
              />
            </label>

            <label className="space-y-1 text-[11px] text-[var(--text-secondary)]">
              <span>Customer Past Return Rate (0–1)</span>
              <input
                type="number"
                step="0.05"
                min={0}
                max={1}
                value={form.customer_prior_return_rate ?? 0.27}
                onChange={(e) => update("customer_prior_return_rate", Number(e.target.value))}
                className="w-full rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
              />
            </label>

            <label className="space-y-1 text-[11px] text-[var(--text-secondary)]">
              <span>Product Past Return Rate (0–1)</span>
              <input
                type="number"
                step="0.05"
                min={0}
                max={1}
                value={form.product_prior_return_rate ?? 0.27}
                onChange={(e) => update("product_prior_return_rate", Number(e.target.value))}
                className="w-full rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
              />
            </label>
          </div>

          <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
            <div className="flex justify-between text-[11px] text-[var(--text-secondary)]">
              <span>High-Risk Threshold</span>
              <span className="font-mono text-[var(--text-primary)]">
                {((form.high_threshold ?? 0.4) * 100).toFixed(0)}%
              </span>
            </div>
            <input
              type="range"
              min={0.25}
              max={0.75}
              step={0.05}
              value={form.high_threshold ?? 0.4}
              onChange={(e) => update("high_threshold", Number(e.target.value))}
              className="w-full accent-[#F43F8C]"
            />
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => void runPrediction(form)}
            className="sunset-beam-cta inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold transition hover:brightness-110 disabled:opacity-60"
          >
            <Sparkles className="h-4 w-4" />
            {loading ? "Scoring with SHAP…" : "Predict Return Risk"}
          </button>
        </section>

        {/* Result & SHAP Panel */}
        <section className="glass-panel flex flex-col gap-5 rounded-3xl p-6 lg:col-span-7">
          {error && (
            <div className="flex items-center gap-2 rounded-2xl border border-semantic-rose/30 bg-semantic-rose/10 p-4 text-xs text-semantic-rose">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {!result ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 py-14 text-center">
              <ShieldAlert className="h-10 w-10 text-[var(--accent-primary)]/70" />
              <p className="font-display text-lg font-semibold text-[var(--text-primary)]">
                Ready to score a pre-purchase order
              </p>
              <p className="max-w-sm text-xs text-[var(--text-secondary)]">
                Click <strong>Predict Return Risk</strong> or select a preset above to run live
                calibrated inference + real SHAP explanations.
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
                    {result.model_name} · {result.model_version}
                  </p>
                  <p className="text-sunset-gradient font-mono text-4xl font-bold">
                    {result.return_probability_pct.toFixed(1)}%
                  </p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Calibrated return probability
                  </p>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <Badge variant={tierBadge} className="px-3.5 py-1 text-xs uppercase">
                    {result.risk_tier} risk
                  </Badge>
                  <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                    Thresholds: Low &lt; {(result.thresholds.low_max * 100).toFixed(0)}% · High ≥{" "}
                    {(result.thresholds.high_min * 100).toFixed(0)}%
                  </span>
                </div>
              </div>

              <div>
                <h3 className="font-display text-sm font-semibold text-[var(--text-primary)]">
                  SHAP Feature Attribution (Top Drivers)
                </h3>
                <p className="mb-3 text-[11px] text-[var(--text-secondary)]">
                  Pink bars push probability upward · Emerald bars reduce return risk
                </p>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={result.top_drivers} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(168,162,158,0.14)" />
                      <XAxis type="number" tick={{ fontSize: 10, fill: "#9E9390" }} />
                      <YAxis
                        type="category"
                        dataKey="label"
                        width={165}
                        tick={{ fontSize: 10, fill: "#9E9390" }}
                      />
                      <Tooltip contentStyle={TOOLTIP_STYLE} />
                      <ReferenceLine x={0} stroke="rgba(255,255,255,0.28)" />
                      <Bar dataKey="impact" name="SHAP impact (log-odds)" radius={4}>
                        {result.top_drivers.map((d, idx) => (
                          <Cell
                            key={idx}
                            fill={d.direction === "increases_risk" ? "#F43F8C" : "#10B981"}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/70 p-4">
                <p className="flex items-center gap-2 text-xs font-semibold text-semantic-emerald">
                  <CheckCircle2 className="h-4 w-4" />
                  Recommended Helpful Interventions (Non-Punitive)
                </p>
                <ul className="list-disc space-y-1.5 pl-5 text-xs text-[var(--text-secondary)]">
                  {result.recommended_interventions.map((rec, i) => (
                    <li key={i}>{rec}</li>
                  ))}
                </ul>
                <p className="pt-1 font-mono text-[10px] text-[var(--text-secondary)]/75">
                  {result.note}
                </p>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
