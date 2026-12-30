"use client";

import { Bell, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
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

  const load = useCallback(async () => {
    const res = await fetchAlerts(severity, statusFilter);
    setData(res);
  }, [severity, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleScan = async () => {
    setScanning(true);
    try {
      await runAlertScan();
      await load();
    } finally {
      setScanning(false);
    }
  };

  const handleStatusChange = async (id: number, next: SmartAlertItem["status"]) => {
    await updateAlertStatus(id, next);
    await load();
  };

  const bench = data?.daily_detector_benchmark;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <Badge variant="sunset">
            <Bell className="h-3.5 w-3.5" />
            Phase 8 · Automated Anomaly Monitoring
          </Badge>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Smart <span className="text-sunset-gradient">Alert Centre</span>
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Persisted statistically verified alerts comparing Rolling Z-Score, IQR, and Isolation
            Forest with minimum volume guardrails (n ≥ 30).
          </p>
        </div>

        <button
          type="button"
          disabled={scanning}
          onClick={() => void handleScan()}
          className="sunset-beam-cta inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold hover:brightness-110 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${scanning ? "animate-spin" : ""}`} />
          {scanning ? "Scanning…" : "Run Fresh Scan"}
        </button>
      </div>

      {bench && (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="glass-panel rounded-2xl p-4">
            <p className="text-[11px] text-[var(--text-secondary)]">Days Evaluated</p>
            <p className="mt-1 font-mono text-2xl font-bold text-[var(--text-primary)]">
              {bench.days_evaluated}
            </p>
          </div>
          <div className="glass-panel rounded-2xl p-4">
            <p className="text-[11px] text-[var(--text-secondary)]">Rolling Z-Score Flags</p>
            <p className="mt-1 font-mono text-2xl font-bold text-[var(--accent-primary)]">
              {bench.z_score_flags}
            </p>
            <p className="text-[10px] text-[var(--text-secondary)]">28-day window, z ≥ 2.5</p>
          </div>
          <div className="glass-panel rounded-2xl p-4">
            <p className="text-[11px] text-[var(--text-secondary)]">IQR Fence Flags</p>
            <p className="mt-1 font-mono text-2xl font-bold text-semantic-amber">
              {bench.iqr_flags}
            </p>
            <p className="text-[10px] text-[var(--text-secondary)]">
              Upper fence: {bench.iqr_upper_fence_pct ?? "—"}%
            </p>
          </div>
          <div className="glass-panel rounded-2xl p-4">
            <p className="text-[11px] text-[var(--text-secondary)]">Isolation Forest Flags</p>
            <p className="mt-1 font-mono text-2xl font-bold text-semantic-rose">
              {bench.iforest_flags}
            </p>
            <p className="text-[10px] text-[var(--text-secondary)]">Multivariate (5% contam.)</p>
          </div>
        </section>
      )}

      <div className="flex flex-wrap gap-3">
        <select
          aria-label="Filter alert severity"
          value={severity}
          onChange={(e) => setSeverity(e.target.value)}
          className="rounded-xl border border-[var(--border-glass)] bg-[var(--surface-card)] px-3 py-2 text-xs text-[var(--text-primary)]"
        >
          <option value="">All Severities</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <select
          aria-label="Filter alert status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-[var(--border-glass)] bg-[var(--surface-card)] px-3 py-2 text-xs text-[var(--text-primary)]"
        >
          <option value="">All Statuses</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-4">
        {(data?.alerts ?? []).length === 0 ? (
          <div className="glass-panel rounded-3xl p-8 text-center text-xs text-[var(--text-secondary)]">
            No alerts match this filter. Click <strong>Run Fresh Scan</strong> to populate
            statistically verified anomalies.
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
                    <span className="font-mono text-[11px] text-[var(--accent-primary)]">
                      {a.alert_code}
                    </span>
                    <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                      {a.segment_type} · Owner: {a.assigned_team}
                    </span>
                  </div>
                  <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                    {a.segment_value}: {a.baseline_value}% → {a.current_value}% return rate
                  </h2>
                </div>

                <select
                  aria-label={`Status for ${a.alert_code}`}
                  value={a.status}
                  onChange={(e) =>
                    void handleStatusChange(a.id, e.target.value as SmartAlertItem["status"])
                  }
                  className="rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3 py-1.5 font-mono text-xs text-[var(--text-primary)]"
                >
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <p className="text-xs text-[var(--text-secondary)]">
                <strong className="text-semantic-emerald">Recommended action:</strong>{" "}
                {a.recommended_action}
              </p>

              <p className="font-mono text-[11px] text-[var(--text-secondary)]">
                Sample n={a.sample_size} · z-score={a.z_score ?? "—"}
              </p>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
