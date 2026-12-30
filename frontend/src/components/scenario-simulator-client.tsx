"use client";

import { FlaskConical } from "lucide-react";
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

import { Badge } from "@/components/ui/badge";
import { runSimulation, type SimulateRequest, type SimulateResponse } from "@/lib/costs-api";
import { formatINR } from "@/lib/dashboard-api";

const LEVER_LABELS: { key: keyof SimulateRequest; label: string }[] = [
  { key: "size_recommendation", label: "AI Size & Fit Recommendation Rollout" },
  { key: "size_chart_fix", label: "Brand-Specific Size Chart Correction" },
  { key: "listing_clarity", label: "Color-Accurate Imagery & Copy" },
  { key: "delivery_sla", label: "Carrier Rebalancing & SLA Reduction" },
  { key: "quality_inspection", label: "Pre-Dispatch Fabric & Stitching QC" },
  { key: "packaging_upgrade", label: "Protective Packaging Upgrade" },
];

const TOOLTIP_STYLE = {
  backgroundColor: "#140D10",
  border: "1px solid rgba(255,255,255,0.14)",
  borderRadius: "12px",
  color: "#FAF6F5",
  fontSize: "12px",
};

export function ScenarioSimulatorClient() {
  const [levers, setLevers] = useState<SimulateRequest>({
    size_recommendation: 65,
    size_chart_fix: 55,
    listing_clarity: 45,
    delivery_sla: 60,
    quality_inspection: 45,
    packaging_upgrade: 30,
  });
  const [result, setResult] = useState<SimulateResponse | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      runSimulation(levers)
        .then(setResult)
        .catch(() => {});
    }, 120);
    return () => clearTimeout(timer);
  }, [levers]);

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <div className="flex flex-wrap gap-2">
          <Badge variant="sunset">
            <FlaskConical className="h-3.5 w-3.5" />
            Phase 10 · Transparent Decision Simulator
          </Badge>
          <Badge variant="amber">Not Guaranteed Real-World Outcomes</Badge>
        </div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
          What-If <span className="text-sunset-gradient">Scenario Simulator</span>
        </h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Adjust intervention rollout intensity to estimate Conservative, Expected, and Optimistic
          return reductions, savings, costs, and ROI.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="glass-panel space-y-4 rounded-3xl p-6 lg:col-span-5">
          <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
            Intervention Levers (Adoption / Rollout %)
          </h2>
          {LEVER_LABELS.map((l) => (
            <div key={l.key} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-[var(--text-primary)]">{l.label}</span>
                <span className="font-mono text-[var(--accent-primary)]">{levers[l.key]}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={levers[l.key]}
                onChange={(e) =>
                  setLevers((prev) => ({ ...prev, [l.key]: Number(e.target.value) }))
                }
                className="w-full accent-[#F43F8C]"
              />
            </div>
          ))}
        </section>

        <section className="glass-panel space-y-5 rounded-3xl p-6 lg:col-span-7">
          {result && (
            <>
              <div className="grid gap-3 sm:grid-cols-3">
                {result.scenarios.map((sc) => (
                  <div
                    key={sc.scenario}
                    className={`rounded-2xl border p-4 ${
                      sc.scenario === "expected"
                        ? "border-[var(--accent-primary)]/45 bg-[var(--accent-soft)]"
                        : "border-[var(--border-subtle)] bg-[var(--surface-canvas)]/70"
                    }`}
                  >
                    <p className="font-mono text-[10px] uppercase text-[var(--text-secondary)]">
                      {sc.label}
                    </p>
                    <p className="mt-1 font-mono text-xl font-bold text-[var(--text-primary)]">
                      {formatINR(sc.net_benefit_inr, true)}
                    </p>
                    <p className="mt-1 font-mono text-[11px] text-semantic-emerald">
                      ROI: {sc.roi_pct}% · -{Math.round(sc.avoided_returns)} ret.
                    </p>
                    <p className="font-mono text-[10px] text-[var(--text-secondary)]">
                      Cost: {formatINR(sc.intervention_cost_inr, true)}
                    </p>
                  </div>
                ))}
              </div>

              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={result.scenarios}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(168,162,158,0.14)" />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#9E9390" }} />
                    <YAxis
                      tickFormatter={(v) => formatINR(Number(v), true)}
                      tick={{ fontSize: 10, fill: "#9E9390" }}
                    />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Bar dataKey="net_benefit_inr" name="Net Benefit (INR)" radius={[8, 8, 0, 0]}>
                      <Cell fill="#F59E0B" />
                      <Cell fill="#F43F8C" />
                      <Cell fill="#10B981" />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <p className="font-mono text-[10px] text-[var(--text-secondary)]">
                {result.disclaimer}
              </p>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
