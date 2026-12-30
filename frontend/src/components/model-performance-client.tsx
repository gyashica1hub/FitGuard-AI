"use client";

import { AlertTriangle, Award, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Badge } from "@/components/ui/badge";
import { formatINR } from "@/lib/dashboard-api";
import { fetchModelPerformance, type ModelPerformanceReport } from "@/lib/risk-api";

const TOOLTIP_STYLE = {
  backgroundColor: "#140D10",
  border: "1px solid rgba(255,255,255,0.14)",
  borderRadius: "12px",
  color: "#FAF6F5",
  fontSize: "12px",
};

export function ModelPerformanceClient() {
  const [report, setReport] = useState<ModelPerformanceReport | null>(null);
  const [selectedKey, setSelectedKey] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchModelPerformance()
      .then((data) => {
        setReport(data);
        setSelectedKey(data.champion_model_key);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load report."));
  }, []);

  if (error) {
    return (
      <div className="glass-panel flex items-center gap-3 rounded-3xl p-6 text-sm text-semantic-rose">
        <AlertTriangle className="h-5 w-5" />
        <span>{error}</span>
      </div>
    );
  }

  if (!report) {
    return <div className="glass-panel h-64 animate-pulse rounded-3xl" />;
  }

  const active = report.models.find((m) => m.model_key === selectedKey) ?? report.models[0];
  const cm = active.confusion_matrix_050;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="sunset">
            <Award className="h-3.5 w-3.5" />
            Champion: {report.champion_model_name}
          </Badge>
          <Badge variant="emerald">
            <ShieldCheck className="h-3.5 w-3.5" />
            Chronological Split · Zero Leakage
          </Badge>
          <Badge variant="amber">Synthetic Demo Data</Badge>
        </div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
          Model <span className="text-sunset-gradient">Performance &amp; Calibration</span>
        </h1>
        <p className="font-mono text-xs text-[var(--text-secondary)]">
          Train: {report.split.train_rows.toLocaleString("en-IN")} ({report.split.train_date_range})
          · Val: {report.split.val_rows.toLocaleString("en-IN")} · Holdout Test:{" "}
          {report.split.test_rows.toLocaleString("en-IN")} ({report.split.test_date_range})
        </p>
      </div>

      {/* Comparison Table */}
      <section className="glass-panel overflow-hidden rounded-3xl p-6">
        <h2 className="mb-1 font-display text-base font-semibold text-[var(--text-primary)]">
          Holdout Test Set Comparison (Click row to inspect curves)
        </h2>
        <p className="mb-4 text-xs text-[var(--text-secondary)]">
          Models compared beyond raw accuracy using PR-AUC, ROC-AUC, Brier calibration, and net
          business savings.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="border-b border-[var(--border-subtle)] font-mono text-[10px] uppercase tracking-wider text-[var(--text-secondary)]">
              <tr>
                <th className="pb-3 pr-4">Model</th>
                <th className="pb-3 pr-3 text-right">ROC-AUC</th>
                <th className="pb-3 pr-3 text-right">PR-AUC</th>
                <th className="pb-3 pr-3 text-right">Brier (Raw → Cal)</th>
                <th className="pb-3 pr-3 text-right">Prec@0.5</th>
                <th className="pb-3 pr-3 text-right">Recall@0.5</th>
                <th className="pb-3 pr-3 text-right">F1@0.5</th>
                <th className="pb-3 text-right">Best Thresh Savings</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {report.models.map((m) => {
                const isSelected = m.model_key === active.model_key;
                const isChamp = m.model_key === report.champion_model_key;
                return (
                  <tr
                    key={m.model_key}
                    onClick={() => setSelectedKey(m.model_key)}
                    className={`cursor-pointer transition ${
                      isSelected
                        ? "bg-[var(--accent-soft)]"
                        : "hover:bg-[var(--surface-elevated)]/50"
                    }`}
                  >
                    <td className="py-3 pr-4 font-medium text-[var(--text-primary)]">
                      {m.model_name}{" "}
                      {isChamp && (
                        <Badge variant="sunset" className="ml-2">
                          Champion
                        </Badge>
                      )}
                    </td>
                    <td className="py-3 pr-3 text-right font-mono">{m.roc_auc.toFixed(4)}</td>
                    <td className="py-3 pr-3 text-right font-mono font-semibold text-[var(--accent-primary)]">
                      {m.pr_auc.toFixed(4)}
                    </td>
                    <td className="py-3 pr-3 text-right font-mono">
                      {m.brier_score_raw.toFixed(4)} → {m.brier_score_calibrated.toFixed(4)}
                    </td>
                    <td className="py-3 pr-3 text-right font-mono">
                      {m.precision_at_050.toFixed(3)}
                    </td>
                    <td className="py-3 pr-3 text-right font-mono">{m.recall_at_050.toFixed(3)}</td>
                    <td className="py-3 pr-3 text-right font-mono">{m.f1_at_050.toFixed(3)}</td>
                    <td className="py-3 text-right font-mono text-semantic-emerald">
                      {formatINR(m.optimal_threshold_net_savings_inr)} @{m.optimal_threshold}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Diagnostic Curves */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="glass-panel rounded-3xl p-6">
          <h2 className="mb-3 font-display text-sm font-semibold text-[var(--text-primary)]">
            ROC Curve — {active.model_name} (AUC {active.roc_auc.toFixed(3)})
          </h2>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={active.roc_curve}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(168,162,158,0.14)" />
                <XAxis
                  dataKey="x"
                  type="number"
                  domain={[0, 1]}
                  tick={{ fontSize: 10, fill: "#9E9390" }}
                />
                <YAxis domain={[0, 1]} tick={{ fontSize: 10, fill: "#9E9390" }} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <ReferenceLine
                  segment={[
                    { x: 0, y: 0 },
                    { x: 1, y: 1 },
                  ]}
                  stroke="#737A75"
                  strokeDasharray="4 4"
                />
                <Line
                  type="monotone"
                  dataKey="y"
                  name="TPR"
                  stroke="#F43F8C"
                  strokeWidth={2.2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="glass-panel rounded-3xl p-6">
          <h2 className="mb-3 font-display text-sm font-semibold text-[var(--text-primary)]">
            Calibration Curve (Platt Recalibrated)
          </h2>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={active.calibration_curve}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(168,162,158,0.14)" />
                <XAxis
                  dataKey="mean_predicted"
                  type="number"
                  domain={[0, 1]}
                  tick={{ fontSize: 10, fill: "#9E9390" }}
                />
                <YAxis domain={[0, 1]} tick={{ fontSize: 10, fill: "#9E9390" }} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <ReferenceLine
                  segment={[
                    { x: 0, y: 0 },
                    { x: 1, y: 1 },
                  ]}
                  stroke="#737A75"
                  strokeDasharray="4 4"
                />
                <Line
                  type="monotone"
                  dataKey="observed_rate"
                  name="Observed Rate"
                  stroke="#F97316"
                  strokeWidth={2.2}
                  dot={{ r: 4, fill: "#F97316" }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="glass-panel rounded-3xl p-6">
          <h2 className="mb-1 font-display text-sm font-semibold text-[var(--text-primary)]">
            Business Cost-Sensitive Threshold Curve
          </h2>
          <p className="mb-3 text-[11px] text-[var(--text-secondary)]">
            Intervention cost ₹{report.business_cost_assumptions.intervention_cost_inr} ·
            Preventable loss ₹{report.business_cost_assumptions.preventable_return_loss_inr} ·
            Assumed efficacy {report.business_cost_assumptions.intervention_efficacy_pct}%
          </p>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={active.threshold_sweep}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(168,162,158,0.14)" />
                <XAxis dataKey="threshold" tick={{ fontSize: 10, fill: "#9E9390" }} />
                <YAxis
                  tickFormatter={(v) => formatINR(Number(v), true)}
                  tick={{ fontSize: 10, fill: "#9E9390" }}
                />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <ReferenceLine y={0} stroke="rgba(255,255,255,0.28)" />
                <Bar
                  dataKey="net_savings_inr"
                  name="Net Savings (INR)"
                  fill="#10B981"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="glass-panel rounded-3xl p-6">
          <h2 className="mb-3 font-display text-sm font-semibold text-[var(--text-primary)]">
            Global Feature Importance — {active.model_name}
          </h2>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={active.feature_importance.slice(0, 8)} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(168,162,158,0.14)" />
                <XAxis type="number" tick={{ fontSize: 10, fill: "#9E9390" }} />
                <YAxis
                  type="category"
                  dataKey="feature"
                  width={150}
                  tick={{ fontSize: 10, fill: "#9E9390" }}
                />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar
                  dataKey="importance"
                  name="Relative Importance"
                  fill="#FB7185"
                  radius={[0, 6, 6, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Confusion Matrix + Limitations */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="glass-panel rounded-3xl p-6">
          <h2 className="mb-4 font-display text-sm font-semibold text-[var(--text-primary)]">
            Confusion Matrix @ 0.50 Threshold
          </h2>
          <div className="grid grid-cols-2 gap-3 text-center">
            <div className="rounded-2xl border border-semantic-emerald/30 bg-semantic-emerald/10 p-4">
              <p className="font-mono text-2xl font-bold text-semantic-emerald">
                {cm.tn.toLocaleString("en-IN")}
              </p>
              <p className="text-[11px] text-[var(--text-secondary)]">True Negatives (Kept)</p>
            </div>
            <div className="rounded-2xl border border-semantic-amber/30 bg-semantic-amber/10 p-4">
              <p className="font-mono text-2xl font-bold text-semantic-amber">
                {cm.fp.toLocaleString("en-IN")}
              </p>
              <p className="text-[11px] text-[var(--text-secondary)]">False Positives</p>
            </div>
            <div className="rounded-2xl border border-semantic-rose/30 bg-semantic-rose/10 p-4">
              <p className="font-mono text-2xl font-bold text-semantic-rose">
                {cm.fn.toLocaleString("en-IN")}
              </p>
              <p className="text-[11px] text-[var(--text-secondary)]">False Negatives</p>
            </div>
            <div className="rounded-2xl border border-[var(--accent-primary)]/35 bg-[var(--accent-soft)] p-4">
              <p className="font-mono text-2xl font-bold text-[var(--accent-primary)]">
                {cm.tp.toLocaleString("en-IN")}
              </p>
              <p className="text-[11px] text-[var(--text-secondary)]">True Positives (Returned)</p>
            </div>
          </div>
        </section>

        <section className="glass-panel rounded-3xl p-6">
          <h2 className="mb-3 font-display text-sm font-semibold text-[var(--text-primary)]">
            Model Limitations &amp; Leakage Guardrails
          </h2>
          <ul className="list-disc space-y-2 pl-5 text-xs text-[var(--text-secondary)]">
            {report.limitations.map((lim, i) => (
              <li key={i}>{lim}</li>
            ))}
          </ul>
          <p className="mt-4 font-mono text-[10px] text-[var(--text-secondary)]">
            Excluded post-order leakage columns ({report.banned_leakage_columns_excluded.length}):{" "}
            {report.banned_leakage_columns_excluded.slice(0, 8).join(", ")}…
          </p>
        </section>
      </div>
    </div>
  );
}
