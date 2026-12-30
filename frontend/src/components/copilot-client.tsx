"use client";

import { Bot, Send, ShieldCheck, Terminal } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { getApiBaseUrl } from "@/lib/api";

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
            Phase 12 · Grounded AI Analyst Copilot
          </Badge>
          <Badge variant="emerald">
            <ShieldCheck className="h-3.5 w-3.5" />
            Read-Only View Guardrail · Zero Hallucination
          </Badge>
        </div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
          FitGuard <span className="text-sunset-gradient">AI Analyst Copilot</span>
        </h1>
        <p className="text-xs text-[var(--text-secondary)]">
          Ask natural-language analytical questions backed strictly by live SQL tools &amp; curated
          read-only views (optional Groq/Gemini polish when API keys are set).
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
            {loading ? "Analyzing…" : "Ask Copilot"}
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
                <div className="flex gap-2">
                  <Badge variant="neutral">{m.tool_used}</Badge>
                  <Badge variant="sunset">{m.mode}</Badge>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-[var(--text-primary)]">
                {m.direct_answer}
              </p>

              {cols.length > 0 && (
                <div className="overflow-x-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/70 p-3">
                  <table className="w-full text-left font-mono text-[11px]">
                    <thead className="border-b border-[var(--border-subtle)] text-[10px] uppercase text-[var(--text-secondary)]">
                      <tr>
                        {cols.map((c) => (
                          <th key={c} className="pb-2 pr-4">
                            {c}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {m.supporting_data.slice(0, 6).map((row, ri) => (
                        <tr key={ri}>
                          {cols.map((c) => (
                            <td key={c} className="py-1.5 pr-4 text-[var(--text-primary)]">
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
                  <strong className="text-[var(--text-primary)]">Period:</strong> {m.period}
                </p>
                <p className="text-[var(--text-secondary)]">
                  <strong className="text-[var(--text-primary)]">Source:</strong>{" "}
                  {m.evidence_source}
                </p>
              </div>
              <p className="text-xs text-semantic-emerald">
                <strong>Recommended action:</strong> {m.recommended_action}
              </p>
              <p className="font-mono text-[10px] text-[var(--text-secondary)]">
                Limitations: {m.limitations.join(" · ")}
              </p>
            </article>
          );
        })}
      </div>

      {/* Interactive SQL Guard Sandbox */}
      <section className="glass-panel space-y-3 rounded-3xl p-6">
        <h2 className="flex items-center gap-2 font-display text-base font-semibold text-[var(--text-primary)]">
          <Terminal className="h-4 w-4 text-[var(--accent-primary)]" />
          Read-Only SQL Safety Sandbox
        </h2>
        <p className="text-xs text-[var(--text-secondary)]">
          Allowed views: <span className="font-mono">vw_copilot_orders</span>,{" "}
          <span className="font-mono">vw_kpi_daily</span>,{" "}
          <span className="font-mono">vw_sku_return_summary</span>. Try{" "}
          <span className="font-mono">SELECT * FROM users</span> or{" "}
          <span className="font-mono">DROP TABLE orders</span> to verify the blocker.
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
          Validate &amp; Run SQL
        </button>

        {sqlResult?.error && (
          <p className="rounded-xl border border-semantic-rose/35 bg-semantic-rose/10 p-3 font-mono text-xs text-semantic-rose">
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
                      {c}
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
      </section>
    </div>
  );
}
