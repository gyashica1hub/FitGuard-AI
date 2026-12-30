import { getApiBaseUrl } from "@/lib/api";

export interface ShapDriver {
  feature: string;
  label: string;
  impact: number;
  direction: "increases_risk" | "reduces_risk";
}

export interface RiskPredictionRequest {
  unit_price: number;
  discount_pct: number;
  quantity: number;
  promised_delivery_days: number;
  description_clarity_score: number;
  avg_rating: number;
  is_festival_sale: number;
  order_month: number;
  order_dayofweek: number;
  customer_prior_items: number;
  customer_prior_return_rate: number | null;
  product_prior_items: number;
  product_prior_return_rate: number | null;
  brand_code: string;
  category_code: string;
  fit_type: "slim" | "regular" | "oversized";
  selected_size: "XS" | "S" | "M" | "L" | "XL" | "XXL";
  payment_method: "COD" | "UPI" | "CARD" | "WALLET";
  customer_segment: "new" | "regular" | "loyal" | "value_hunter";
  region: "North" | "West" | "South" | "East";
  sales_channel: "mobile_app" | "web" | "mweb";
  low_threshold?: number;
  high_threshold?: number;
}

export interface RiskPredictionResponse {
  model_version: string;
  model_name: string;
  return_probability: number;
  return_probability_pct: number;
  risk_tier: "low" | "medium" | "high";
  thresholds: { low_max: number; high_min: number };
  top_drivers: ShapDriver[];
  recommended_interventions: string[];
  note: string;
}

export interface CurvePoint {
  x: number;
  y: number;
}

export interface CalibrationBin {
  bin_center: number;
  mean_predicted: number;
  observed_rate: number;
  count: number;
}

export interface ThresholdSweepRow {
  threshold: number;
  precision: number;
  recall: number;
  f1: number;
  flagged_pct: number;
  tp: number;
  fp: number;
  fn: number;
  tn: number;
  gross_savings_inr: number;
  intervention_cost_inr: number;
  net_savings_inr: number;
}

export interface ModelMetricsEntry {
  model_key: string;
  model_name: string;
  roc_auc: number;
  pr_auc: number;
  brier_score_raw: number;
  brier_score_calibrated: number;
  precision_at_050: number;
  recall_at_050: number;
  f1_at_050: number;
  confusion_matrix_050: { tn: number; fp: number; fn: number; tp: number };
  optimal_threshold: number;
  optimal_threshold_net_savings_inr: number;
  roc_curve: CurvePoint[];
  pr_curve: CurvePoint[];
  calibration_curve: CalibrationBin[];
  threshold_sweep: ThresholdSweepRow[];
  feature_importance: { feature: string; importance: number }[];
}

export interface ModelPerformanceReport {
  generated_at: string;
  data_source: string;
  model_version: string;
  champion_model_key: string;
  champion_model_name: string;
  split: {
    strategy: string;
    train_rows: number;
    train_date_range: string;
    train_return_rate_pct: number;
    val_rows: number;
    val_date_range: string;
    val_return_rate_pct: number;
    test_rows: number;
    test_date_range: string;
    test_return_rate_pct: number;
  };
  features_used: string[];
  banned_leakage_columns_excluded: string[];
  business_cost_assumptions: {
    intervention_cost_inr: number;
    preventable_return_loss_inr: number;
    intervention_efficacy_pct: number;
  };
  models: ModelMetricsEntry[];
  limitations: string[];
}

export async function fetchModelPerformance(): Promise<ModelPerformanceReport> {
  const res = await fetch(`${getApiBaseUrl()}/risk/models`, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching model performance`);
  }
  return (await res.json()) as ModelPerformanceReport;
}

export async function predictOrderRisk(
  payload: RiskPredictionRequest
): Promise<RiskPredictionResponse> {
  const res = await fetch(`${getApiBaseUrl()}/risk/predict`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} predicting order risk`);
  }
  return (await res.json()) as RiskPredictionResponse;
}
