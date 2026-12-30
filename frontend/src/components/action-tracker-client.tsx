"use client";

import { ClipboardCheck, Plus, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { CustomSelect } from "@/components/ui/custom-select";
import { getApiBaseUrl, getAuthHeaders } from "@/lib/api";

interface ActionItem {
  id: number;
  issue_code: string;
  title: string;
  problem_summary: string;
  priority: "low" | "medium" | "high" | "critical";
  suspected_root_cause: string;
  recommended_action: string;
  assigned_team: string;
  status:
    "open" | "under_investigation" | "action_assigned" | "in_progress" | "resolved" | "monitoring";
  target_date: string | null;
  baseline_return_rate: number | null;
  post_return_rate: number | null;
  delta_pp: number | null;
  notes: string | null;
}

const STATUSES: ActionItem["status"][] = [
  "open",
  "under_investigation",
  "action_assigned",
  "in_progress",
  "resolved",
  "monitoring",
];

function priorityVariant(p: ActionItem["priority"]) {
  if (p === "critical" || p === "high") return "rose";
  if (p === "medium") return "amber";
  return "neutral";
}

export function ActionTrackerClient() {
  const [items, setItems] = useState<ActionItem[]>([]);
  const [avgDelta, setAvgDelta] = useState<number | null>(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [rootCause, setRootCause] = useState("");
  const [actionText, setActionText] = useState("");
  const [team, setTeam] = useState("Product & Sizing");
  const [baseline, setBaseline] = useState("42");
  const [authError, setAuthError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const qs = statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : "";
    const res = await fetch(`${getApiBaseUrl()}/actions${qs}`, { cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    setItems(data.items ?? []);
    setAvgDelta(data.avg_post_vs_baseline_pp ?? null);
  }, [statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleStatusChange = async (id: number, status: ActionItem["status"]) => {
    setAuthError(null);
    const res = await fetch(`${getApiBaseUrl()}/actions/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...getAuthHeaders() },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) {
      setAuthError(
        res.status === 401
          ? "Sign in required — Demo Mode is read-only."
          : res.status === 403
            ? "Your role cannot modify action items."
            : "Could not update action status."
      );
      return;
    }
    await load();
  };

  const handleCreate = async () => {
    if (title.trim().length < 4 || summary.trim().length < 5) return;
    setAuthError(null);
    const res = await fetch(`${getApiBaseUrl()}/actions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...getAuthHeaders() },
      body: JSON.stringify({
        title,
        problem_summary: summary,
        priority: "high",
        suspected_root_cause: rootCause || "Under RCA review",
        recommended_action: actionText || "Assign team investigation",
        assigned_team: team,
        baseline_return_rate: baseline ? Number(baseline) : null,
      }),
    });
    if (!res.ok) {
      setAuthError(
        res.status === 401
          ? "Sign in required — Demo Mode is read-only."
          : res.status === 403
            ? "Your role cannot create action items."
            : "Could not create action item."
      );
      return;
    }
    setShowCreate(false);
    setTitle("");
    setSummary("");
    setRootCause("");
    setActionText("");
    await load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap gap-2">
            <Badge variant="sunset">
              <ClipboardCheck className="h-3.5 w-3.5" />
              Phase 11 · Closed-Loop Ownership
            </Badge>
            {avgDelta !== null && (
              <Badge variant={avgDelta <= 0 ? "emerald" : "rose"}>
                Avg Post vs Baseline: {avgDelta > 0 ? "+" : ""}
                {avgDelta} pp
              </Badge>
            )}
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Business <span className="text-sunset-gradient">Action Tracker</span>
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Track detected issues from investigation through resolution and monitor pre- vs.
            post-intervention return rates.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreate((prev) => !prev)}
          className="sunset-beam-cta inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold"
        >
          {showCreate ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          {showCreate ? "Close" : "New Action Item"}
        </button>
      </div>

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

      {showCreate && (
        <section className="glass-panel grid gap-3 rounded-3xl p-6 sm:grid-cols-2">
          <input
            placeholder="Action title (e.g., Audit Kurtas batch size chart)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
          />
          <input
            placeholder="Assigned team"
            value={team}
            onChange={(e) => setTeam(e.target.value)}
            className="rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
          />
          <input
            placeholder="Problem summary"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            className="rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3 py-2 text-xs text-[var(--text-primary)] sm:col-span-2"
          />
          <input
            placeholder="Suspected root cause"
            value={rootCause}
            onChange={(e) => setRootCause(e.target.value)}
            className="rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
          />
          <input
            type="number"
            placeholder="Baseline return rate (%)"
            value={baseline}
            onChange={(e) => setBaseline(e.target.value)}
            className="rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
          />
          <input
            placeholder="Recommended action"
            value={actionText}
            onChange={(e) => setActionText(e.target.value)}
            className="rounded-xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-3 py-2 text-xs text-[var(--text-primary)] sm:col-span-2"
          />
          <div className="sm:col-span-2">
            <button
              type="button"
              onClick={() => void handleCreate()}
              className="sunset-beam-cta rounded-full px-5 py-2 text-xs font-semibold"
            >
              Create Action
            </button>
          </div>
        </section>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setStatusFilter("")}
          className={`rounded-full px-3 py-1.5 text-xs ${
            !statusFilter
              ? "sunset-beam-cta font-semibold"
              : "glass-pill text-[var(--text-secondary)]"
          }`}
        >
          All
        </button>
        {STATUSES.map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`rounded-full px-3 py-1.5 font-mono text-[11px] capitalize ${
              statusFilter === st
                ? "sunset-beam-cta font-semibold"
                : "glass-pill text-[var(--text-secondary)]"
            }`}
          >
            {st.replace("_", " ")}
          </button>
        ))}
      </div>

      <div className="space-y-4">
        {items.map((a) => (
          <article key={a.id} className="glass-panel space-y-3 rounded-3xl p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={priorityVariant(a.priority)} className="uppercase">
                    {a.priority}
                  </Badge>
                  <span className="font-mono text-[11px] text-[var(--accent-primary)]">
                    {a.issue_code}
                  </span>
                  <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                    Team: {a.assigned_team}
                    {a.target_date ? ` · Due ${a.target_date}` : ""}
                  </span>
                </div>
                <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                  {a.title}
                </h2>
              </div>

              <CustomSelect
                ariaLabel={`Status for ${a.issue_code}`}
                value={a.status}
                onChange={(val) => void handleStatusChange(a.id, val as ActionItem["status"])}
                className="min-w-[165px]"
                triggerClassName="py-1.5 font-mono"
                options={STATUSES.map((s) => ({ value: s, label: s.replace("_", " ") }))}
              />
            </div>

            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              {a.problem_summary}
            </p>
            <p className="text-xs text-[var(--text-primary)]/90">
              <strong className="text-semantic-emerald">Action:</strong> {a.recommended_action}
            </p>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-3 font-mono text-[11px]">
              <span className="text-[var(--text-secondary)]">
                Baseline: {a.baseline_return_rate ?? "—"}% · Post: {a.post_return_rate ?? "—"}%
              </span>
              {a.delta_pp !== null && (
                <Badge variant={a.delta_pp <= 0 ? "emerald" : "rose"}>
                  Δ {a.delta_pp > 0 ? "+" : ""}
                  {a.delta_pp} pp
                </Badge>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
