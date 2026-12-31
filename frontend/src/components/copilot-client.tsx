"use client";

import { Bot, ChevronDown, Send, ShieldCheck, Terminal } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { getApiBaseUrl } from "@/lib/api";

const FRIENDLY_COL_NAMES: Record<string, string> = {
  style: "Style",
  style_code: "Style",
  brand_name: "Brand",
  brand: "Brand",
  baseline_pct: "Before (%)",
  current_pct: "Now (%)",
  excess_returns: "Extra Returns",
  z_score: "Spike Score",
  delivered_items: "Orders",
  return_rate_pct: "Return Rate (%)",
};

function formatColHeader(col: string): string {
  return (
    FRIENDLY_COL_NAMES[col.toLowerCase()] ??
    col.replaceAll("_", " ").replace(/\b\w/g, (ch) => ch.toUpperCase())
  );
}

function cleanUserText(text: string): string {
  return text
    .replace(/\s*\(SC-\d+\)/g, "")
    .replace(/\s*\(seed\s*=\s*\d+\)/gi, "")
    .replace(/\bvw_order_unit_economics\b/g, "Order & Return Records")
    .replace(/\bvw_copilot_orders\b/g, "Order Records")
    .replace(/\bvw_kpi_daily\b/g, "Daily Summary")
    .replace(/\bvw_sku_return_summary\b/g, "Product Return Summary")
    .replace(/\s*·\s*Synthetic demonstration dataset\.?/gi, "")
    .trim();
}

interface CopilotResponse {
  question: string;
  mode: string;
  direct_answer: string;
  tool_used: string;
  supporting_data: Record<string, unknown>[];
  period: string;
  evidence_source: string;
  recommended_action: string;
  limitations: string[];
}

const SUGGESTED = [
  "Why did the return rate increase recently?",
  "Which brands have the highest return rates?",
  "Which warehouse should we investigate first?",
  "Which product sizes are causing the most complaints?",
  "What are the top avoidable return drivers?",
  "Which intervention has the best estimated ROI?",
];

