"use client";

import { AlertTriangle, CheckCircle2, Database, RefreshCw, Server, XCircle } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import {
  fetchAppMeta,
  fetchHealth,
  getApiBaseUrl,
  type AppMetaResponse,
  type HealthResponse,
} from "@/lib/api";

type ProbeState =
  | { status: "loading" }
  | { status: "reachable"; health: HealthResponse; meta: AppMetaResponse }
  | { status: "unreachable"; message: string };

export function SystemStatusCard() {
  const [state, setState] = useState<ProbeState>({ status: "loading" });

  const runProbe = useCallback(async () => {
    setState({ status: "loading" });
    try {
      const [health, meta] = await Promise.all([fetchHealth(), fetchAppMeta()]);
      setState({ status: "reachable", health, meta });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not reach backend API server.";
      setState({ status: "unreachable", message });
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
              Live Backend Connectivity Check
            </h2>
            <p className="font-mono text-xs text-[var(--text-secondary)]">
              Target: {getApiBaseUrl()}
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
              FastAPI Service
            </div>
            {state.status === "loading" && (
              <p className="mt-2 text-sm text-[var(--text-secondary)]">Checking `/health`…</p>
            )}
            {state.status === "reachable" && (
              <div className="mt-2 flex items-center gap-2 text-sm font-medium text-semantic-emerald">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  Online — v{state.health.version} ({state.health.environment})
                </span>
              </div>
            )}
            {state.status === "unreachable" && (
              <div className="mt-2 space-y-1">
                <div className="flex items-center gap-2 text-sm font-medium text-semantic-rose">
                  <XCircle className="h-4 w-4 shrink-0" />
                  <span>Offline</span>
                </div>
                <p className="font-mono text-xs text-[var(--text-secondary)]">{state.message}</p>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)] p-4">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-[var(--text-secondary)]">
              <Database className="h-4 w-4" />
              Database Engine (SQLite Dev / Postgres Prod)
            </div>
            {state.status === "loading" && (
              <p className="mt-2 text-sm text-[var(--text-secondary)]">Checking database status…</p>
            )}
            {state.status === "reachable" && state.health.database.status === "connected" && (
              <div className="mt-2 flex items-center gap-2 text-sm font-medium text-semantic-emerald">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Connected</span>
              </div>
            )}
            {state.status === "reachable" && state.health.database.status === "unavailable" && (
              <div className="mt-2 space-y-1">
                <div className="flex items-center gap-2 text-sm font-medium text-semantic-amber">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>Not connected yet (expected until Phase 3 DB setup)</span>
                </div>
                {state.health.database.detail && (
                  <p className="font-mono text-xs text-[var(--text-secondary)]">
                    {state.health.database.detail}
                  </p>
                )}
              </div>
            )}
            {state.status === "unreachable" && (
              <p className="mt-2 text-sm text-[var(--text-secondary)]">
                Start the FastAPI backend to probe database connectivity.
              </p>
            )}
          </div>
        </div>
      </section>

      {state.status === "reachable" && (
        <section className="glass-panel rounded-2xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
            <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
              Module Roadmap Status (from API `/meta`)
            </h2>
            <span className="rounded-full bg-[var(--accent-soft)] px-3 py-1 font-mono text-xs font-medium text-[var(--accent-primary)]">
              Market: {state.meta.market_currency} · Phase {state.meta.current_phase} / 16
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
                  <p className="font-mono text-xs text-[var(--text-secondary)]">
                    Target Phase {mod.phase}
                  </p>
                </div>
                <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-2.5 py-0.5 text-[11px] font-medium capitalize text-[var(--text-secondary)]">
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
