"use client";

import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Bot,
  CheckCircle2,
  ClipboardCheck,
  FlaskConical,
  Lightbulb,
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
  {
    id: 1,
    label: "Problem Found",
    headline: "Returns jumped unexpectedly",
    summary:
      "Think of this like a smoke alarm for an online clothing store. Whenever way more packages start coming back than usual, FitGuard AI spots it automatically.",
    icon: Bell,
    href: "/app/alerts",
  },
  {
    id: 2,
    label: "Why It Happened",
    headline: "Find the exact product causing trouble",
    summary:
      "Instead of guessing across thousands of clothes, FitGuard AI points straight to the exact style that is coming back the most.",
    icon: SearchCheck,
    href: "/app/root-cause-analysis",
  },
  {
    id: 3,
    label: "What Shoppers Said",
    headline: "Hear the real complaints in plain words",
    summary:
      "Nobody has time to read 28,000 customer reviews by hand. FitGuard AI groups them so the team immediately hears what went wrong.",
    icon: MessageSquareText,
    href: "/app/customer-feedback",
  },
  {
    id: 4,
    label: "Spot Risk Early",
    headline: "Warn the team before shipping",
    summary:
      "Before a risky order leaves the warehouse, FitGuard AI estimates how likely it is to come back — and suggests a helpful check instead of blocking the shopper.",
    icon: ShieldAlert,
    href: "/app/risk-prediction",
  },
  {
    id: 5,
    label: "Fix the Size",
    headline: "Help shoppers pick the right size first time",
    summary:
      "Wrong size is the #1 reason clothes get returned. FitGuard AI acts like an honest tailor — nudging shoppers toward the size that actually fits.",
    icon: Ruler,
    href: "/app/fit-recommendation",
  },
  {
    id: 6,
    label: "Money Saved",
    headline: "Estimate how much loss we can prevent",
    summary:
      "Before spending budget on fixes, managers can test 'What if we fix sizing and late deliveries?' and see realistic savings ranges.",
    icon: FlaskConical,
    href: "/app/scenario-simulator",
  },
  {
    id: 7,
    label: "Assign a Team",
    headline: "Turn insights into real ownership",
    summary:
      "A chart alone does not lower returns. Every issue becomes a tracked to-do item assigned to a real team until the return rate drops.",
    icon: ClipboardCheck,
    href: "/app/action-tracker",
  },
  {
    id: 8,
    label: "Ask in English",
    headline: "Get instant answers without learning code",
    summary:
      "A busy manager can simply type a normal question and get an honest answer checked directly against the company's database.",
    icon: Bot,
    href: "/app/copilot",
  },
];

