import { z } from "zod";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "") ?? "http://localhost:8000/api/v1";

export const HealthResponseSchema = z.object({
  status: z.enum(["ok", "degraded"]),
  service: z.string(),
  version: z.string(),
  environment: z.string(),
  timestamp: z.string(),
  database: z.object({
    status: z.enum(["connected", "unavailable"]),
    detail: z.string().nullable().optional(),
  }),
});

export const ModuleReadinessSchema = z.object({
  id: z.string(),
  name: z.string(),
  phase: z.number(),
  status: z.enum(["ready", "in_progress", "planned"]),
});

export const AppMetaResponseSchema = z.object({
  app_name: z.string(),
  tagline: z.string(),
  version: z.string(),
  environment: z.string(),
  market_currency: z.string(),
  market_locale: z.string(),
  demo_mode_enabled: z.boolean(),
  current_phase: z.number(),
  modules: z.array(ModuleReadinessSchema),
});

export type HealthResponse = z.infer<typeof HealthResponseSchema>;
export type AppMetaResponse = z.infer<typeof AppMetaResponseSchema>;

export function getApiBaseUrl(): string {
  return API_BASE_URL;
}

export function getAuthHeaders(): Record<string, string> {
  if (typeof window === "undefined") return {};
  const token = window.localStorage.getItem("fitguard_token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function isSignedIn(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean(window.localStorage.getItem("fitguard_token"));
}

async function fetchJson<T>(path: string, schema: z.ZodType<T>, timeoutMs = 8000): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      signal: controller.signal,
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status} from ${path}`);
    }

    const raw: unknown = await response.json();
    return schema.parse(raw);
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchHealth(): Promise<HealthResponse> {
  return fetchJson("/health", HealthResponseSchema);
}

export async function fetchAppMeta(): Promise<AppMetaResponse> {
  return fetchJson("/meta", AppMetaResponseSchema);
}
