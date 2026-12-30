"use client";

import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Bot,
  CheckCircle2,
  ClipboardCheck,
  FlaskConical,
  MessageSquareText,
  Ruler,
  SearchCheck,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { getApiBaseUrl } from "@/lib/api";
import { formatINR } from "@/lib/dashboard-api";

const STEPS = [
  { id: 1, label: "Anomaly Detected", icon: Bell, href: "/app/alerts" },
  { id: 2, label: "Root Cause", icon: SearchCheck, href: "/app/root-cause-analysis" },
  { id: 3, label: "Review Evidence", icon: MessageSquareText, href: "/app/customer-feedback" },
  { id: 4, label: "Risk + SHAP", icon: ShieldAlert, href: "/app/risk-prediction" },
  { id: 5, label: "Fit Fix", icon: Ruler, href: "/app/fit-recommendation" },
  { id: 6, label: "What-If ROI", icon: FlaskConical, href: "/app/scenario-simulator" },
  { id: 7, label: "Action Item", icon: ClipboardCheck, href: "/app/action-tracker" },
  { id: 8, label: "AI Summary", icon: Bot, href: "/app/copilot" },
];

export function GuidedDemoClient() {
  const [step, setStep] = useState(1);
  const [data, setData] = useState<Record<string, unknown>>({});
  const [loading, setLoading] = useState(true);

  // Fetch all lightweight demo evidence cleanly once on mount
  useEffect(() => {
    const base = getApiBaseUrl();
    const loadAll = async () => {
      setLoading(true);
      try {
        const [alerts, rca, reviews, risk, sim, copilot] = await Promise.all([
          fetch(`${base}/alerts`).then((r) => (r.ok ? r.json() : null)),
          fetch(`${base}/rca/analyze?dimension=style_code&min_sample=30`).then((r) =>
            r.ok ? r.json() : null
          ),
          fetch(`${base}/reviews/evidence?aspect=size_fit_small&limit=3`).then((r) =>
            r.ok ? r.json() : []
          ),
          fetch(`${base}/risk/predict`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              unit_price: 2199,
              discount_pct: 40,
              brand_code: "BR-URS",
              category_code: "CAT-KRT",
              fit_type: "slim",
              selected_size: "M",
              payment_method: "COD",
              customer_segment: "value_hunter",
              customer_prior_return_rate: 0.45,
              product_prior_return_rate: 0.48,
            }),
          }).then((r) => (r.ok ? r.json() : null)),
          fetch(`${base}/costs/simulate`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              size_recommendation: 75,
              size_chart_fix: 80,
              listing_clarity: 30,
              delivery_sla: 60,
              quality_inspection: 35,
              packaging_upgrade: 20,
            }),
          }).then((r) => (r.ok ? r.json() : null)),
          fetch(`${base}/copilot/ask`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ question: "Why did the return rate increase recently?" }),
          }).then((r) => (r.ok ? r.json() : null)),
        ]);
        setData({ alerts, rca, reviews, risk, sim, copilot });
      } catch {
        // graceful fallback handled inside cards
      } finally {
        setLoading(false);
      }
    };
    void loadAll();
  }, []);

  const current = STEPS[step - 1];
  const rcaTop = (data.rca as { contributors?: Record<string, unknown>[] } | undefined)
    ?.contributors?.[0];
  const alertTop = (data.alerts as { alerts?: Record<string, unknown>[] } | undefined)?.alerts?.[0];
  const reviewsList = (data.reviews as Record<string, unknown>[] | undefined) ?? [];
  const riskObj = data.risk as
    | {
        return_probability_pct: number;
        risk_tier: string;
        top_drivers: { label: string; impact: number }[];
        recommended_interventions: string[];
      }
    | undefined;
  const simObj = data.sim as
    | {
        scenarios: {
          label: string;
          avoided_returns: number;
          net_benefit_inr: number;
          roi_pct: number;
        }[];
      }
    | undefined;
  const copilotObj = data.copilot as
    | { direct_answer: string; period: string; evidence_source: string; recommended_action: string }
    | undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap gap-2">
            <Badge variant="sunset">
              <Sparkles className="h-3.5 w-3.5" />
              Guided Recruiter Demo · ~3 Minutes
            </Badge>
            <Badge variant="amber">Read-Only Sandbox · No Login Required</Badge>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            End-to-End <span className="text-sunset-gradient">Return Prevention Story</span>
          </h1>
        </div>
        <span className="font-mono text-xs text-[var(--text-secondary)]">
          Step {step} / {STEPS.length}
        </span>
      </div>

      {/* Stepper */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {STEPS.map((s) => {
          const Icon = s.icon;
          const active = s.id === step;
          const done = s.id < step;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setStep(s.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium transition ${
                active
                  ? "sunset-beam-cta font-semibold"
                  : done
                    ? "glass-pill border-semantic-emerald/40 text-semantic-emerald"
                    : "glass-pill text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>
                {s.id}. {s.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Active step card */}
      <section className="glass-panel min-h-[290px] space-y-5 rounded-3xl p-7">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-4">
          <h2 className="font-display text-xl font-semibold text-[var(--text-primary)]">
            Step {current.id}: {current.label}
          </h2>
          <Link
            href={current.href}
            className="glass-pill rounded-full px-3.5 py-1.5 text-xs text-[var(--accent-primary)] hover:border-[var(--accent-primary)]"
          >
            Open Full Module →
          </Link>
        </div>

        {loading && <p className="text-xs text-[var(--text-secondary)]">Loading live evidence…</p>}

        {step === 1 && (
          <div className="space-y-3 text-sm text-[var(--text-secondary)]">
            <p className="text-[var(--text-primary)]">
              FitGuard AI&apos;s rolling statistical monitor automatically surfaced a high-severity
              anomaly (sample-size guardrail <span className="font-mono">n ≥ 30</span>):
            </p>
            {alertTop ? (
              <div className="rounded-2xl border border-semantic-rose/35 bg-semantic-rose/10 p-4 text-xs">
                <p className="font-mono font-semibold text-semantic-rose">
                  {String(alertTop.alert_code)} · {String(alertTop.severity).toUpperCase()}
                </p>
                <p className="mt-1 text-sm font-semibold text-[var(--text-primary)]">
                  {String(alertTop.segment_value)}: {String(alertTop.baseline_value)}% →{" "}
                  {String(alertTop.current_value)}% return rate (z={String(alertTop.z_score)})
                </p>
                <p className="mt-1">{String(alertTop.recommended_action)}</p>
              </div>
            ) : (
              <p className="text-xs">
                Open Smart Alerts and click <strong>Run Fresh Scan</strong> to persist alerts.
              </p>
            )}
          </div>
        )}

        {step === 2 && (
          <div className="space-y-3 text-sm">
            <p className="text-[var(--text-secondary)]">
              Root Cause Analysis ranked style-level excess returns with Wilson 95% confidence
              intervals and two-proportion z-tests:
            </p>
            {rcaTop && (
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/70 p-4">
                  <p className="text-[11px] text-[var(--text-secondary)]">Top Style Driver</p>
                  <p className="mt-1 font-mono text-base font-bold text-[var(--accent-primary)]">
                    {String(rcaTop.segment_key)}
                  </p>
                </div>
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/70 p-4">
                  <p className="text-[11px] text-[var(--text-secondary)]">Baseline → Current</p>
                  <p className="mt-1 font-mono text-base font-bold text-semantic-rose">
                    {String(rcaTop.baseline_rate_pct)}% → {String(rcaTop.current_rate_pct)}%
                  </p>
                </div>
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/70 p-4">
                  <p className="text-[11px] text-[var(--text-secondary)]">Excess Returns</p>
                  <p className="mt-1 font-mono text-base font-bold text-[var(--text-primary)]">
                    +{String(rcaTop.excess_returns)} (z={String(rcaTop.z_score)})
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {step === 3 && (
          <div className="space-y-3">
            <p className="text-sm text-[var(--text-secondary)]">
              NLP Review Intelligence corroborates the quantitative spike with real anonymized
              tight-fit complaints:
            </p>
            <div className="grid gap-3 md:grid-cols-3">
              {reviewsList.map((rv, i) => (
                <div
                  key={i}
                  className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/70 p-4 text-xs"
                >
                  <p className="font-semibold text-[var(--text-primary)]">{String(rv.title)}</p>
                  <p className="mt-1 text-[var(--text-secondary)]">{String(rv.review_text)}</p>
                  <p className="mt-2 font-mono text-[10px] text-[var(--accent-primary)]">
                    {String(rv.brand_name)} · ★ {String(rv.rating)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {step === 4 && riskObj && (
          <div className="space-y-3">
            <p className="text-sm text-[var(--text-secondary)]">
              Our leakage-free Random Forest model scores a pre-purchase UrbanSutra COD Slim Kurta
              (Size M) and attributes drivers with SHAP:
            </p>
            <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/70 p-4">
              <span className="text-sunset-gradient font-mono text-4xl font-bold">
                {riskObj.return_probability_pct.toFixed(1)}%
              </span>
              <div>
                <Badge variant="rose" className="uppercase">
                  {riskObj.risk_tier} risk
                </Badge>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Top drivers:{" "}
                  {riskObj.top_drivers
                    .slice(0, 3)
                    .map((d) => d.label)
                    .join(" · ")}
                </p>
              </div>
            </div>
            <p className="text-xs text-semantic-emerald">
              <strong>Non-punitive nudge:</strong> {riskObj.recommended_interventions[0]}
            </p>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-3 text-sm text-[var(--text-secondary)]">
            <p className="text-[var(--text-primary)]">
              Rather than blocking the shopper, FitGuard&apos;s Size &amp; Fit Engine detects
              empirical <span className="font-mono">too_small</span> return skew on{" "}
              <strong>UrbanSutra Slim-Fit Kurtas</strong> and recommends sizing up{" "}
              <span className="font-mono text-semantic-emerald">M → L</span> with clear reasoning
              and our interactive 3D Fit Envelope.
            </p>
            <p className="text-xs">
              Click <strong>Open Full Module →</strong> above to test custom chest/waist/hip
              measurements, cold-start fallback, and transparent validation metrics.
            </p>
          </div>
        )}

        {step === 6 && simObj && (
          <div className="space-y-3">
            <p className="text-sm text-[var(--text-secondary)]">
              Rolling out FitGuard recommendations, size-chart fixes, and carrier SLA rebalancing
              yields the following modeled scenario bands (non-guaranteed):
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              {simObj.scenarios.map((sc) => (
                <div
                  key={sc.label}
                  className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/70 p-4"
                >
                  <p className="font-mono text-[10px] uppercase text-[var(--text-secondary)]">
                    {sc.label}
                  </p>
                  <p className="mt-1 font-mono text-xl font-bold text-[var(--text-primary)]">
                    {formatINR(sc.net_benefit_inr, true)}
                  </p>
                  <p className="font-mono text-[11px] text-semantic-emerald">
                    ROI {sc.roi_pct}% · -{Math.round(sc.avoided_returns)} returns
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {step === 7 && (
          <div className="space-y-3 text-sm">
            <div className="flex items-center gap-2 text-semantic-emerald">
              <CheckCircle2 className="h-5 w-5" />
              <span className="font-semibold">Demo Action Preview (Local Sandbox Only)</span>
            </div>
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/70 p-4 text-xs">
              <p className="font-mono text-[var(--accent-primary)]">
                ACT-001 · CRITICAL · In Progress
              </p>
              <p className="mt-1 font-semibold text-[var(--text-primary)]">
                UrbanSutra Slim M/L Size Chart Calibration (Owner: Product &amp; Sizing)
              </p>
              <p className="mt-1 text-[var(--text-secondary)]">
                Demo Mode does not mutate shared production data. Visit the full Action Tracker to
                inspect all 4 seeded interventions and pre/post delta tracking.
              </p>
            </div>
          </div>
        )}

        {step === 8 && copilotObj && (
          <div className="space-y-3">
            <p className="text-sm leading-relaxed text-[var(--text-primary)]">
              {copilotObj.direct_answer}
            </p>
            <p className="font-mono text-[11px] text-[var(--text-secondary)]">
              Period: {copilotObj.period} · Source: {copilotObj.evidence_source}
            </p>
            <p className="text-xs text-semantic-emerald">
              <strong>Next action:</strong> {copilotObj.recommended_action}
            </p>
          </div>
        )}
      </section>

      <div className="flex items-center justify-between">
        <button
          type="button"
          disabled={step === 1}
          onClick={() => setStep((s) => Math.max(1, s - 1))}
          className="glass-pill inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium disabled:opacity-40"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Previous
        </button>
        <button
          type="button"
          disabled={step === STEPS.length}
          onClick={() => setStep((s) => Math.min(STEPS.length, s + 1))}
          className="sunset-beam-cta inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-semibold disabled:opacity-40"
        >
          Next Step
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
