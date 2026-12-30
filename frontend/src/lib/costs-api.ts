import { getApiBaseUrl, getAuthHeaders } from "@/lib/api";

export interface CostBreakdownRow {
  label: string;
  returned_items: number;
  refunds_inr: number;
  unrecovered_cogs_inr: number;
  fwd_pkg_sunk_inr: number;
  handling_inr: number;
  net_economic_loss_inr: number;
}

export interface CostAssumptions {
  version: string;
  name: string;
  forward_shipping_inr: number;
  reverse_shipping_inr: number;
  packaging_inr: number;
  processing_inr: number;
  restocking_inr: number;
  resaleable_recovery_pct: number;
  refurbish_recovery_pct: number;
  damaged_recovery_pct: number;
  unsellable_recovery_pct?: number;
  updated_at?: string;
}

export interface CostAnalyticsResponse {
  returned_items: number;
  refunds_cash_returned_inr: number;
  total_cogs_returned_inr: number;
  recovery_value_inr: number;
  unrecovered_cogs_inr: number;
  forward_shipping_sunk_inr: number;
  packaging_sunk_inr: number;
  reverse_shipping_inr: number;
  processing_inr: number;
  restocking_inr: number;
  incremental_handling_inr: number;
  net_economic_loss_inr: number;
  avg_loss_per_return_inr: number;
  cost_basis_split: {
    actual_recorded_returns: number;
    estimated_assumption_returns: number;
    actual_share_pct: number;
  };
  waterfall_components: { component: string; amount_inr: number }[];
  by_brand: CostBreakdownRow[];
  by_warehouse: CostBreakdownRow[];
  by_region: CostBreakdownRow[];
  by_customer_segment: CostBreakdownRow[];
  by_reason: CostBreakdownRow[];
  by_qc_grade: CostBreakdownRow[];
  active_assumptions: CostAssumptions;
  accounting_note: string;
}

export interface SimulateRequest {
  size_recommendation: number;
  size_chart_fix: number;
  listing_clarity: number;
  delivery_sla: number;
  quality_inspection: number;
  packaging_upgrade: number;
}

export interface SimulateResponse {
  scenarios: {
    scenario: string;
    label: string;
    avoided_returns: number;
    operational_savings_inr: number;
    intervention_cost_inr: number;
    net_benefit_inr: number;
    roi_pct: number;
  }[];
  levers: {
    key: string;
    label: string;
    intensity_pct: number;
    target_returns: number;
    expected_avoided_returns: number;
    expected_gross_savings_inr: number;
    conservative_reduction_pct: number;
    expected_reduction_pct: number;
    optimistic_reduction_pct: number;
  }[];
  disclaimer: string;
}

export async function fetchCostAnalytics(): Promise<CostAnalyticsResponse> {
  const res = await fetch(`${getApiBaseUrl()}/costs/analytics`, { cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching cost analytics`);
  return (await res.json()) as CostAnalyticsResponse;
}

export async function saveCostAssumptions(
  payload: Omit<CostAssumptions, "version" | "name" | "unsellable_recovery_pct" | "updated_at">
): Promise<CostAssumptions> {
  const res = await fetch(`${getApiBaseUrl()}/costs/assumptions`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...getAuthHeaders() },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    if (res.status === 401) {
      throw new Error("Sign in required — Demo Mode is read-only.");
    }
    if (res.status === 403) {
      throw new Error("Your role cannot edit cost assumptions.");
    }
    throw new Error(`HTTP ${res.status} saving assumptions`);
  }
  return (await res.json()) as CostAssumptions;
}

export async function runSimulation(payload: SimulateRequest): Promise<SimulateResponse> {
  const res = await fetch(`${getApiBaseUrl()}/costs/simulate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} running simulation`);
  return (await res.json()) as SimulateResponse;
}