export function GuidedDemoClient() {
  const [step, setStep] = useState(1);
  const [data, setData] = useState<Record<string, unknown>>({});
  const [loading, setLoading] = useState(true);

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

  const basePct = alertTop ? Math.round(Number(alertTop.baseline_value)) : 23;
  const currPct = alertTop ? Math.round(Number(alertTop.current_value)) : 36;
  const alertWhere = alertTop ? String(alertTop.segment_value) : "Mumbai Warehouse";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap gap-2">
            <Badge variant="sunset">
              <Sparkles className="h-3.5 w-3.5" />
              Easy 3-Minute Story Tour
            </Badge>
            <Badge variant="amber">Read-Only Demo · No Login Needed</Badge>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            How <span className="text-sunset-gradient">FitGuard AI</span> Works (Step by Step)
          </h1>
          <p className="max-w-2xl text-xs text-[var(--text-secondary)]">
            A simple real-life example showing how a clothing company spots a return problem,
            understands why it happened, and saves money — explained in plain English.
          </p>
        </div>
        <span className="rounded-full border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3 py-1 font-mono text-xs text-[var(--text-secondary)]">
          Step {step} of {STEPS.length}
        </span>
      </div>

      {/* Wrapped step pills — zero horizontal scrollbar */}
      <div className="flex flex-wrap gap-2">
        {STEPS.map((s) => {
          const Icon = s.icon;
          const active = s.id === step;
          const done = s.id < step;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setStep(s.id)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                active
                  ? "sunset-beam-cta font-semibold"
                  : done
                    ? "glass-pill border-semantic-emerald/40 text-semantic-emerald"
                    : "glass-pill text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>
                {s.id}. {s.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Active step card */}
      <section className="glass-panel min-h-[320px] space-y-5 rounded-3xl p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
          <div className="space-y-1">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
              Step {current.id} · {current.label}
            </p>
            <h2 className="font-display text-xl font-bold text-[var(--text-primary)] sm:text-2xl">
              {current.headline}
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)]">
              {current.summary}
            </p>
          </div>
          <Link
            href={current.href}
            className="glass-pill shrink-0 rounded-full px-4 py-1.5 text-xs font-medium text-[var(--accent-primary)] hover:border-[var(--accent-primary)]"
          >
            Try Full Page →
          </Link>
        </div>

        {loading && (
          <p className="text-xs text-[var(--text-secondary)]">
            Fetching live example from database…
          </p>
        )}

        {/* STEP 1 */}
        {step === 1 && (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-5">
                <p className="text-xs font-medium text-[var(--text-secondary)]">
                  Before (Normal Time)
                </p>
                <p className="mt-2 font-display text-3xl font-bold text-[var(--text-primary)]">
                  {basePct} out of 100
                </p>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  orders were returned from <strong className="font-mono">{alertWhere}</strong>.
                </p>
              </div>
              <div className="rounded-2xl border border-semantic-rose/40 bg-semantic-rose/10 p-5">
                <p className="text-xs font-semibold text-semantic-rose">Now (Problem Spotted!)</p>
                <p className="mt-2 font-display text-3xl font-bold text-semantic-rose">
                  {currPct} out of 100
                </p>
                <p className="mt-1 text-xs text-[var(--text-primary)]">
                  orders came back — <strong>{currPct - basePct} extra returns</strong> for every
                  100 packages shipped!
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5 rounded-2xl border border-semantic-emerald/30 bg-semantic-emerald/10 p-4 text-xs text-[var(--text-primary)]">
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-semantic-emerald" />
              <p>
                <strong>In simple words:</strong> Delivery delays or packing issues at{" "}
                <strong>{alertWhere}</strong> started costing the business extra money every single
                day, so FitGuard AI raised a red flag right away.
              </p>
            </div>
            <p className="font-mono text-[10px] text-[var(--text-secondary)]">
              Technical note: flagged via rolling anomaly monitor with minimum sample check (n ≥ 30)
              {alertTop ? ` · z = ${String(alertTop.z_score)}` : ""}.
            </p>
          </div>
        )}

        {/* STEP 2 */}
        {step === 2 && (
          <div className="space-y-4">
            {rcaTop ? (
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-5">
                  <p className="text-xs text-[var(--text-secondary)]">Most Returned Product</p>
                  <p className="mt-2 font-display text-lg font-bold text-[var(--accent-primary)]">
                    {String(rcaTop.segment_label ?? rcaTop.segment_key)}
                  </p>
                  <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                    Biggest jump in the whole catalog.
                  </p>
                </div>
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-5">
                  <p className="text-xs text-[var(--text-secondary)]">Before → After</p>
                  <p className="mt-2 font-display text-2xl font-bold text-semantic-rose">
                    {Math.round(Number(rcaTop.baseline_rate_pct))}% →{" "}
                    {Math.round(Number(rcaTop.current_rate_pct))}%
                  </p>
                  <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                    Returned items nearly doubled.
                  </p>
                </div>
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-5">
                  <p className="text-xs text-[var(--text-secondary)]">Extra Returns Caused</p>
                  <p className="mt-2 font-display text-2xl font-bold text-[var(--text-primary)]">
                    +{Math.round(Number(rcaTop.excess_returns))} orders
                  </p>
                  <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                    Orders that should have stayed sold.
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[var(--text-secondary)]">
                Open the Root Cause page to explore product-by-product comparisons.
              </p>
            )}
            <div className="flex items-start gap-2.5 rounded-2xl border border-semantic-emerald/30 bg-semantic-emerald/10 p-4 text-xs text-[var(--text-primary)]">
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-semantic-emerald" />
              <p>
                <strong>In simple words:</strong> Instead of blaming the whole store, the team knows
                the exact product to inspect first — saving hours of guesswork.
              </p>
            </div>
          </div>
        )}

        {/* STEP 3 */}
        {step === 3 && (
          <div className="space-y-4">
            <div className="grid gap-3 md:grid-cols-3">
              {reviewsList.map((rv, i) => (
                <div
                  key={i}
                  className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-4 text-xs"
                >
                  <p className="font-semibold text-[var(--text-primary)]">
                    &ldquo;{String(rv.title)}&rdquo;
                  </p>
                  <p className="leading-relaxed text-[var(--text-secondary)]">
                    {String(rv.review_text)}
                  </p>
                  <p className="font-mono text-[10px] text-[var(--accent-primary)]">
                    {String(rv.brand_name)} · Rating {String(rv.rating)}/5
                  </p>
                </div>
              ))}
            </div>
            <div className="flex items-start gap-2.5 rounded-2xl border border-semantic-emerald/30 bg-semantic-emerald/10 p-4 text-xs text-[var(--text-primary)]">
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-semantic-emerald" />
              <p>
                <strong>In simple words:</strong> Numbers told us <em>returns went up</em>; customer
                reviews tell us <em>why</em> — e.g. clothes felt too tight or colors looked
                different from the photo.
              </p>
            </div>
          </div>
        )}

        {/* STEP 4 */}
        {step === 4 && riskObj && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-5">
              <div>
                <p className="text-[11px] text-[var(--text-secondary)]">Chance of Return</p>
                <p className="text-sunset-gradient font-mono text-4xl font-bold">
                  {Math.round(riskObj.return_probability_pct)}%
                </p>
              </div>
              <div className="space-y-1.5">
                <Badge variant="rose" className="uppercase">
                  {riskObj.risk_tier} risk order
                </Badge>
                <p className="text-xs text-[var(--text-secondary)]">
                  Main warning signs:{" "}
                  <strong className="text-[var(--text-primary)]">
                    {riskObj.top_drivers
                      .slice(0, 3)
                      .map((d) => d.label)
                      .join(", ")}
                  </strong>
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5 rounded-2xl border border-semantic-emerald/30 bg-semantic-emerald/10 p-4 text-xs text-[var(--text-primary)]">
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-semantic-emerald" />
              <p>
                <strong>What the store does (helpful, not harsh):</strong>{" "}
                {riskObj.recommended_interventions[0]}
              </p>
            </div>
          </div>
        )}

        {/* STEP 5 */}
        {step === 5 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-center gap-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-6 text-center">
              <div>
                <p className="text-xs text-[var(--text-secondary)]">Shopper usually buys</p>
                <p className="mt-1 font-display text-4xl font-bold text-[var(--text-primary)]">M</p>
              </div>
              <ArrowRight className="h-6 w-6 text-[var(--accent-primary)]" />
              <div>
                <p className="text-xs font-semibold text-semantic-emerald">FitGuard suggests</p>
                <p className="mt-1 font-display text-4xl font-bold text-semantic-emerald">L</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5 rounded-2xl border border-semantic-emerald/30 bg-semantic-emerald/10 p-4 text-xs text-[var(--text-primary)]">
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-semantic-emerald" />
              <p>
                <strong>In simple words:</strong> This brand&apos;s slim-fit kurta runs small — past
                buyers who bought <strong>M</strong> kept returning it saying &ldquo;too
                tight&rdquo;. So FitGuard gently recommends <strong>L</strong> right on the product
                page!
              </p>
            </div>
          </div>
        )}

        {/* STEP 6 */}
        {step === 6 && simObj && (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              {simObj.scenarios.map((sc) => (
                <div
                  key={sc.label}
                  className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-5"
                >
                  <p className="text-xs font-semibold text-[var(--text-secondary)]">{sc.label}</p>
                  <p className="mt-2 font-display text-2xl font-bold text-[var(--text-primary)]">
                    {formatINR(sc.net_benefit_inr, true)}
                  </p>
                  <p className="mt-1 text-xs text-semantic-emerald">
                    ~{Math.round(sc.avoided_returns).toLocaleString("en-IN")} fewer returned orders
                  </p>
                </div>
              ))}
            </div>
            <div className="flex items-start gap-2.5 rounded-2xl border border-semantic-emerald/30 bg-semantic-emerald/10 p-4 text-xs text-[var(--text-primary)]">
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-semantic-emerald" />
              <p>
                <strong>In simple words:</strong> Always show 3 honest estimates (Safe, Likely,
                Best-Case) so leadership never relies on exaggerated promises.
              </p>
            </div>
          </div>
        )}

        {/* STEP 7 */}
        {step === 7 && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-5 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-semantic-emerald" />
                <span className="font-semibold text-[var(--text-primary)]">
                  Task Created: Fix UrbanSutra Slim-Fit Size Chart
                </span>
                <Badge variant="amber">In Progress</Badge>
              </div>
              <p className="mt-2 text-xs text-[var(--text-secondary)]">
                Assigned to <strong>Product &amp; Sizing Team</strong> · Goal: bring returns back
                down from 55% toward normal levels and verify after 2 weeks.
              </p>
            </div>
            <div className="flex items-start gap-2.5 rounded-2xl border border-semantic-emerald/30 bg-semantic-emerald/10 p-4 text-xs text-[var(--text-primary)]">
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-semantic-emerald" />
              <p>
                <strong>In simple words:</strong> FitGuard tracks every fix from{" "}
                <em>&ldquo;Found it&rdquo; → &ldquo;Assigned it&rdquo; → &ldquo;Fixed it&rdquo;</em>{" "}
                so nothing gets forgotten.
              </p>
            </div>
          </div>
        )}

        {/* STEP 8 */}
        {step === 8 && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[var(--accent-primary)]/35 bg-[var(--accent-soft)] p-4 text-xs font-medium text-[var(--text-primary)]">
              Question asked:{" "}
              <strong>&ldquo;Why did the return rate increase recently?&rdquo;</strong>
            </div>
            {copilotObj && (
              <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-5">
                <p className="text-sm leading-relaxed text-[var(--text-primary)]">
                  {copilotObj.direct_answer}
                </p>
                <p className="text-xs text-semantic-emerald">
                  <strong>Recommended next step:</strong> {copilotObj.recommended_action}
                </p>
                <p className="font-mono text-[10px] text-[var(--text-secondary)]">
                  Checked from real database table: {copilotObj.evidence_source} (no made-up
                  numbers!)
                </p>
              </div>
            )}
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