export function CopilotClient() {
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<CopilotResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [showSandbox, setShowSandbox] = useState(false);

  const [sqlText, setSqlText] = useState(
    "SELECT brand_name, COUNT(*) AS delivered_items, ROUND(100.0 * SUM(is_returned) / COUNT(*), 2) AS return_rate_pct FROM vw_copilot_orders WHERE order_status = 'delivered' GROUP BY brand_name ORDER BY return_rate_pct DESC"
  );
  const [sqlResult, setSqlResult] = useState<{
    rows?: Record<string, unknown>[];
    columns?: string[];
    error?: string;
    validated_sql?: string;
  } | null>(null);

  const ask = async (q: string) => {
    const trimmed = q.trim();
    if (trimmed.length < 3) return;
    setLoading(true);
    try {
      const res = await fetch(`${getApiBaseUrl()}/copilot/ask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: trimmed }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as CopilotResponse;
      setMessages((prev) => [data, ...prev]);
      setQuestion("");
    } finally {
      setLoading(false);
    }
  };

  const runSql = async () => {
    const res = await fetch(`${getApiBaseUrl()}/copilot/sql-preview`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sql: sqlText }),
    });
    const body = await res.json();
    if (!res.ok) {
      setSqlResult({ error: body.detail ?? "SQL rejected by safety validator." });
    } else {
      setSqlResult({
        columns: body.columns,
        rows: body.rows,
        validated_sql: body.validated_sql,
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <div className="flex flex-wrap gap-2">
          <Badge variant="sunset">
            <Bot className="h-3.5 w-3.5" />
            Ask Your Data
          </Badge>
          <Badge variant="emerald">
            <ShieldCheck className="h-3.5 w-3.5" />
            Read-Only · No Made-Up Numbers
          </Badge>
        </div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
          FitGuard <span className="text-sunset-gradient">AI Assistant</span>
        </h1>
        <p className="max-w-2xl text-xs text-[var(--text-secondary)]">
          Ask any business question in plain English and get a clear answer checked directly against
          your store&apos;s real order and return records.
        </p>
      </div>

      {/* Prompt Bar + Suggestions */}
      <section className="glass-panel space-y-4 rounded-3xl p-6">
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void ask(question);
            }}
            placeholder="Ask e.g. Why did the return rate increase recently?"
            className="flex-1 rounded-full border border-[var(--border-glass)] bg-[var(--surface-canvas)] px-5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
          <button
            type="button"
            disabled={loading}
            onClick={() => void ask(question)}
            className="sunset-beam-cta inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold disabled:opacity-60"
          >
            <Send className="h-3.5 w-3.5" />
            {loading ? "Checking data…" : "Ask Assistant"}
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {SUGGESTED.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => void ask(s)}
              className="glass-pill rounded-full px-3 py-1.5 text-[11px] text-[var(--text-secondary)] transition hover:border-[var(--accent-primary)] hover:text-[var(--text-primary)]"
            >
              {s}
            </button>
          ))}
        </div>
      </section>

      {/* Structured Answers */}
      <div className="space-y-4">
        {messages.map((m, idx) => {
          const cols = m.supporting_data[0] ? Object.keys(m.supporting_data[0]) : [];
          return (
            <article key={idx} className="glass-panel space-y-4 rounded-3xl p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                <p className="font-display text-sm font-semibold text-[var(--text-primary)]">
                  &ldquo;{m.question}&rdquo;
                </p>
                <Badge variant="emerald">
                  <ShieldCheck className="h-3 w-3" />
                  Verified from Store Records
                </Badge>
              </div>

              <p className="text-sm leading-relaxed text-[var(--text-primary)]">
                {cleanUserText(m.direct_answer)}
              </p>

              {cols.length > 0 && (
                <div className="overflow-x-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/70 p-3">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--border-subtle)] text-[10px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                      <tr>
                        {cols.map((c) => (
                          <th key={c} className="pb-2 pr-4">
                            {formatColHeader(c)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {m.supporting_data.slice(0, 6).map((row, ri) => (
                        <tr key={ri}>
                          {cols.map((c) => (
                            <td
                              key={c}
                              className="py-1.5 pr-4 font-mono text-[var(--text-primary)]"
                            >
                              {String(row[c] ?? "—")}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="grid gap-3 text-xs sm:grid-cols-2">
                <p className="text-[var(--text-secondary)]">
                  <strong className="text-[var(--text-primary)]">Time Period:</strong> {m.period}
                </p>
                <p className="text-[var(--text-secondary)]">
                  <strong className="text-[var(--text-primary)]">Checked Against:</strong>{" "}
                  {cleanUserText(m.evidence_source)}
                </p>
              </div>
              <p className="text-xs text-semantic-emerald">
                <strong>What to do next:</strong> {cleanUserText(m.recommended_action)}
              </p>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Note: Observed trends show where to look first — confirm causes with a quick team
                check. Sample demo dataset.
              </p>
            </article>
          );
        })}
      </div>

      {/* Collapsible Advanced Safety Sandbox (hidden by default so UI stays simple) */}
      <section className="glass-panel rounded-3xl p-5">
        <button
          type="button"
          onClick={() => setShowSandbox((prev) => !prev)}
          className="flex w-full items-center justify-between gap-3 text-left"
        >
          <span className="flex items-center gap-2 font-display text-sm font-semibold text-[var(--text-primary)]">
            <Terminal className="h-4 w-4 text-[var(--accent-primary)]" />
            Advanced: Test Data Safety Lock (For Analysts)
          </span>
          <ChevronDown
            className={`h-4 w-4 text-[var(--text-secondary)] transition-transform ${
              showSandbox ? "rotate-180" : ""
            }`}
          />
        </button>

        {showSandbox && (
          <div className="mt-4 space-y-3 border-t border-[var(--border-subtle)] pt-4">
            <p className="text-xs text-[var(--text-secondary)]">
              The assistant can only <strong>read</strong> safe summary data — destructive or
              private queries are blocked automatically. Try running a query below to test it.
            </p>
            <textarea
              rows={3}
              value={sqlText}
              onChange={(e) => setSqlText(e.target.value)}
              className="w-full rounded-2xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] p-3 font-mono text-xs text-[var(--text-primary)]"
            />
            <button
              type="button"
              onClick={() => void runSql()}
              className="glass-pill rounded-full px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
            >
              Test Query Safety
            </button>

            {sqlResult?.error && (
              <p className="rounded-xl border border-semantic-rose/35 bg-semantic-rose/10 p-3 text-xs text-semantic-rose">
                Blocked: {sqlResult.error}
              </p>
            )}

            {sqlResult?.rows && sqlResult.columns && (
              <div className="overflow-x-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/70 p-3">
                <table className="w-full text-left font-mono text-[11px]">
                  <thead className="border-b border-[var(--border-subtle)] text-[10px] uppercase text-[var(--text-secondary)]">
                    <tr>
                      {sqlResult.columns.map((c) => (
                        <th key={c} className="pb-2 pr-4">
                          {formatColHeader(c)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {sqlResult.rows.slice(0, 10).map((row, ri) => (
                      <tr key={ri}>
                        {sqlResult.columns?.map((c) => (
                          <td key={c} className="py-1.5 pr-4">
                            {String(row[c] ?? "—")}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
