"use client";

import { ArrowRight, CheckCircle2, Database, Download, UploadCloud } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState, type ChangeEvent } from "react";

import { Badge } from "@/components/ui/badge";
import { getApiBaseUrl } from "@/lib/api";

interface ImportSummary {
  orders_by_source: Record<string, number>;
  total_brands: number;
  brands: { name: string; data_source: string }[];
}

interface UploadReport {
  rows_processed: number;
  orders_created: number;
  items_created: number;
  returns_created: number;
  reviews_created: number;
  duplicates_skipped: number;
  new_brands_added: string[];
  error_count: number;
  errors: { row: number; order_number?: string; error: string }[];
}

export function DataImportClient() {
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [report, setReport] = useState<UploadReport | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadSummary = useCallback(async () => {
    const res = await fetch(`${getApiBaseUrl()}/import/summary`, { cache: "no-store" });
    if (res.ok) setSummary((await res.json()) as ImportSummary);
  }, []);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const handleFile = async (file: File | null) => {
    if (!file) return;
    setUploading(true);
    setError(null);
    setReport(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`${getApiBaseUrl()}/import/orders-csv`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.detail ?? "CSV upload failed.");
        return;
      }
      setReport(data as UploadReport);
      await loadSummary();
    } catch {
      setError("Could not reach backend upload endpoint.");
    } finally {
      setUploading(false);
    }
  };

  const onInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    void handleFile(e.target.files?.[0] ?? null);
    e.target.value = "";
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap gap-2">
            <Badge variant="sunset">
              <UploadCloud className="h-3.5 w-3.5" />
              Bring Your Own Retailer Data
            </Badge>
            <Badge variant="emerald">Tagged as user_upload</Badge>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Custom Brand &amp; <span className="text-sunset-gradient">CSV Importer</span>
          </h1>
          <p className="max-w-2xl text-xs text-[var(--text-secondary)]">
            Upload your own orders, returns, and reviews CSV to analyze any real fashion brand
            inside FitGuard AI—strictly separated from the synthetic demo dataset via{" "}
            <span className="font-mono">data_source</span>.
          </p>
        </div>

        <a
          href={`${getApiBaseUrl()}/import/template`}
          download="fitguard_orders_template.csv"
          className="glass-pill inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
        >
          <Download className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
          Download Sample CSV
        </a>
      </div>

      {/* Provenance summary */}
      {summary && (
        <section className="grid gap-4 sm:grid-cols-3">
          <div className="glass-panel rounded-2xl p-4">
            <p className="text-[11px] text-[var(--text-secondary)]">Synthetic Demo Orders</p>
            <p className="mt-1 font-mono text-2xl font-bold text-[var(--text-primary)]">
              {(summary.orders_by_source.synthetic ?? 0).toLocaleString("en-IN")}
            </p>
          </div>
          <div className="glass-panel rounded-2xl p-4">
            <p className="text-[11px] text-[var(--text-secondary)]">Your Uploaded Orders</p>
            <p className="mt-1 font-mono text-2xl font-bold text-semantic-emerald">
              {(summary.orders_by_source.user_upload ?? 0).toLocaleString("en-IN")}
            </p>
          </div>
          <div className="glass-panel rounded-2xl p-4">
            <p className="text-[11px] text-[var(--text-secondary)]">Total Brands Active</p>
            <p className="text-sunset-gradient mt-1 font-mono text-2xl font-bold">
              {summary.total_brands}
            </p>
          </div>
        </section>
      )}

      {/* Upload Dropzone */}
      <label className="glass-panel flex cursor-pointer flex-col items-center justify-center gap-3 rounded-3xl border-dashed border-[var(--accent-primary)]/45 p-10 text-center transition hover:border-[var(--accent-primary)]">
        <UploadCloud className="h-10 w-10 text-[var(--accent-primary)]" />
        <p className="font-display text-base font-semibold text-[var(--text-primary)]">
          {uploading ? "Validating & ingesting CSV…" : "Click to choose a .csv file (max 5 MB)"}
        </p>
        <p className="max-w-xl font-mono text-[11px] text-[var(--text-secondary)]">
          Required columns: order_number, order_date, brand_name, category_name, product_name, sku,
          size, unit_price, payment_method
        </p>
        <input
          type="file"
          accept=".csv,text/csv"
          onChange={onInputChange}
          disabled={uploading}
          className="hidden"
        />
      </label>

      {error && (
        <div className="rounded-2xl border border-semantic-rose/35 bg-semantic-rose/10 p-4 text-xs text-semantic-rose">
          {error}
        </div>
      )}

      {report && (
        <section className="glass-panel space-y-4 rounded-3xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-semantic-emerald">
              <CheckCircle2 className="h-5 w-5" />
              <h2 className="font-display text-base font-semibold">Import Complete</h2>
            </div>
            <Link
              href="/app"
              className="sunset-beam-cta inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold"
            >
              View in Dashboard
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {[
              ["Rows Read", report.rows_processed],
              ["Orders Added", report.orders_created],
              ["Returns Added", report.returns_created],
              ["Reviews Added", report.reviews_created],
              ["Duplicates Skipped", report.duplicates_skipped],
            ].map(([label, val]) => (
              <div
                key={String(label)}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/70 p-3 text-center"
              >
                <p className="font-mono text-xl font-bold text-[var(--text-primary)]">{val}</p>
                <p className="text-[10px] text-[var(--text-secondary)]">{label}</p>
              </div>
            ))}
          </div>

          {report.new_brands_added.length > 0 && (
            <p className="text-xs text-[var(--text-secondary)]">
              New brand(s) created:{" "}
              <strong className="text-[var(--accent-primary)]">
                {report.new_brands_added.join(", ")}
              </strong>
            </p>
          )}

          {report.error_count > 0 && (
            <div className="space-y-1 rounded-2xl border border-semantic-amber/35 bg-semantic-amber/10 p-4 text-xs">
              <p className="font-semibold text-semantic-amber">
                {report.error_count} row(s) skipped due to validation errors:
              </p>
              <ul className="list-disc pl-4 font-mono text-[11px] text-[var(--text-secondary)]">
                {report.errors.map((e, i) => (
                  <li key={i}>
                    Row {e.row}: {e.error}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* Brand Provenance List */}
      {summary && (
        <section className="glass-panel space-y-3 rounded-3xl p-6">
          <h2 className="flex items-center gap-2 font-display text-base font-semibold text-[var(--text-primary)]">
            <Database className="h-4 w-4 text-[var(--accent-primary)]" />
            Active Brands in Database
          </h2>
          <div className="flex flex-wrap gap-2">
            {summary.brands.map((b) => (
              <Badge
                key={`${b.name}-${b.data_source}`}
                variant={b.data_source === "user_upload" ? "emerald" : "neutral"}
                className="px-3 py-1 text-xs"
              >
                {b.name} · {b.data_source}
              </Badge>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
