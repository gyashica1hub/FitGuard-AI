"use client";

import { AlertTriangle, CheckCircle2, Database, RefreshCw, Server, XCircle } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { fetchAppMeta, fetchHealth, type AppMetaResponse, type HealthResponse } from "@/lib/api";

type ProbeState =
  | { status: "loading" }
  | { status: "reachable"; health: HealthResponse; meta: AppMetaResponse }
  | { status: "unreachable" };

export function SystemStatusCard() {
  const [state, setState] = useState<ProbeState>({ status: "loading" });

  const runProbe = useCallback(async () => {
    setState({ status: "loading" });
    try {
      const [health, meta] = await Promise.all([fetchHealth(), fetchAppMeta()]);
      setState({ status: "reachable", health, meta });
    } catch {
      setState({ status: "unreachable" });
    }
  }, []);

  useEffect(() => {
    void runProbe();
  }, [runProbe]);

  return (
    <div className="space-y-6">
      <section className="glass-panel rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
              Service Status
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Live availability check for the analytics service and database.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void runProbe()}
            disabled={state.status === "loading"}
            className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] transition hover:border-[var(--accent-primary)] disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${state.status === "loading" ? "animate-spin" : ""}`}
            />
            Re-check
          </button>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-4">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-[var(--text-secondary)]">
              <Server className="h-4 w-4" />
              Analytics Service
            </div>
            {state.status === "loading" && (
              <p className="mt-2 text-sm text-[var(--text-secondary)]">Checking availability…</p>
            )}
            {state.status === "reachable" && (
              <div className="mt-2 flex items-center gap-2 text-sm font-medium text-semantic-emerald">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Operational</span>
              </div>
            )}
            {state.status === "unreachable" && (
              <div className="mt-2 flex items-center gap-2 text-sm font-medium text-semantic-rose">
                <XCircle className="h-4 w-4 shrink-0" />
                <span>Temporarily unavailable</span>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-4">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-[var(--text-secondary)]">
              <Database className="h-4 w-4" />
              Database
            </div>
            {state.status === "loading" && (
              <p className="mt-2 text-sm text-[var(--text-secondary)]">Checking connection…</p>
            )}
            {state.status === "reachable" && state.health.database.status === "connected" && (
              <div className="mt-2 flex items-center gap-2 text-sm font-medium text-semantic-emerald">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Connected</span>
              </div>
            )}
            {state.status === "reachable" && state.health.database.status === "unavailable" && (
              <div className="mt-2 flex items-center gap-2 text-sm font-medium text-semantic-amber">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>Unavailable</span>
              </div>
            )}
            {state.status === "unreachable" && (
              <p className="mt-2 text-sm text-[var(--text-secondary)]">
                Waiting for service connection.
              </p>
            )}
          </div>
        </div>
      </section>

      {state.status === "reachable" && (
        <section className="glass-panel rounded-2xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
            <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
              Platform Modules
            </h2>
            <span className="rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-medium text-[var(--accent-primary)]">
              All Systems Ready
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {state.meta.modules.map((mod) => (
              <div
                key={mod.id}
                className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] px-4 py-3"
              >
                <div>
                  <p className="text-sm font-medium text-[var(--text-primary)]">{mod.name}</p>
                  <p className="text-xs text-[var(--text-secondary)]">Core Module</p>
                </div>
                <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-2.5 py-0.5 text-[11px] font-medium capitalize text-semantic-emerald">
                  {mod.status.replace("_", " ")}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
