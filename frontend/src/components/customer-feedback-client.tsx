"use client";

import { MessageSquareText, Sparkles, Star, TrendingUp } from "lucide-react";
import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { Badge } from "@/components/ui/badge";
import { CustomSelect } from "@/components/ui/custom-select";
import { fetchDashboardFilters } from "@/lib/dashboard-api";
import {
  classifyReview,
  fetchNlpEvaluation,
  fetchReviewEvidence,
  fetchReviewsOverview,
  type ClassifyReviewResult,
  type NlpEvaluationReport,
  type ReviewEvidenceItem,
  type ReviewsOverview,
} from "@/lib/reviews-api";

const TOOLTIP_STYLE = {
  backgroundColor: "#140D10",
  border: "1px solid rgba(255,255,255,0.14)",
  borderRadius: "12px",
  color: "#FAF6F5",
  fontSize: "12px",
};

export function CustomerFeedbackClient() {
  const [brandCode, setBrandCode] = useState("");
  const [aspectFilter, setAspectFilter] = useState("");
  const [overview, setOverview] = useState<ReviewsOverview | null>(null);
  const [evidence, setEvidence] = useState<ReviewEvidenceItem[]>([]);
  const [evalReport, setEvalReport] = useState<NlpEvaluationReport | null>(null);
  const [sampleText, setSampleText] = useState(
    "Ordered my usual size M kurta but chest and shoulders feel way too tight."
  );
  const [brands, setBrands] = useState<{ value: string; label: string }[]>([]);
  const [clsResult, setClsResult] = useState<ClassifyReviewResult | null>(null);
  const [classifying, setClassifying] = useState(false);

  useEffect(() => {
    fetchDashboardFilters()
      .then((f) => setBrands(f.brands))
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchReviewsOverview(brandCode)
      .then(setOverview)
      .catch(() => {});
  }, [brandCode]);

  useEffect(() => {
    fetchReviewEvidence(aspectFilter, brandCode, 10)
      .then(setEvidence)
      .catch(() => {});
  }, [aspectFilter, brandCode]);

  useEffect(() => {
    fetchNlpEvaluation()
      .then(setEvalReport)
      .catch(() => {});
  }, []);

  const handleClassify = async () => {
    if (sampleText.trim().length < 5) return;
    setClassifying(true);
    try {
      setClsResult(await classifyReview(sampleText));
    } finally {
      setClassifying(false);
    }
  };

  const sent = overview?.sentiment_distribution ?? {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="sunset">
              <MessageSquareText className="h-3.5 w-3.5" />
              Customer Review Insights
            </Badge>
            <Badge variant="amber">Sample Linked Reviews</Badge>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Customer <span className="text-sunset-gradient">Feedback &amp; Reviews</span>
          </h1>
          <p className="max-w-2xl text-xs text-[var(--text-secondary)]">
            Groups thousands of buyer reviews automatically so teams instantly see the top
            complaints (tight fit, color mismatch, late delivery) and spot new issues early.
          </p>
        </div>

        <CustomSelect
          ariaLabel="Filter reviews by brand"
          value={brandCode}
          onChange={setBrandCode}
          className="min-w-[165px]"
          triggerClassName="bg-[var(--surface-card)]"
          options={[{ value: "", label: "All Brands" }, ...brands]}
        />
      </div>

      {/* Sentiment KPI strip */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-[11px] text-[var(--text-secondary)]">Total Linked Reviews</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[var(--text-primary)]">
            {(overview?.total_reviews ?? 0).toLocaleString("en-IN")}
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-[11px] text-[var(--text-secondary)]">Positive Share</p>
          <p className="mt-1 font-mono text-2xl font-bold text-semantic-emerald">
            {sent.positive?.pct ?? 0}%
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-[11px] text-[var(--text-secondary)]">Neutral Share</p>
          <p className="mt-1 font-mono text-2xl font-bold text-semantic-amber">
            {sent.neutral?.pct ?? 0}%
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-[11px] text-[var(--text-secondary)]">Negative Share</p>
          <p className="mt-1 font-mono text-2xl font-bold text-semantic-rose">
            {sent.negative?.pct ?? 0}%
          </p>
        </div>
      </section>

      {/* Brand sentiment + Rising complaints */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="glass-panel flex flex-col rounded-3xl p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                How Buyers Feel by Brand
              </h2>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Share of unhappy, neutral, and happy reviews
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-[var(--text-secondary)]">
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-[#F43F8C]" /> Unhappy
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-[#F59E0B]" /> Neutral
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-[#10B981]" /> Happy
              </span>
            </div>
          </div>

          <div
            className="w-full flex-1"
            style={{
              minHeight: `${Math.max(380, (overview?.brand_sentiment.length ?? 8) * 32)}px`,
            }}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={overview?.brand_sentiment ?? []}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
                barCategoryGap="24%"
              >
                <CartesianGrid
                  horizontal={false}
                  strokeDasharray="3 3"
                  stroke="rgba(168,162,158,0.18)"
                />
                <XAxis
                  type="number"
                  domain={[0, 100]}
                  ticks={[0, 25, 50, 75, 100]}
                  allowDataOverflow
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fontSize: 10, fill: "#7A6F6C" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="brand_name"
                  width={122}
                  interval={0}
                  tick={{ fontSize: 11, fill: "#6B5E5B" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  formatter={(val, name) => [`${Number(val ?? 0).toFixed(1)}%`, String(name ?? "")]}
                />
                <Bar dataKey="negative_pct" stackId="a" name="Unhappy" fill="#F43F8C" />
                <Bar dataKey="neutral_pct" stackId="a" name="Neutral" fill="#F59E0B" />
                <Bar
                  dataKey="positive_pct"
                  stackId="a"
                  name="Happy"
                  fill="#10B981"
                  radius={[0, 6, 6, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="glass-panel flex flex-col gap-3 rounded-3xl p-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-[var(--accent-primary)]" />
              <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                Complaints Rising Fastest
              </h2>
            </div>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Oct–Dec vs Jul–Sep 2026 · Click any row to read buyer reviews
            </p>
          </div>
          <div className="flex flex-1 flex-col justify-between gap-2.5">
            {(overview?.emerging_spikes ?? []).map((sp) => (
              <button
                key={sp.aspect}
                type="button"
                onClick={() => setAspectFilter(sp.aspect)}
                className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/70 px-4 py-3 text-left transition hover:border-[var(--accent-primary)]/50"
              >
                <div>
                  <p className="text-xs font-semibold text-[var(--text-primary)]">{sp.label}</p>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    {sp.baseline_share_pct}% → {sp.current_share_pct}% of reviews (
                    {sp.current_count.toLocaleString("en-IN")} buyers)
                  </p>
                </div>
                <Badge variant={sp.delta_pp > 0 ? "rose" : "emerald"} className="shrink-0">
                  {sp.delta_pp > 0 ? `Up ${sp.delta_pp}` : `Down ${Math.abs(sp.delta_pp)}`} pts
                </Badge>
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Live review tester + Accuracy */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="glass-panel space-y-3 rounded-3xl p-6">
          <div className="space-y-0.5">
            <h2 className="flex items-center gap-2 font-display text-base font-semibold text-[var(--text-primary)]">
              <Sparkles className="h-4 w-4 text-[var(--accent-primary)]" />
              Test Any Review
            </h2>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Paste a buyer comment to instantly see mood and complaint category.
            </p>
          </div>
          <textarea
            rows={3}
            value={sampleText}
            onChange={(e) => setSampleText(e.target.value)}
            className="w-full rounded-2xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] p-3 text-xs text-[var(--text-primary)]"
          />
          <button
            type="button"
            disabled={classifying}
            onClick={() => void handleClassify()}
            className="sunset-beam-cta rounded-full px-4 py-2 text-xs font-semibold"
          >
            {classifying ? "Classifying…" : "Classify Review"}
          </button>
          {clsResult && (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/70 p-3.5 text-xs">
              <div className="flex flex-wrap gap-2">
                <Badge variant={clsResult.sentiment === "negative" ? "rose" : "emerald"}>
                  {clsResult.sentiment} ({Math.round(clsResult.sentiment_confidence * 100)}%)
                </Badge>
                <Badge variant="sunset">
                  {clsResult.aspect_label} ({Math.round(clsResult.aspect_confidence * 100)}%)
                </Badge>
              </div>
              <p className="mt-2 font-mono text-[10px] text-[var(--text-secondary)]">
                {clsResult.note}
              </p>
            </div>
          )}
        </section>

        <section className="glass-panel space-y-3 rounded-3xl p-6">
          <div className="space-y-0.5">
            <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
              How Accurate Is Review Sorting?
            </h2>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Checked fairly on newer reviews the sorter had never seen before.
            </p>
          </div>
          {evalReport && (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--border-subtle)] font-mono text-[10px] uppercase text-[var(--text-secondary)]">
                    <tr>
                      <th className="pb-2">Task / Model</th>
                      <th className="pb-2 text-right">Accuracy</th>
                      <th className="pb-2 text-right">Macro-F1</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {evalReport.aspect_models.map((m) => (
                      <tr key={`asp-${m.model}`}>
                        <td className="py-2 text-[var(--text-primary)]">Aspect · {m.model}</td>
                        <td className="py-2 text-right font-mono">{m.accuracy.toFixed(4)}</td>
                        <td className="py-2 text-right font-mono text-[var(--accent-primary)]">
                          {m.macro_f1.toFixed(4)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ul className="list-disc space-y-1 pl-4 text-[11px] text-[var(--text-secondary)]">
                {evalReport.limitations.map((lim, i) => (
                  <li key={i}>{lim}</li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>

      {/* Aspect keywords + Evidence viewer */}
      <section className="glass-panel space-y-4 rounded-3xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
            Anonymized Review Evidence &amp; Aspect Keywords
          </h2>
          <CustomSelect
            ariaLabel="Filter evidence by complaint aspect"
            value={aspectFilter}
            onChange={setAspectFilter}
            className="min-w-[200px]"
            triggerClassName="py-1.5"
            options={[
              { value: "", label: "All Aspects" },
              ...(overview?.aspects ?? []).map((a) => ({
                value: a.aspect,
                label: `${a.label} (${a.count})`,
              })),
            ]}
          />
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {evidence.map((rv) => (
            <article
              key={rv.id}
              className="space-y-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/70 p-4 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[var(--text-primary)]">{rv.title}</span>
                <span className="inline-flex items-center gap-0.5 font-mono text-[10px] text-semantic-amber">
                  <Star className="h-3 w-3 fill-current" />
                  {rv.rating}
                </span>
              </div>
              <p className="text-[var(--text-secondary)]">{rv.review_text}</p>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 font-mono text-[10px] text-[var(--text-secondary)]">
                <span>
                  {rv.brand_name} · {rv.review_date}
                </span>
                <Badge variant={rv.sentiment === "negative" ? "rose" : "emerald"}>
                  {rv.aspect_label}
                </Badge>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
