import { getApiBaseUrl, getAuthHeaders } from "@/lib/api";

export interface RcaContributor {
  segment_key: string;
  segment_label: string;
  baseline_n: number;
  baseline_returns: number;
  baseline_rate_pct: number;
  baseline_ci_low: number;
  baseline_ci_high: number;
  current_n: number;
  current_returns: number;
  current_rate_pct: number;
  current_ci_low: number;
  current_ci_high: number;
  delta_pp: number;
  excess_returns: number;
  excess_loss_inr: number;
  avg_delay_baseline: number;
  avg_delay_current: number;
  z_score: number;
  p_value: number;
  statistically_significant: boolean;
  pareto_share_pct: number;
  cumulative_pareto_pct: number;
}

export interface RcaAnalyzeResponse {
  dimension: string;
  baseline_window: string;
  current_window: string;
  min_sample: number;
  mature_only: boolean;
  as_of_date: string;
  immature_items_count: number;
  excluded_immature_items: number;
  skipped_low_volume_segments: number;
  overall: {
    baseline_n: number;
    baseline_returns: number;
    baseline_rate_pct: number;
    current_n: number;
    current_returns: number;
    current_rate_pct: number;
    delta_pp: number;
    excess_returns: number;
    z_score: number;
    p_value: number;
  };
  contributors: RcaContributor[];
  methodology_note: string;
}

export interface MixDecompositionResponse {
  brand_code: string;
  group_by: string;
  baseline_window: string;
  current_window: string;
  baseline_rate_pct: number;
  current_rate_pct: number;
  total_delta_pp: number;
  total_mix_effect_pp: number;
  total_rate_effect_pp: number;
  interpretation: string;
  groups: {
    group: string;
    baseline_mix_pct: number;
    current_mix_pct: number;
    baseline_rate_pct: number;
    current_rate_pct: number;
    mix_effect_pp: number;
    rate_effect_pp: number;
  }[];
}

export interface LagCurvePoint {
  day: number;
  label: string;
  baseline_n: number;
  baseline_returns: number;
  baseline_rate_pct: number;
  current_n: number;
  current_returns: number;
  current_rate_pct: number;
  delta_pp: number;
}

export interface ReturnLagCurveResponse {
  brand_code: string;
  as_of_date: string;
  baseline_window: string;
  current_window: string;
  immature_within_14d: number;
  points: LagCurvePoint[];
  summary: string;
}

export interface DrilldownEvidenceResponse {
  dimension: string;
  segment_key: string;
  window: string;
  top_reasons: { reason: string; group: string; count: number; loss_inr: number }[];
  sample_reviews: { rating: number; title: string; text: string; aspect: string; date: string }[];
}

export interface SmartAlertItem {
  id: number;
  alert_code: string;
  severity: "low" | "medium" | "high" | "critical";
  metric_name: string;
  segment_type: string;
  segment_value: string;
  baseline_value: number;
  current_value: number;
  sample_size: number;
  z_score: number | null;
  status: "open" | "acknowledged" | "investigating" | "escalated" | "resolved" | "dismissed";
  evidence_json: Record<string, unknown> | null;
  recommended_action: string;
  assigned_team: string;
  detected_at: string;
}

export interface AlertsListResponse {
  total: number;
  daily_detector_benchmark: {
    days_evaluated: number;
    z_score_flags: number;
    iqr_flags: number;
    iqr_upper_fence_pct?: number;
    iforest_flags: number;
  };
  alerts: SmartAlertItem[];
}

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${getApiBaseUrl()}${path}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status} on ${path}`);
  return (await res.json()) as T;
}

export function fetchRcaAnalysis(
  dimension: string,
  minSample = 30,
  matureOnly = false
): Promise<RcaAnalyzeResponse> {
  return getJson(
    `/rca/analyze?dimension=${encodeURIComponent(dimension)}&min_sample=${minSample}&mature_only=${matureOnly}`
  );
}

export function fetchReturnLagCurve(brandCode = "ALL"): Promise<ReturnLagCurveResponse> {
  return getJson(`/rca/lag-curve?brand_code=${encodeURIComponent(brandCode)}`);
}

export function fetchMixDecomposition(
  brandCode: string,
  groupBy = "payment_group"
): Promise<MixDecompositionResponse> {
  return getJson(
    `/rca/mix-decomposition?brand_code=${encodeURIComponent(brandCode)}&group_by=${encodeURIComponent(groupBy)}`
  );
}

export function fetchDrilldownEvidence(
  dimension: string,
  segmentKey: string
): Promise<DrilldownEvidenceResponse> {
  return getJson(
    `/rca/drilldown?dimension=${encodeURIComponent(dimension)}&segment_key=${encodeURIComponent(segmentKey)}`
  );
}

export function fetchAlerts(severity = "", status = ""): Promise<AlertsListResponse> {
  const p = new URLSearchParams();
  if (severity) p.set("severity", severity);
  if (status) p.set("status", status);
  const qs = p.toString() ? `?${p.toString()}` : "";
  return getJson(`/alerts${qs}`);
}

export async function runAlertScan(): Promise<unknown> {
  const res = await fetch(`${getApiBaseUrl()}/alerts/run`, {
    method: "POST",
    headers: { ...getAuthHeaders() },
  });
  if (!res.ok) {
    if (res.status === 401) throw new Error("Sign in required — Demo Mode is read-only.");
    if (res.status === 403)
      throw new Error(
        "Only Admin, Business Analyst, or Supply Chain Manager roles can run alert scans."
      );
    throw new Error(`HTTP ${res.status} running alert scan`);
  }
  return res.json();
}

export async function updateAlertStatus(
  alertId: number,
  status: SmartAlertItem["status"]
): Promise<unknown> {
  const res = await fetch(`${getApiBaseUrl()}/alerts/${alertId}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...getAuthHeaders() },
    body: JSON.stringify({ status }),
  });
  if (!res.ok) {
    if (res.status === 401) throw new Error("Sign in required — Demo Mode is read-only.");
    if (res.status === 403)
      throw new Error(
        "Only Admin, Business Analyst, or Supply Chain Manager roles can update alert statuses."
      );
    throw new Error(`HTTP ${res.status} updating alert`);
  }
  return res.json();
}
