import { getApiBaseUrl } from "@/lib/api";

export interface ReviewsOverview {
  total_reviews: number;
  sentiment_distribution: Record<string, { count: number; pct: number; avg_rating: number }>;
  aspects: {
    aspect: string;
    label: string;
    count: number;
    share_pct: number;
    avg_rating: number;
    negative_count: number;
    top_keywords: string[];
  }[];
  brand_sentiment: {
    brand_code: string;
    brand_name: string;
    total_reviews: number;
    avg_rating: number;
    positive_pct: number;
    neutral_pct: number;
    negative_pct: number;
  }[];
  emerging_spikes: {
    aspect: string;
    label: string;
    baseline_count: number;
    current_count: number;
    baseline_share_pct: number;
    current_share_pct: number;
    delta_pp: number;
    z_score: number;
  }[];
  data_source: string;
}

export interface ReviewEvidenceItem {
  id: number;
  brand_name: string;
  product_name: string;
  rating: number;
  title: string;
  review_text: string;
  sentiment: string;
  aspect: string;
  aspect_label: string;
  review_date: string;
}

export interface NlpEvaluationReport {
  generated_at: string;
  total_labeled_reviews: number;
  train_size: number;
  test_size: number;
  split_strategy: string;
  sentiment_models: { model: string; accuracy: number; macro_f1: number }[];
  aspect_models: { model: string; accuracy: number; macro_f1: number }[];
  limitations: string[];
}

export interface ClassifyReviewResult {
  sentiment: string;
  sentiment_confidence: number;
  aspect: string;
  aspect_label: string;
  aspect_confidence: number;
  note: string;
}

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${getApiBaseUrl()}${path}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status} on ${path}`);
  return (await res.json()) as T;
}

export function fetchReviewsOverview(brandCode = ""): Promise<ReviewsOverview> {
  const qs = brandCode ? `?brand_code=${encodeURIComponent(brandCode)}` : "";
  return getJson(`/reviews/overview${qs}`);
}

export function fetchReviewEvidence(
  aspect = "",
  brandCode = "",
  limit = 10
): Promise<ReviewEvidenceItem[]> {
  const p = new URLSearchParams({ limit: String(limit) });
  if (aspect) p.set("aspect", aspect);
  if (brandCode) p.set("brand_code", brandCode);
  return getJson(`/reviews/evidence?${p.toString()}`);
}

export function fetchNlpEvaluation(): Promise<NlpEvaluationReport> {
  return getJson("/reviews/nlp-evaluation");
}

export async function classifyReview(text: string): Promise<ClassifyReviewResult> {
  const res = await fetch(`${getApiBaseUrl()}/reviews/classify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} classifying review`);
  return (await res.json()) as ClassifyReviewResult;
}
