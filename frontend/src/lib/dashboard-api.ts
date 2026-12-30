import { getApiBaseUrl } from "@/lib/api";

export interface FilterOption {
  value: string;
  label: string;
}

export interface DashboardFilterOptions {
  min_date: string;
  max_date: string;
  brands: FilterOption[];
  categories: FilterOption[];
  sizes: string[];
  regions: string[];
  warehouses: FilterOption[];
  payment_methods: string[];
  customer_segments: string[];
  sales_channels: FilterOption[];
  return_reasons: FilterOption[];
}

export interface KpiPeriodMetrics {
  total_orders: number;
  delivered_orders: number;
  cancelled_orders: number;
  cancellation_rate_pct: number;
  delivered_items: number;
  returned_items: number;
  return_rate_pct: number;
  avoidable_return_share_pct: number;
  delivered_revenue_inr: number;
  net_retained_revenue_inr: number;
  aov_inr: number;
  total_refunds_inr: number;
  incremental_return_cost_inr: number;
  recovered_inventory_value_inr: number;
  net_return_economic_loss_inr: number;
  late_delivery_rate_pct: number;
  avg_resolution_days: number | null;
  avg_review_rating: number | null;
  repeat_customer_rate_pct: number;
  high_risk_proxy_items: number;
  high_risk_proxy_pct: number;
  actual_cost_basis_pct: number;
}

export interface DashboardOverviewResponse {
  start_date: string;
  end_date: string;
  prev_start_date: string;
  prev_end_date: string;
  data_source: string;
  current: KpiPeriodMetrics;
  previous: KpiPeriodMetrics | null;
  deltas: Record<string, number | null>;
}

export interface TrendPoint {
  period: string;
  delivered_orders: number;
  delivered_items: number;
  returned_items: number;
  return_rate_pct: number;
  delivered_revenue_inr: number;
  net_return_economic_loss_inr: number;
  late_delivery_rate_pct: number;
}

export interface DashboardTrendsResponse {
  granularity: string;
  points: TrendPoint[];
}

export interface SegmentBreakdownItem {
  label: string;
  sublabel: string | null;
  delivered_items: number;
  returned_items: number;
  return_rate_pct: number;
  delivered_revenue_inr: number;
  net_return_economic_loss_inr: number;
  avg_delay_days: number | null;
}

export interface RiskySkuItem {
  sku: string;
  product_name: string;
  brand_name: string;
  category_name: string;
  selected_size: string;
  delivered_items: number;
  returned_items: number;
  return_rate_pct: number;
  size_returns: number;
  quality_returns: number;
  net_return_economic_loss_inr: number;
}

export interface DashboardBreakdownsResponse {
  by_brand: SegmentBreakdownItem[];
  by_category: SegmentBreakdownItem[];
  by_payment_method: SegmentBreakdownItem[];
  by_channel: SegmentBreakdownItem[];
  by_warehouse: SegmentBreakdownItem[];
  by_region: SegmentBreakdownItem[];
  by_size: SegmentBreakdownItem[];
  by_return_reason: SegmentBreakdownItem[];
  top_risky_skus: RiskySkuItem[];
}

export interface DashboardQuery {
  start_date?: string;
  end_date?: string;
  brand_code?: string;
  category_code?: string;
  size?: string;
  region?: string;
  warehouse_code?: string;
  payment_method?: string;
  customer_segment?: string;
  sales_channel?: string;
  reason_code?: string;
}

function buildQueryString(query: DashboardQuery, extra?: Record<string, string>): string {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, val]) => {
    if (val) params.set(key, val);
  });
  if (extra) {
    Object.entries(extra).forEach(([key, val]) => params.set(key, val));
  }
  const str = params.toString();
  return str ? `?${str}` : "";
}

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(`${getApiBaseUrl()}${path}`, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`API error HTTP ${response.status} on ${path}`);
  }
  return (await response.json()) as T;
}

export function fetchDashboardFilters(): Promise<DashboardFilterOptions> {
  return getJson("/dashboard/filters");
}

export function fetchDashboardOverview(query: DashboardQuery): Promise<DashboardOverviewResponse> {
  return getJson(`/dashboard/overview${buildQueryString(query)}`);
}

export function fetchDashboardTrends(
  query: DashboardQuery,
  granularity: "day" | "week" | "month"
): Promise<DashboardTrendsResponse> {
  return getJson(`/dashboard/trends${buildQueryString(query, { granularity })}`);
}

export function fetchDashboardBreakdowns(
  query: DashboardQuery
): Promise<DashboardBreakdownsResponse> {
  return getJson(`/dashboard/breakdowns${buildQueryString(query)}`);
}

export function formatINR(value: number, compact = false): string {
  if (compact) {
    if (Math.abs(value) >= 1_00_00_000) {
      return `₹${(value / 1_00_00_000).toFixed(2)} Cr`;
    }
    if (Math.abs(value) >= 1_00_000) {
      return `₹${(value / 1_00_000).toFixed(2)} L`;
    }
    if (Math.abs(value) >= 1_000) {
      return `₹${(value / 1_000).toFixed(1)}K`;
    }
  }
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}
