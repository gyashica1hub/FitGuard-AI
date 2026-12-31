"use client";

import { Check, CheckCircle2, Code2, Copy, Ruler, ShoppingBag, Sparkles } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import type { FitCatalogItem, FitRecommendResponse } from "@/lib/fit-api";

const SIZES = ["XS", "S", "M", "L", "XL", "XXL"] as const;

interface FitStorefrontWidgetProps {
  product: FitCatalogItem | undefined;
  result: FitRecommendResponse | null;
}

/**
 * Live preview of how any fashion e-commerce brand embeds FitGuard AI
 * on a customer-facing Product Detail Page (bridging B2B intelligence → B2C UX).
 */
export function FitStorefrontWidget({ product, result }: FitStorefrontWidgetProps) {
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const recommended = result?.recommended_size ?? "M";
  const activeSize = selectedSize ?? recommended;
  const confidencePct = result
    ? result.confidence_score <= 1
      ? Math.round(result.confidence_score * 100)
      : Math.round(result.confidence_score)
    : 84;
  const productSlug = product?.style_code ?? "DEMO-KURTA-01";
  const brandLabel = product?.brand_name ?? "Your Fashion Brand";
  const productTitle = product?.name ?? "Signature Linen Kurta";

  const embedSnippet = `<script src="https://cdn.fitguard.ai/widget.v1.js" async></script>
<div
  data-fitguard-widget="size-finder"
  data-brand="${brandLabel.toLowerCase().replace(/[^a-z0-9]+/g, "-")}"
  data-sku="${productSlug}"
  data-theme="auto"
></div>`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(embedSnippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className="glass-panel space-y-5 rounded-3xl p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-1">
          <Badge variant="sunset">
            <ShoppingBag className="h-3.5 w-3.5" />
            B2B → B2C Storefront Preview
          </Badge>
          <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
            Embeddable &ldquo;Size Finder&rdquo; Product Page Widget
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Preview of what a shopper sees when a brand embeds FitGuard AI on Shopify, D2C web, or
            marketplace product pages.
          </p>
        </div>
        <Badge variant="emerald">Illustrative Embed Preview</Badge>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Simulated Storefront Product Card */}
        <div className="rounded-3xl border border-[var(--border-glass)] bg-[var(--surface-canvas)] p-5 lg:col-span-7">
          <div className="grid gap-5 sm:grid-cols-5">
            {/* Stylized Garment Card Placeholder */}
            <div
              className="flex flex-col items-center justify-center rounded-2xl border border-[var(--border-subtle)] p-5 text-center sm:col-span-2"
              style={{
                background:
                  "linear-gradient(155deg, rgba(244, 63, 140, 0.14) 0%, rgba(249, 115, 22, 0.12) 100%)",
              }}
            >
              <Ruler className="h-10 w-10 text-[var(--accent-primary)]" />
              <p className="mt-2 font-mono text-[10px] uppercase tracking-wider text-[var(--text-secondary)]">
                {product?.fit_type ?? "regular"} fit
              </p>
              <p className="mt-1 font-mono text-[10px] text-[var(--text-secondary)]">
                {productSlug}
              </p>
            </div>

            {/* Product Details + Live FitGuard Badge */}
            <div className="space-y-4 sm:col-span-3">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-wider text-[var(--accent-primary)]">
                  {brandLabel}
                </p>
                <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
                  {productTitle}
                </h3>
                <p className="mt-0.5 font-mono text-sm font-semibold text-[var(--text-primary)]">
                  ₹{(product?.base_price ?? 1899).toLocaleString("en-IN")}{" "}
                  <span className="text-[11px] font-normal text-[var(--text-secondary)]">
                    incl. taxes
                  </span>
                </p>
              </div>

              {/* FitGuard AI Embedded Callout */}
              <div className="flex items-start gap-2.5 rounded-2xl border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] p-3">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
                <div className="space-y-0.5 text-xs">
                  <p className="font-semibold text-[var(--text-primary)]">
                    FitGuard recommends{" "}
                    <span className="text-[var(--accent-primary)]">Size {recommended}</span>{" "}
                    <span className="font-mono text-[11px] text-semantic-emerald">
                      ({confidencePct}% match)
                    </span>
                  </p>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    {result?.reasons[0] ??
                      "Based on this brand's size chart and historical fit-return patterns."}
                  </p>
                </div>
              </div>

              {/* Interactive Size Pills */}
              <div className="space-y-2">
                <p className="text-[11px] font-medium text-[var(--text-secondary)]">Select Size</p>
                <div className="flex flex-wrap gap-2">
                  {SIZES.map((sz) => {
                    const isRec = sz === recommended;
                    const isPicked = sz === activeSize;
                    return (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setSelectedSize(sz)}
                        className={`relative rounded-xl border px-3.5 py-2 font-mono text-xs font-semibold transition ${
                          isPicked
                            ? "border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                            : "border-[var(--border-glass)] bg-[var(--surface-card)] text-[var(--text-primary)] hover:border-[var(--accent-primary)]/60"
                        }`}
                      >
                        {sz}
                        {isRec && (
                          <span className="absolute -right-1 -top-1 flex h-2.5 w-2.5">
                            <span className="h-2.5 w-2.5 rounded-full bg-semantic-emerald ring-2 ring-[var(--surface-canvas)]" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between rounded-full bg-[var(--text-primary)] px-5 py-2.5 text-xs font-semibold text-[var(--surface-canvas)]">
                <span>Add Size {activeSize} to Bag</span>
                <CheckCircle2 className="h-4 w-4 text-semantic-emerald" />
              </div>
            </div>
          </div>
        </div>

        {/* Copyable Embed Code Snippet */}
        <div className="flex flex-col justify-between gap-4 rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-canvas)]/80 p-5 lg:col-span-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                <Code2 className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                Drop-in Storefront Snippet
              </p>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-glass)] px-3 py-1 text-[11px] font-medium text-[var(--text-primary)] transition hover:border-[var(--accent-primary)]"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3 text-semantic-emerald" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3 text-[var(--accent-primary)]" />
                    Copy
                  </>
                )}
              </button>
            </div>
            <pre className="whitespace-pre-wrap break-all rounded-2xl border border-[var(--border-subtle)] bg-[#100B0D] p-4 font-mono text-[10.5px] leading-relaxed text-[#FDA4AF]">
              <code>{embedSnippet}</code>
            </pre>
            <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
              Paste into Shopify Liquid, Next.js, or WooCommerce PDP templates. In production this
              calls <span className="font-mono">POST /api/v1/fit/recommend</span> and never shares
              raw customer measurements across brands.
            </p>
          </div>
          <p className="font-mono text-[10px] text-[var(--text-secondary)]">
            Adaptive light &amp; dark theming · Note: CDN snippet shown is a conceptual integration
            spec.
          </p>
        </div>
      </div>
    </section>
  );
}
