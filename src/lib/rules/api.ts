import "server-only";
import { unstable_rethrow } from "next/navigation";
import { parseClock } from "./time";
import type { Party, PriorityType, RuleView, Schedule } from "./types";

// Read-only client for the CRM's distribution-rules-api. Server-only: the API
// key grants full control of rules and must never reach the browser.

const TIMEOUT_MS = 10_000;

export class RulesApiError extends Error {
  constructor(
    message: string,
    readonly status: number | null,
  ) {
    super(message);
    this.name = "RulesApiError";
  }
}

function config(): { baseUrl: string; apiKey: string } {
  const baseUrl = process.env.RULES_API_URL?.trim();
  const apiKey = process.env.RULES_API_KEY?.trim();
  if (!baseUrl || !apiKey) {
    throw new RulesApiError("RULES_API_URL or RULES_API_KEY is not set.", null);
  }
  const url = new URL(baseUrl); // throws on a malformed URL
  if (url.protocol !== "https:" && url.hostname !== "localhost") {
    throw new RulesApiError("RULES_API_URL must use https.", null);
  }
  return { baseUrl: url.toString().replace(/\/+$/, ""), apiKey };
}

// Only these paths may be requested: the list, lookups, or one rule by UUID.
const ALLOWED_PATH = /^(?:|\/lookups|\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

/** GET a path under the API base; params are URL-encoded. */
export async function apiGet(path: string, params?: URLSearchParams): Promise<Record<string, unknown>> {
  if (!ALLOWED_PATH.test(path)) throw new RulesApiError("Refusing to request an unexpected API path.", null);
  const { baseUrl, apiKey } = config();
  const url = `${baseUrl}${path}${params && params.size ? `?${params}` : ""}`;

  let res: Response;
  try {
    res = await fetch(url, {
      method: "GET",
      headers: { "Api-Key": apiKey, Accept: "application/json" },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    // Let Next.js handle its own control-flow errors (e.g. fetches cancelled
    // when a background prerender finishes); only real failures go below.
    unstable_rethrow(err);
    const reason = err instanceof Error && err.name === "TimeoutError" ? "timed out" : "network error";
    // Low-level code only (e.g. ECONNRESET, AbortError); never the URL or key.
    const cause = err instanceof Error ? ((err.cause as { code?: string } | undefined)?.code ?? err.name) : "unknown";
    throw new RulesApiError(`Rules API ${reason} (GET ${describe(path)}, ${cause}).`, null);
  }

  let body: unknown;
  try {
    body = await res.json();
  } catch {
    throw new RulesApiError(`Rules API returned non-JSON (HTTP ${res.status}).`, res.status);
  }
  if (!res.ok || !isObject(body) || body.success !== true) {
    // Never include the key or full URL in errors/logs.
    throw new RulesApiError(`Rules API request failed (GET ${describe(path)}, HTTP ${res.status}).`, res.status);
  }
  return body;
}

/** Path for logs, without the rule id. */
function describe(path: string): string {
  return path === "" ? "/" : path === "/lookups" ? path : "/:id";
}

// ---- Response mapping (the API is trusted for auth, not for shape) ----

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}
const str = (v: unknown): string | null => (typeof v === "string" ? v : null);
const int = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? Math.trunc(v) : null);

function toParty(v: unknown, fallbackId: string | null): Party | null {
  if (!isObject(v)) return null;
  const id = str(v.id) ?? fallbackId;
  const name = str(v.name);
  if (!id || !name) return null;
  return { id, name, active: v.is_active !== false };
}

function toSchedule(raw: Record<string, unknown>): Schedule {
  const timezone = str(raw.timezone) || "UTC";
  if (raw.weekly_schedule !== null && raw.weekly_schedule !== undefined) return { kind: "custom", timezone };
  const start = str(raw.start_time);
  const end = str(raw.end_time);
  if (!start && !end) return { kind: "always", timezone };
  const startMinutes = start ? parseClock(start) : 0;
  const endMinutes = end ? parseClock(end) : 24 * 60;
  if (startMinutes === null || endMinutes === null) return { kind: "always", timezone };
  return { kind: "window", startMinutes, endMinutes: endMinutes % (24 * 60), timezone };
}

/** Map one API rule; returns null if required fields are missing or malformed. */
export function toRuleView(raw: unknown): RuleView | null {
  if (!isObject(raw)) return null;
  const id = str(raw.id);
  const affiliate = toParty(raw.affiliate, str(raw.affiliate_id));
  const advertiser = toParty(raw.advertiser, str(raw.advertiser_id));
  const country = str(raw.country_code)?.toUpperCase() ?? null;
  const dailyCap = int(raw.daily_cap);
  if (!id || !affiliate || !advertiser || !country || dailyCap === null) return null;

  const usage = isObject(raw.usage) ? raw.usage : {};
  const priorityType: PriorityType = raw.priority_type === "fallback" ? "fallback" : "primary";
  const offer = str(raw.set_offer_name)?.trim() || null;

  return {
    id,
    priorityType,
    affiliate,
    advertiser,
    offer,
    country,
    enabled: raw.is_active === true,
    priority: int(raw.priority) ?? 0,
    weight: int(raw.weight) ?? 0,
    dailyCap,
    hourlyCap: int(raw.hourly_cap),
    usage: {
      daily: int(usage.daily) ?? 0,
      hourly: int(usage.hourly) ?? 0,
      failedDaily: int(usage.failed_daily) ?? 0,
    },
    schedule: toSchedule(raw),
    createdAt: str(raw.created_at) ?? "",
    updatedAt: str(raw.updated_at) ?? "",
  };
}

export function toRuleList(body: Record<string, unknown>): {
  rules: RuleView[];
  dropped: number;
  counts: { all: number; active: number; inactive: number };
  nextCursor: string | null;
} {
  const data = Array.isArray(body.data) ? body.data : [];
  const rules = data.map(toRuleView).filter((r): r is RuleView => r !== null);
  const c = isObject(body.counts) ? body.counts : {};
  return {
    rules,
    dropped: data.length - rules.length,
    counts: { all: int(c.all) ?? 0, active: int(c.active) ?? 0, inactive: int(c.inactive) ?? 0 },
    nextCursor: str(body.next_cursor),
  };
}

export function toLookups(body: Record<string, unknown>): { affiliates: Party[]; advertisers: Party[] } {
  const data = isObject(body.data) ? body.data : {};
  const parties = (v: unknown) =>
    (Array.isArray(v) ? v : [])
      .map((p) => toParty(p, null))
      .filter((p): p is Party => p !== null)
      .sort((a, b) => a.name.localeCompare(b.name));
  return { affiliates: parties(data.affiliates), advertisers: parties(data.advertisers) };
}
