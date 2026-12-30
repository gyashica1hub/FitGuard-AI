"use client";

import { MessageSquareText, Sparkles, Star, TrendingUp } from "lucide-react";
import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { Badge } from "@/components/ui/badge";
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
  const [clsResult, setClsResult] = useState<ClassifyReviewResult | null>(null);
  const [classifying, setClassifying] = useState(false);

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
              Phase 9 · Review Intelligence (NLP)
            </Badge>
            <Badge variant="amber">Synthetic Linked Reviews</Badge>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Customer Feedback <span className="text-sunset-gradient">&amp; Aspect NLP</span>
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Sentiment breakdown, 10-aspect complaint classification, emerging Q4 complaint spikes,
            and live TF-IDF classifier benchmarked on a chronological holdout split.
          </p>
        </div>

        <select
          aria-label="Filter reviews by brand"
          value={brandCode}
          onChange={(e) => setBrandCode(e.target.value)}
          className="rounded-xl border border-[var(--border-glass)] bg-[var(--surface-card)] px-3 py-2 text-xs text-[var(--text-primary)]"
        >
          <option value="">All Brands</option>
          <option value="BR-URS">UrbanSutra</option>
          <option value="BR-KYT">Kaya Thread</option>
          <option value="BR-DCD">Deccan Drape</option>
          <option value="BR-VSL">Vastra Loom</option>
          <option value="BR-NRW">NoirWeave</option>
          <option value="BR-MTC">Mitti &amp; Co.</option>
        </select>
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

      {/* Brand sentiment + Emerging spikes */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="glass-panel rounded-3xl p-6">
          <h2 className="mb-3 font-display text-base font-semibold text-[var(--text-primary)]">
            Brand-Level Sentiment Distribution (%)
          </h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={overview?.brand_sentiment ?? []} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(168,162,158,0.14)" />
                <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 10, fill: "#9E9390" }} />
                <YAxis
                  type="category"
                  dataKey="brand_name"
                  width={105}
                  tick={{ fontSize: 10, fill: "#9E9390" }}
                />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar dataKey="negative_pct" stackId="a" name="Negative %" fill="#F43F8C" />
                <Bar dataKey="neutral_pct" stackId="a" name="Neutral %" fill="#F59E0B" />
                <Bar
                  dataKey="positive_pct"
                  stackId="a"
                  name="Positive %"
                  fill="#10B981"
                  radius={[0, 6, 6, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="glass-panel space-y-3 rounded-3xl p-6">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-[var(--accent-primary)]" />
            <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
              Emerging Complaint Spikes (Q4 vs Q3 2026)
            </h2>
          </div>
          <div className="space-y-2.5">
            {(overview?.emerging_spikes ?? []).map((sp) => (
              <button
                key={sp.aspect}
                type="button"
                onClick={() => setAspectFilter(sp.aspect)}
                className="flex w-full items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/70 px-4 py-3 text-left transition hover:border-[var(--accent-primary)]/50"
              >
                <div>
                  <p className="text-xs font-semibold text-[var(--text-primary)]">{sp.label}</p>
                  <p className="font-mono text-[10px] text-[var(--text-secondary)]">
                    {sp.baseline_share_pct}% → {sp.current_share_pct}% ({sp.current_count} reviews)
                  </p>
                </div>
                <Badge variant={sp.delta_pp > 0 ? "rose" : "emerald"}>
                  {sp.delta_pp > 0 ? "+" : ""}
                  {sp.delta_pp} pp
                </Badge>
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Live classifier sandbox + NLP Evaluation */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="glass-panel space-y-3 rounded-3xl p-6">
          <h2 className="flex items-center gap-2 font-display text-base font-semibold text-[var(--text-primary)]">
            <Sparkles className="h-4 w-4 text-[var(--accent-primary)]" />
            Live Review Classifier (TF-IDF + Logistic Regression)
          </h2>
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
          <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
            NLP Holdout Evaluation ({evalReport?.split_strategy})
          </h2>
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
          <select
            aria-label="Filter evidence by complaint aspect"
            value={aspectFilter}
            onChange={(e) => setAspectFilter(e.target.value)}
            className="rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
          >
            <option value="">All Aspects</option>
            {(overview?.aspects ?? []).map((a) => (
              <option key={a.aspect} value={a.aspect}>
                {a.label} ({a.count})
              </option>
            ))}
          </select>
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
