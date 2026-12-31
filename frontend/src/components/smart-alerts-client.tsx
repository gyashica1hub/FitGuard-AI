"use client";

import { Bell, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { CustomSelect } from "@/components/ui/custom-select";
import {
  fetchAlerts,
  runAlertScan,
  updateAlertStatus,
  type AlertsListResponse,
  type SmartAlertItem,
} from "@/lib/rca-api";

const STATUS_OPTIONS: SmartAlertItem["status"][] = [
  "open",
  "acknowledged",
  "investigating",
  "escalated",
  "resolved",
  "dismissed",
];

function severityVariant(sev: SmartAlertItem["severity"]) {
  if (sev === "critical" || sev === "high") return "rose";
  if (sev === "medium") return "amber";
  return "neutral";
}

export function SmartAlertsClient() {
  const [data, setData] = useState<AlertsListResponse | null>(null);
  const [severity, setSeverity] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [scanning, setScanning] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetchAlerts(severity, statusFilter);
    setData(res);
  }, [severity, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleScan = async () => {
    setScanning(true);
    setAuthError(null);
    try {
      await runAlertScan();
      await load();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Could not run alert scan.");
    } finally {
      setScanning(false);
    }
  };

  const handleStatusChange = async (id: number, next: SmartAlertItem["status"]) => {
    setAuthError(null);
    try {
      await updateAlertStatus(id, next);
      await load();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Could not update alert status.");
    }
  };

  const bench = data?.daily_detector_benchmark;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <Badge variant="sunset">
            <Bell className="h-3.5 w-3.5" />
            Automatic Issue Alerts
          </Badge>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Smart <span className="text-sunset-gradient">Alert Centre</span>
          </h1>
          <p className="max-w-2xl text-xs text-[var(--text-secondary)]">
            Automatically spots sudden jumps in returns across warehouses, brands, and couriers so
            teams can act early — ignoring small low-order noise.
          </p>
        </div>

        <button
          type="button"
          disabled={scanning}
          onClick={() => void handleScan()}
          className="sunset-beam-cta inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold hover:brightness-110 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${scanning ? "animate-spin" : ""}`} />
          {scanning ? "Scanning…" : "Check for New Alerts"}
        </button>
      </div>

      {bench && (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="glass-panel rounded-2xl p-4">
            <p className="text-[11px] text-[var(--text-secondary)]">Days Checked</p>
            <p className="mt-1 font-mono text-2xl font-bold text-[var(--text-primary)]">
              {bench.days_evaluated}
            </p>
            <p className="text-[10px] text-[var(--text-secondary)]">Daily return monitoring</p>
          </div>
          <div className="glass-panel rounded-2xl p-4">
            <p className="text-[11px] text-[var(--text-secondary)]">Sudden Jump Days</p>
            <p className="mt-1 font-mono text-2xl font-bold text-[var(--accent-primary)]">
              {bench.z_score_flags}
            </p>
            <p className="text-[10px] text-[var(--text-secondary)]">Way above recent normal</p>
          </div>
          <div className="glass-panel rounded-2xl p-4">
            <p className="text-[11px] text-[var(--text-secondary)]">Extreme Spike Days</p>
            <p className="mt-1 font-mono text-2xl font-bold text-semantic-amber">
              {bench.iqr_flags}
            </p>
            <p className="text-[10px] text-[var(--text-secondary)]">
              Above {bench.iqr_upper_fence_pct ?? "—"}% return rate
            </p>
          </div>
          <div className="glass-panel rounded-2xl p-4">
            <p className="text-[11px] text-[var(--text-secondary)]">Unusual Pattern Days</p>
            <p className="mt-1 font-mono text-2xl font-bold text-semantic-rose">
              {bench.iforest_flags}
            </p>
            <p className="text-[10px] text-[var(--text-secondary)]">Combined order anomalies</p>
          </div>
        </section>
      )}

      {authError && (
        <div className="rounded-2xl border border-semantic-amber/40 bg-semantic-amber/10 p-3 text-xs text-semantic-amber">
          {authError}{" "}
          {authError.includes("Sign in") && (
            <a href="/login" className="font-semibold underline">
              Sign in →
            </a>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <CustomSelect
          ariaLabel="Filter alert priority"
          value={severity}
          onChange={setSeverity}
          className="min-w-[150px]"
          triggerClassName="bg-[var(--surface-card)]"
          options={[
            { value: "", label: "All Priorities" },
            { value: "critical", label: "Critical" },
            { value: "high", label: "High" },
            { value: "medium", label: "Medium" },
            { value: "low", label: "Low" },
          ]}
        />
        <CustomSelect
          ariaLabel="Filter alert status"
          value={statusFilter}
          onChange={setStatusFilter}
          className="min-w-[155px]"
          triggerClassName="bg-[var(--surface-card)]"
          options={[
            { value: "", label: "All Statuses" },
            ...STATUS_OPTIONS.map((s) => ({ value: s, label: s })),
          ]}
        />
      </div>

      <div className="space-y-4">
        {(data?.alerts ?? []).length === 0 ? (
          <div className="glass-panel rounded-3xl p-8 text-center text-xs text-[var(--text-secondary)]">
            No alerts match this filter. Click <strong>Check for New Alerts</strong> to scan recent
            orders.
          </div>
        ) : (
          (data?.alerts ?? []).map((a) => (
            <article key={a.id} className="glass-panel space-y-3 rounded-3xl p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={severityVariant(a.severity)} className="uppercase">
                      {a.severity}
                    </Badge>
                    <span className="text-[11px] font-medium capitalize text-[var(--text-secondary)]">
                      {a.segment_type.replaceAll("_", " ")} · Team: {a.assigned_team}
                    </span>
                  </div>
                  <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                    {a.segment_value}: returns jumped from {a.baseline_value}% to {a.current_value}%
                  </h2>
                </div>

                <CustomSelect
                  ariaLabel={`Status for ${a.segment_value}`}
                  value={a.status}
                  onChange={(val) => void handleStatusChange(a.id, val as SmartAlertItem["status"])}
                  className="min-w-[150px]"
                  triggerClassName="py-1.5 capitalize"
                  options={STATUS_OPTIONS.map((s) => ({ value: s, label: s }))}
                />
              </div>

              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                <strong className="text-semantic-emerald">What to do next:</strong>{" "}
                {a.recommended_action}
              </p>

              <p
                className="text-[11px] text-[var(--text-secondary)]"
                title={`z-score: ${a.z_score ?? "—"}`}
              >
                Based on{" "}
                <strong className="font-mono">{a.sample_size.toLocaleString("en-IN")}</strong>{" "}
                orders
              </p>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
