"use client";

import { Calculator, Save } from "lucide-react";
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
import { CustomSelect } from "@/components/ui/custom-select";
import {
  fetchCostAnalytics,
  saveCostAssumptions,
  type CostAnalyticsResponse,
} from "@/lib/costs-api";
import { formatINR } from "@/lib/dashboard-api";

const COLORS = ["#F43F8C", "#F97316", "#FB7185", "#FB923C", "#F59E0B", "#E11D48"];
const TOOLTIP_STYLE = {
  backgroundColor: "#140D10",
  border: "1px solid rgba(255,255,255,0.14)",
  borderRadius: "12px",
  color: "#FAF6F5",
  fontSize: "12px",
};

export function CostAnalyticsClient() {
  const [data, setData] = useState<CostAnalyticsResponse | null>(null);
  const [slice, setSlice] = useState<
    "by_brand" | "by_warehouse" | "by_region" | "by_reason" | "by_qc_grade"
  >("by_brand");
  const [revShip, setRevShip] = useState("88");
  const [proc, setProc] = useState("34");
  const [restock, setRestock] = useState("22");
  const [savedMsg, setSavedMsg] = useState("");

  useEffect(() => {
    fetchCostAnalytics()
      .then((res) => {
        setData(res);
        setRevShip(String(res.active_assumptions.reverse_shipping_inr));
        setProc(String(res.active_assumptions.processing_inr));
        setRestock(String(res.active_assumptions.restocking_inr));
      })
      .catch(() => {});
  }, []);

  const handleSave = async () => {
    if (!data) return;
    const a = data.active_assumptions;
    try {
      await saveCostAssumptions({
        forward_shipping_inr: a.forward_shipping_inr,
        reverse_shipping_inr: Number(revShip),
        packaging_inr: a.packaging_inr,
        processing_inr: Number(proc),
        restocking_inr: Number(restock),
        resaleable_recovery_pct: a.resaleable_recovery_pct,
        refurbish_recovery_pct: a.refurbish_recovery_pct,
        damaged_recovery_pct: a.damaged_recovery_pct,
      });
      setSavedMsg("Saved!");
      setTimeout(() => setSavedMsg(""), 2000);
      setData(await fetchCostAnalytics());
    } catch (err) {
      setSavedMsg(err instanceof Error ? err.message : "Failed to save.");
      setTimeout(() => setSavedMsg(""), 4000);
    }
  };

  if (!data) return <div className="glass-panel h-64 animate-pulse rounded-3xl" />;

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <div className="flex flex-wrap gap-2">
          <Badge variant="sunset">
            <Calculator className="h-3.5 w-3.5" />
            Return Loss Breakdown
          </Badge>
          <Badge variant="amber">
            {data.cost_basis_split.actual_share_pct}% Actual ·{" "}
            {(100 - data.cost_basis_split.actual_share_pct).toFixed(2)}% Estimated
          </Badge>
        </div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
          Return Cost <span className="text-sunset-gradient">&amp; Financial Impact</span>
        </h1>
        <p className="max-w-2xl text-xs text-[var(--text-secondary)]">
          Shows the true money lost on returns — packing, shipping, handling, and damaged stock —
          without counting the same refund twice.
        </p>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-[11px] text-[var(--text-secondary)]">Net Economic Loss</p>
          <p className="text-sunset-gradient mt-1 font-mono text-2xl font-bold">
            {formatINR(data.net_economic_loss_inr, true)}
          </p>
          <p className="font-mono text-[10px] text-[var(--text-secondary)]">
            Avg {formatINR(data.avg_loss_per_return_inr)} / return
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-[11px] text-[var(--text-secondary)]">Unrecovered COGS</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[var(--text-primary)]">
            {formatINR(data.unrecovered_cogs_inr, true)}
          </p>
          <p className="font-mono text-[10px] text-semantic-emerald">
            Salvaged: {formatINR(data.recovery_value_inr, true)}
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-[11px] text-[var(--text-secondary)]">Incremental Handling</p>
          <p className="mt-1 font-mono text-2xl font-bold text-semantic-amber">
            {formatINR(data.incremental_handling_inr, true)}
          </p>
          <p className="text-[10px] text-[var(--text-secondary)]">Rev. ship + QC + restock</p>
        </div>
        <div className="glass-panel rounded-2xl p-4">
          <p className="text-[11px] text-[var(--text-secondary)]">Refunds (Cash Offset)</p>
          <p className="mt-1 font-mono text-2xl font-bold text-[var(--text-secondary)]">
            {formatINR(data.refunds_cash_returned_inr, true)}
          </p>
          <p className="text-[10px] text-[var(--text-secondary)]">Tracked separately from COGS</p>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="glass-panel rounded-3xl p-6 lg:col-span-7">
          <h2 className="mb-3 font-display text-base font-semibold text-[var(--text-primary)]">
            True Economic Loss Components (INR)
          </h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.waterfall_components} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(168,162,158,0.14)" />
                <XAxis
                  type="number"
                  tickFormatter={(v) => formatINR(Number(v), true)}
                  tick={{ fontSize: 10, fill: "#9E9390" }}
                />
                <YAxis
                  type="category"
                  dataKey="component"
                  width={150}
                  tick={{ fontSize: 10, fill: "#9E9390" }}
                />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar dataKey="amount_inr" name="Cost (INR)" radius={[0, 6, 6, 0]}>
                  {data.waterfall_components.map((_, idx) => (
                    <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="glass-panel space-y-4 rounded-3xl p-6 lg:col-span-5">
          <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
            Editable Cost Assumptions (Saved in DB)
          </h2>
          <div className="grid gap-3">
            <label className="space-y-1 text-xs text-[var(--text-secondary)]">
              <span>Reverse Shipping (INR / return)</span>
              <input
                type="number"
                value={revShip}
                onChange={(e) => setRevShip(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
              />
            </label>
            <label className="space-y-1 text-xs text-[var(--text-secondary)]">
              <span>Processing &amp; QC (INR / return)</span>
              <input
                type="number"
                value={proc}
                onChange={(e) => setProc(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
              />
            </label>
            <label className="space-y-1 text-xs text-[var(--text-secondary)]">
              <span>Restocking Cost (INR / return)</span>
              <input
                type="number"
                value={restock}
                onChange={(e) => setRestock(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
              />
            </label>
          </div>
          <button
            type="button"
            onClick={() => void handleSave()}
            className="sunset-beam-cta inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold"
          >
            <Save className="h-3.5 w-3.5" />
            Save Assumptions {savedMsg && `· ${savedMsg}`}
          </button>
        </section>
      </div>

      <section className="glass-panel rounded-3xl p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
            Cost Breakdown by Segment
          </h2>
          <CustomSelect
            ariaLabel="Cost breakdown dimension"
            value={slice}
            onChange={(val) => setSlice(val as typeof slice)}
            className="min-w-[155px]"
            triggerClassName="py-1.5"
            options={[
              { value: "by_brand", label: "Brand" },
              { value: "by_warehouse", label: "Warehouse" },
              { value: "by_region", label: "Region" },
              { value: "by_reason", label: "Return Reason" },
              { value: "by_qc_grade", label: "QC Grade" },
            ]}
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="border-b border-[var(--border-subtle)] font-mono text-[10px] uppercase text-[var(--text-secondary)]">
              <tr>
                <th className="pb-2 pr-3">Segment</th>
                <th className="pb-2 pr-3 text-right">Returns</th>
                <th className="pb-2 pr-3 text-right">Unrec. COGS</th>
                <th className="pb-2 pr-3 text-right">Fwd + Pkg</th>
                <th className="pb-2 pr-3 text-right">Handling</th>
                <th className="pb-2 text-right">Net Economic Loss</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {data[slice].map((r) => (
                <tr key={r.label}>
                  <td className="py-2.5 pr-3 font-medium text-[var(--text-primary)]">{r.label}</td>
                  <td className="py-2.5 pr-3 text-right font-mono">{r.returned_items}</td>
                  <td className="py-2.5 pr-3 text-right font-mono">
                    {formatINR(r.unrecovered_cogs_inr, true)}
                  </td>
                  <td className="py-2.5 pr-3 text-right font-mono">
                    {formatINR(r.fwd_pkg_sunk_inr, true)}
                  </td>
                  <td className="py-2.5 pr-3 text-right font-mono">
                    {formatINR(r.handling_inr, true)}
                  </td>
                  <td className="py-2.5 text-right font-mono font-semibold text-semantic-rose">
                    {formatINR(r.net_economic_loss_inr, true)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
