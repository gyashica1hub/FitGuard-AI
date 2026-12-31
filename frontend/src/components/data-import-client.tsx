"use client";

import {
  ArrowRight,
  CheckCircle2,
  Database,
  Download,
  Sparkles,
  UploadCloud,
  Wand2,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState, type ChangeEvent } from "react";

import { Badge } from "@/components/ui/badge";
import { CustomSelect } from "@/components/ui/custom-select";
import { getApiBaseUrl, getAuthHeaders } from "@/lib/api";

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

const REQUIRED_FIELDS: { key: string; label: string; aliases: string[] }[] = [
  { key: "order_number", label: "Order Number", aliases: ["order_id", "order", "name", "id"] },
  {
    key: "order_date",
    label: "Order Date",
    aliases: ["date", "created_at", "order_created", "created"],
  },
  { key: "brand_name", label: "Brand Name", aliases: ["brand", "vendor", "label", "maker"] },
  {
    key: "category_name",
    label: "Category",
    aliases: ["category", "product_type", "type", "dept"],
  },
  {
    key: "product_name",
    label: "Product Name",
    aliases: ["product", "title", "lineitem_name", "item_name", "item"],
  },
  { key: "sku", label: "SKU", aliases: ["lineitem_sku", "variant_sku", "code", "style_code"] },
  { key: "size", label: "Size", aliases: ["variant_size", "selected_size", "apparel_size"] },
  {
    key: "unit_price",
    label: "Unit Price",
    aliases: ["price", "lineitem_price", "amount", "selling_price", "total"],
  },
  {
    key: "payment_method",
    label: "Payment Method",
    aliases: ["payment", "payment_type", "mode", "gateway"],
  },
];

