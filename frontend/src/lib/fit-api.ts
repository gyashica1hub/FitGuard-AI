import { getApiBaseUrl } from "@/lib/api";

export interface FitCatalogItem {
  product_id: number;
  style_code: string;
  name: string;
  fit_type: string;
  brand_code: string;
  brand_name: string;
  category_code: string;
  category_name: string;
  mrp: number;
  base_price: number;
  delivered_items: number;
  too_small_returns: number;
  too_large_returns: number;
  too_small_rate_pct: number;
  too_large_rate_pct: number;
}

export interface FitZoneItem {
  dimension: string;
  user_cm: number | null;
  garment_min_cm: number;
  garment_max_cm: number;
  garment_mid_cm: number;
  diff_cm: number;
  zone: "tight" | "ideal" | "relaxed" | "unknown";
}

export interface SizeScoreItem {
  size: string;
  score: number;
  distance: number;
  chest_mid_cm: number;
  waist_mid_cm: number;
  hip_mid_cm: number | null;
}

export interface FitRecommendRequest {
  product_id: number;
  chest_cm: number | null;
  waist_cm: number | null;
  hip_cm: number | null;
  usual_size: "XS" | "S" | "M" | "L" | "XL" | "XXL" | null;
  preferred_fit: "slim" | "regular" | "oversized";
  use_empirical_adjustment: boolean;
}

export interface FitRecommendResponse {
  product_id: number;
  style_code: string;
  product_name: string;
  brand_name: string;
  category_name: string;
  garment_fit: string;
  recommended_size: string;
  alternative_size: string;
  baseline_size: string;
  empirical_shift_steps: number;
  confidence_level: "high" | "medium" | "low";
  confidence_score: number;
  used_measurements: boolean;
  reasons: string[];
  fit_zones: FitZoneItem[];
  size_scores: SizeScoreItem[];
  empirical_signal: {
    delivered_items: number;
    too_small_returns: number;
    too_large_returns: number;
    too_small_rate_pct: number;
    too_large_rate_pct: number;
    sample_sufficient: boolean;
  };
  disclaimer: string;
}

export interface FitValidationResponse {
  evaluated_fit_returns: number;
  shifted_recommendations: number;
  rule_baseline_alignment_pct: number;
  feedback_adjusted_alignment_pct: number;
  delta_pp: number;
  methodology_note: string;
  limitations: string[];
}

export async function fetchFitCatalog(): Promise<FitCatalogItem[]> {
  const res = await fetch(`${getApiBaseUrl()}/fit/catalog`, { cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching fit catalog`);
  return (await res.json()) as FitCatalogItem[];
}

export async function requestFitRecommendation(
  payload: FitRecommendRequest
): Promise<FitRecommendResponse> {
  const res = await fetch(`${getApiBaseUrl()}/fit/recommend`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} requesting fit recommendation`);
  return (await res.json()) as FitRecommendResponse;
}

export async function fetchFitValidation(): Promise<FitValidationResponse> {
  const res = await fetch(`${getApiBaseUrl()}/fit/validation`, { cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching fit validation`);
  return (await res.json()) as FitValidationResponse;
}
