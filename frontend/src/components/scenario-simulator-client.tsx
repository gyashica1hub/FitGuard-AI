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
  { key: "size_recommendation", label: "Show Size Tips Before Checkout" },
  { key: "size_chart_fix", label: "Fix Brand Size Charts" },
  { key: "listing_clarity", label: "Clearer Photos & Descriptions" },
  { key: "delivery_sla", label: "Faster Delivery & Better Couriers" },
  { key: "quality_inspection", label: "Fabric & Stitching Check Before Packing" },
  { key: "packaging_upgrade", label: "Stronger Protective Packaging" },
];

const SCENARIO_DISPLAY: Record<string, string> = {
  conservative: "Safe Estimate",
  expected: "Likely Estimate",
  optimistic: "Best Case",
};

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
            Savings Estimator
          </Badge>
          <Badge variant="amber">Estimates Only · Not Guaranteed</Badge>
        </div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
          What-If <span className="text-sunset-gradient">Savings Simulator</span>
        </h1>
        <p className="max-w-2xl text-xs text-[var(--text-secondary)]">
          Move the sliders to see how many returns and how much money your business could save under
          Safe, Likely, and Best-Case estimates.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="glass-panel space-y-4 rounded-3xl p-6 lg:col-span-5">
          <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
            Improvements to Try (%)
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
                    <p className="text-[11px] font-semibold text-[var(--text-secondary)]">
                      {SCENARIO_DISPLAY[sc.scenario] ?? sc.label}
                    </p>
                    <p className="mt-1 font-mono text-xl font-bold text-[var(--text-primary)]">
                      {formatINR(sc.net_benefit_inr, true)}
                    </p>
                    <p className="mt-1 text-[11px] font-medium text-semantic-emerald">
                      {Math.round(sc.avoided_returns).toLocaleString("en-IN")} fewer returns
                    </p>
                    <p className="mt-0.5 text-[10px] text-[var(--text-secondary)]">
                      Cost: {formatINR(sc.intervention_cost_inr, true)} · {sc.roi_pct}% return
                    </p>
                  </div>
                ))}
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={result.scenarios.map((s) => ({
                      ...s,
                      displayLabel: SCENARIO_DISPLAY[s.scenario] ?? s.label,
                    }))}
                    margin={{ top: 8, right: 16, left: 4, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(168,162,158,0.14)" />
                    <XAxis dataKey="displayLabel" tick={{ fontSize: 11, fill: "#7A6F6C" }} />
                    <YAxis
                      width={74}
                      tickFormatter={(v) => formatINR(Number(v), true)}
                      tick={{ fontSize: 10, fill: "#7A6F6C" }}
                    />
                    <Tooltip
                      contentStyle={TOOLTIP_STYLE}
                      formatter={(val) => [formatINR(Number(val ?? 0), true), "Estimated Savings"]}
                    />
                    <Bar dataKey="net_benefit_inr" name="Estimated Savings" radius={[8, 8, 0, 0]}>
                      <Cell fill="#F59E0B" />
                      <Cell fill="#F43F8C" />
                      <Cell fill="#10B981" />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <p className="text-[11px] text-[var(--text-secondary)]">
                Estimates based on the last 18 months of sample orders. Actual real-world savings
                may vary.
              </p>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