function parseCsvHeader(text: string): string[] {
  const firstLine = text.replace(/^\uFEFF/, "").split(/\r?\n/, 1)[0] ?? "";
  const headers: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < firstLine.length; i++) {
    const ch = firstLine[i];
    if (ch === '"') {
      if (inQuotes && firstLine[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      headers.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) headers.push(cur.trim());
  return headers.filter(Boolean);
}

function autoMatchHeaders(headers: string[]): Record<string, string> {
  const normalized = headers.map((h) => ({ raw: h, key: h.toLowerCase().replace(/[\s-]+/g, "_") }));
  const matched: Record<string, string> = {};
  for (const field of REQUIRED_FIELDS) {
    const exact = normalized.find((h) => h.key === field.key);
    if (exact) {
      matched[field.key] = exact.raw;
      continue;
    }
    const alias = normalized.find((h) =>
      field.aliases.some((a) => h.key === a || h.key.includes(a))
    );
    if (alias) matched[field.key] = alias.raw;
  }
  return matched;
}

const SOURCE_CHANNEL_OPTIONS = [
  { value: "upload", label: "General CSV Upload" },
  { value: "shopify", label: "Shopify Store Export" },
  { value: "myntra_export", label: "Myntra Seller Export" },
  { value: "flipkart_export", label: "Flipkart Seller Hub" },
  { value: "meesho_export", label: "Meesho Supplier Panel" },
  { value: "amazon_export", label: "Amazon Fashion Export" },
  { value: "ajio_export", label: "AJIO Partner Export" },
  { value: "nykaa_export", label: "Nykaa Fashion Export" },
  { value: "d2c_web", label: "Direct D2C Website" },
  { value: "mobile_app", label: "Mobile App" },
  { value: "social_commerce", label: "Social Commerce" },
];

export function DataImportClient() {
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [report, setReport] = useState<UploadReport | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [salesChannel, setSalesChannel] = useState("shopify");

  // Smart column mapper state (activated only when uploaded CSV headers differ)
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [columnMap, setColumnMap] = useState<Record<string, string>>({});

  const loadSummary = useCallback(async () => {
    const res = await fetch(`${getApiBaseUrl()}/import/summary`, { cache: "no-store" });
    if (res.ok) setSummary((await res.json()) as ImportSummary);
  }, []);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const uploadWithMap = async (file: File, map?: Record<string, string>) => {
    setUploading(true);
    setError(null);
    setReport(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("sales_channel", salesChannel);
      if (map && Object.keys(map).length > 0) {
        formData.append("column_map", JSON.stringify(map));
      }
      const res = await fetch(`${getApiBaseUrl()}/import/orders-csv`, {
        method: "POST",
        headers: { ...getAuthHeaders() },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) {
          setError("Sign in required to import CSV data — Demo Mode is read-only.");
        } else if (res.status === 403) {
          setError("Your role does not have permission to import orders.");
        } else {
          setError(data.detail ?? "CSV upload failed.");
        }
        return;
      }
      setReport(data as UploadReport);
      setPendingFile(null);
      setCsvHeaders([]);
      setColumnMap({});
      await loadSummary();
    } catch {
      setError("Could not reach backend upload endpoint.");
    } finally {
      setUploading(false);
    }
  };

  const handleLoadSample = async () => {
    setUploading(true);
    setError(null);
    setReport(null);
    setPendingFile(null);
    try {
      const res = await fetch(`${getApiBaseUrl()}/import/load-sample`, {
        method: "POST",
        headers: { ...getAuthHeaders() },
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) {
          setError("Sign in required to load sample brands — Demo Mode is read-only.");
        } else if (res.status === 403) {
          setError("Your role does not have permission to import sample data.");
        } else {
          setError(data.detail ?? "Could not load sample brands.");
        }
        return;
      }
      setReport(data as UploadReport);
      await loadSummary();
    } catch {
      setError("Could not reach backend sample loader endpoint.");
    } finally {
      setUploading(false);
    }
  };

  const handleFile = async (file: File | null) => {
    if (!file) return;
    setError(null);
    setReport(null);
    const previewText = await file.slice(0, 8192).text();
    const headers = parseCsvHeader(previewText);
    const lowerSet = new Set(headers.map((h) => h.toLowerCase()));
    const hasAllExact = REQUIRED_FIELDS.every((f) => lowerSet.has(f.key));

    if (headers.length > 0 && !hasAllExact) {
      setPendingFile(file);
      setCsvHeaders(headers);
      setColumnMap(autoMatchHeaders(headers));
      return;
    }
    await uploadWithMap(file);
  };

  const onInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    void handleFile(e.target.files?.[0] ?? null);
    e.target.value = "";
  };

  const allMapped = REQUIRED_FIELDS.every((f) => Boolean(columnMap[f.key]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap gap-2">
            <Badge variant="sunset">
              <UploadCloud className="h-3.5 w-3.5" />
              Bring Your Own Retailer Data
            </Badge>
            <Badge variant="emerald">Kept Separate from Demo Data</Badge>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            Custom Brand &amp; <span className="text-sunset-gradient">CSV Importer</span>
          </h1>
          <p className="max-w-2xl text-xs text-[var(--text-secondary)]">
            Upload any Shopify, Flipkart, Meesho, or custom orders CSV—even with different column
            names—using the built-in smart column mapper. Your uploads stay clearly labeled and
            separate from demo data.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={uploading}
            onClick={() => void handleLoadSample()}
            className="sunset-beam-cta inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold disabled:opacity-60"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Load Sample Brands (1-Click)
          </button>
          <a
            href={`${getApiBaseUrl()}/import/template`}
            download="fitguard_orders_template.csv"
            className="glass-pill inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
          >
            <Download className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            Download Sample CSV
          </a>
        </div>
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

      {/* Source Shopping App / Channel selector */}
      <section className="glass-panel relative z-30 flex flex-wrap items-center justify-between gap-4 rounded-2xl p-4 sm:p-5">
        <div className="space-y-0.5">
          <p className="text-xs font-semibold text-[var(--text-primary)]">
            Source Shopping App / Export Channel
          </p>
          <p className="text-[11px] text-[var(--text-secondary)]">
            Tag where your real CSV came from. Marketplace labels apply strictly to your uploaded
            data—demo metrics always use fictional brands.
          </p>
        </div>
        <CustomSelect
          ariaLabel="Source shopping app or export channel"
          value={salesChannel}
          onChange={setSalesChannel}
          className="min-w-[230px]"
          options={SOURCE_CHANNEL_OPTIONS}
        />
      </section>

      {/* Upload Dropzone */}
      <label className="glass-panel flex cursor-pointer flex-col items-center justify-center gap-3 rounded-3xl border-dashed border-[var(--accent-primary)]/45 p-10 text-center transition hover:border-[var(--accent-primary)]">
        <UploadCloud className="h-10 w-10 text-[var(--accent-primary)]" />
        <p className="font-display text-base font-semibold text-[var(--text-primary)]">
          {uploading ? "Validating & ingesting CSV…" : "Click to choose a .csv file (max 5 MB)"}
        </p>
        <p className="max-w-xl text-xs text-[var(--text-secondary)]">
          Export directly from Shopify, Flipkart, Meesho, or Excel—if your column headers differ,
          our <strong>Smart Column Mapper</strong> will match them automatically before import.
        </p>
        <input
          type="file"
          accept=".csv,text/csv"
          onChange={onInputChange}
          disabled={uploading}
          className="hidden"
        />
      </label>

      {/* Smart Column Mapper (shown when CSV headers don't match exact names) */}
      {pendingFile && (
        <section className="glass-panel space-y-4 rounded-3xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-0.5">
              <h2 className="flex items-center gap-2 font-display text-base font-semibold text-[var(--text-primary)]">
                <Wand2 className="h-4 w-4 text-[var(--accent-primary)]" />
                Smart Column Mapper · {pendingFile.name}
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Match your CSV columns to FitGuard&apos;s required fields below. Common aliases were
                auto-selected.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setPendingFile(null);
                setCsvHeaders([]);
                setColumnMap({});
              }}
              className="rounded-full border border-[var(--border-glass)] px-3 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              Cancel
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {REQUIRED_FIELDS.map((field) => (
              <div key={field.key} className="space-y-1 text-[11px] text-[var(--text-secondary)]">
                <span>
                  {field.label} <span className="font-mono opacity-60">({field.key})</span>
                </span>
                <CustomSelect
                  ariaLabel={`Map ${field.label}`}
                  value={columnMap[field.key] ?? ""}
                  onChange={(val) => setColumnMap((prev) => ({ ...prev, [field.key]: val }))}
                  placeholder="Choose CSV column…"
                  options={[
                    { value: "", label: "— Not mapped —" },
                    ...csvHeaders.map((h) => ({ value: h, label: h })),
                  ]}
                />
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
            <p className="text-xs text-[var(--text-secondary)]">
              {allMapped
                ? "All 9 required fields are mapped and ready to import."
                : "Map all 9 required fields to enable import."}
            </p>
            <button
              type="button"
              disabled={!allMapped || uploading}
              onClick={() => void uploadWithMap(pendingFile, columnMap)}
              className="sunset-beam-cta inline-flex items-center gap-2 rounded-full px-5 py-2 text-xs font-semibold disabled:opacity-50"
            >
              Confirm &amp; Import
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>
      )}

      {error && (
        <div className="rounded-2xl border border-semantic-rose/35 bg-semantic-rose/10 p-4 text-xs text-semantic-rose">
          {error}{" "}
          {error.includes("Sign in") && (
            <Link href="/login" className="font-semibold underline">
              Sign in →
            </Link>
          )}
        </div>
      )}

      {report && (
        <section className="glass-panel space-y-4 rounded-3xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-semantic-emerald">
              <CheckCircle2 className="h-5 w-5" />
              <h2 className="font-display text-base font-semibold">
                {report.orders_created > 0
                  ? "Import Complete"
                  : report.duplicates_skipped > 0
                    ? "Already Loaded (Duplicates Skipped)"
                    : "Import Finished"}
              </h2>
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
                {b.name} · {b.data_source === "user_upload" ? "Uploaded" : "Demo Data"}
              </Badge>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
