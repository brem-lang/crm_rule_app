import "server-only";
import { unstable_rethrow } from "next/navigation";
import { normalizeTime } from "./validation";
import type {
  Advertiser,
  AdvertiserCountryCaps,
  AdvertiserWorkingHours,
  CountryCap,
  Party,
  PriorityType,
  Rotation,
  RotationGroup,
  RoutingWarning,
  RuleView,
  RuleWindow,
  StatusKind,
} from "./types";

// Client for the CRM's distribution-rules-api. Server-only: the API key grants
// full control of rules and must never reach the browser.

const TIMEOUT_MS = 10_000;
const WRITE_TIMEOUT_MS = 20_000;

export class RulesApiError extends Error {
  constructor(
    message: string,
    readonly status: number | null,
    /** The CRM's own message and per-field errors (safe to show signed-in users). */
    readonly detail: { message: string | null; fields: Record<string, string> } = { message: null, fields: {} },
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

type Method = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

const ID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

// Every request must match one of these documented routes (method + path).
// Rotation leads (customer names/emails) are deliberately not reachable.
const ROUTES: { method: Method; path: RegExp; name: string }[] = [
  { method: "GET", path: /^$/, name: "/" },
  { method: "POST", path: /^$/, name: "/" },
  { method: "GET", path: /^\/lookups$/, name: "/lookups" },
  { method: "POST", path: /^\/bulk$/, name: "/bulk" },
  { method: "PATCH", path: /^\/bulk$/, name: "/bulk" },
  { method: "POST", path: /^\/bulk-delete$/, name: "/bulk-delete" },
  { method: "GET", path: new RegExp(`^/${ID}$`, "i"), name: "/:id" },
  { method: "PATCH", path: new RegExp(`^/${ID}$`, "i"), name: "/:id" },
  { method: "DELETE", path: new RegExp(`^/${ID}$`, "i"), name: "/:id" },
  { method: "GET", path: new RegExp(`^/${ID}/rotation$`, "i"), name: "/:id/rotation" },
  { method: "POST", path: new RegExp(`^/${ID}/rotation/reset$`, "i"), name: "/:id/rotation/reset" },
  { method: "GET", path: new RegExp(`^/advertisers/${ID}/country-caps$`, "i"), name: "/advertisers/:id/country-caps" },
  { method: "PUT", path: new RegExp(`^/advertisers/${ID}/country-caps$`, "i"), name: "/advertisers/:id/country-caps" },
  { method: "GET", path: new RegExp(`^/advertisers/${ID}/working-hours$`, "i"), name: "/advertisers/:id/working-hours" },
  { method: "PUT", path: new RegExp(`^/advertisers/${ID}/working-hours$`, "i"), name: "/advertisers/:id/working-hours" },
  { method: "PATCH", path: new RegExp(`^/advertisers/${ID}/distribution$`, "i"), name: "/advertisers/:id/distribution" },
];

async function request(
  method: Method,
  path: string,
  { params, body }: { params?: URLSearchParams; body?: unknown } = {},
): Promise<Record<string, unknown>> {
  const route = ROUTES.find((r) => r.method === method && r.path.test(path));
  if (!route) throw new RulesApiError("Refusing to request an unexpected API route.", null);
  const label = `${method} ${route.name}`; // for logs: never the id, URL or key
  const { baseUrl, apiKey } = config();
  const url = `${baseUrl}${path}${params && params.size ? `?${params}` : ""}`;

  const headers: Record<string, string> = { "Api-Key": apiKey, Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(method === "GET" ? TIMEOUT_MS : WRITE_TIMEOUT_MS),
    });
  } catch (err) {
    // Let Next.js handle its own control-flow errors (e.g. fetches cancelled
    // when a background prerender finishes); only real failures go below.
    unstable_rethrow(err);
    const reason = err instanceof Error && err.name === "TimeoutError" ? "timed out" : "network error";
    // Low-level code only (e.g. ECONNRESET, AbortError); never the URL or key.
    const cause = err instanceof Error ? ((err.cause as { code?: string } | undefined)?.code ?? err.name) : "unknown";
    throw new RulesApiError(`Rules API ${reason} (${label}, ${cause}).`, null);
  }

  let json: unknown;
  try {
    json = await res.json();
  } catch {
    throw new RulesApiError(`Rules API returned non-JSON (${label}, HTTP ${res.status}).`, res.status);
  }
  if (!res.ok || !isObject(json) || json.success !== true) {
    const b = obj(json);
    const fields: Record<string, string> = {};
    for (const [k, v] of Object.entries(obj(b.errors))) {
      if (typeof v === "string") fields[k.slice(0, 60)] = v.slice(0, 300);
    }
    const message = typeof b.message === "string" ? b.message.slice(0, 300) : null;
    // Never include the key or full URL in errors/logs.
    throw new RulesApiError(`Rules API request failed (${label}, HTTP ${res.status}).`, res.status, { message, fields });
  }
  return json;
}

/** GET a documented read route; params are URL-encoded. */
export function apiGet(path: string, params?: URLSearchParams): Promise<Record<string, unknown>> {
  return request("GET", path, { params });
}

/** Send a documented write. Never retried (a retry could create twice). */
export function apiSend(
  method: Exclude<Method, "GET">,
  path: string,
  body?: unknown,
  params?: URLSearchParams,
): Promise<Record<string, unknown>> {
  return request(method, path, { body, params });
}

// ---- Response mapping (the API is trusted for auth, not for shape) ----

export function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}
const str = (v: unknown): string | null => (typeof v === "string" ? v : null);
export const int = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? Math.trunc(v) : null);
const obj = (v: unknown): Record<string, unknown> => (isObject(v) ? v : {});
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

function toParty(v: unknown, fallbackId: string | null): Party | null {
  if (!isObject(v)) return null;
  const id = str(v.id) ?? fallbackId;
  const name = str(v.name);
  if (!id || !name) return null;
  return { id, name, active: v.is_active !== false };
}

const STATUS_KINDS: StatusKind[] = ["eligible", "rule_off", "advertiser_inactive", "paused", "hours", "cap"];
const WINDOW_STATES: RuleWindow["state"][] = ["open", "closed", "always", "never"];

function toCountryCap(v: unknown): CountryCap | null {
  if (!isObject(v)) return null;
  return {
    country: str(v.country) ?? str(v.country_code) ?? "*",
    dailyUsed: int(v.daily_used) ?? 0,
    dailyCap: int(v.daily_cap),
    hourlyUsed: int(v.hourly_used) ?? 0,
    hourlyCap: int(v.hourly_cap),
    timezone: str(v.timezone) || "UTC",
  };
}

function toRotation(v: unknown): Rotation | null {
  if (!isObject(v)) return null;
  const position = int(v.position);
  if (position === null) return null;
  return {
    position,
    groupSize: int(v.group_size) ?? 0,
    isNext: v.is_next === true,
    label: str(v.label) ?? (v.is_next === true ? "Next lead" : `Turn ${position}`),
  };
}

/** Map one API rule; returns null if required fields are missing or malformed. */
export function toRuleView(raw: unknown, asOf: number = Date.now()): RuleView | null {
  if (!isObject(raw)) return null;
  const id = str(raw.id);
  const affiliate = toParty(raw.affiliate, str(raw.affiliate_id));
  const advertiserParty = toParty(raw.advertiser, str(raw.advertiser_id));
  const country = str(raw.country_code)?.toUpperCase() ?? null;
  const caps = obj(raw.caps);
  const usage = obj(raw.usage);
  const dailyCap = int(caps.daily_cap) ?? int(raw.daily_cap);
  if (!id || !affiliate || !advertiserParty || !country || dailyCap === null) return null;

  const advertiser: Advertiser = { ...advertiserParty, paused: obj(raw.advertiser).paused === true };
  const enabled = raw.is_active === true;

  const status = obj(raw.status);
  const statusKind = STATUS_KINDS.find((k) => k === status.kind) ?? (enabled ? "unknown" : "rule_off");

  const win = obj(raw.window);
  const timezone = str(raw.timezone) || "UTC";
  const changesAtParsed = str(win.changes_at) ? Date.parse(str(win.changes_at)!) : NaN;
  const secondsLeft = int(win.seconds_left);
  const changesAt = Number.isFinite(changesAtParsed)
    ? changesAtParsed
    : secondsLeft !== null
      ? asOf + secondsLeft * 1000
      : null;

  const hours = obj(raw.working_hours);

  return {
    id,
    priorityType: (raw.priority_type === "fallback" ? "fallback" : "primary") as PriorityType,
    affiliate,
    advertiser,
    offer: str(raw.set_offer_name)?.trim() || null,
    country,
    countryRestricted: raw.country_restricted === true,
    enabled,
    priority: int(raw.priority) ?? 0,
    weight: int(raw.weight) ?? 0,
    status: {
      kind: statusKind,
      label: str(status.label)?.trim() || (statusKind === "rule_off" ? "Rule off" : "Unknown"),
      reason: str(status.reason)?.trim() || "",
    },
    hours: { rule: str(hours.rule), advertiser: str(hours.advertiser) },
    window: {
      state: WINDOW_STATES.find((s) => s === win.state) ?? "unknown",
      changesAt,
      timezone: str(win.timezone) || timezone,
    },
    caps: {
      dailyUsed: int(caps.daily_used) ?? int(usage.daily) ?? 0,
      dailyCap,
      hourlyUsed: int(caps.hourly_used) ?? int(usage.hourly) ?? 0,
      hourlyCap: "hourly_cap" in caps ? int(caps.hourly_cap) : int(raw.hourly_cap),
      failedToday: int(caps.failed_today) ?? int(usage.failed_daily) ?? 0,
      affiliateCountry: toCountryCap(caps.affiliate_country),
      advertiserCountry: toCountryCap(caps.advertiser_country),
    },
    rotation: toRotation(raw.rotation),
    schedule: {
      startTime: normalizeTime(raw.start_time),
      endTime: normalizeTime(raw.end_time),
      weekly: isObject(raw.weekly_schedule) ? raw.weekly_schedule : null,
    },
    timezone,
    createdAt: str(raw.created_at) ?? "",
    updatedAt: str(raw.updated_at) ?? "",
  };
}

function toWarning(v: unknown): RoutingWarning | null {
  if (!isObject(v)) return null;
  const affiliate = str(v.affiliate_name);
  const country = str(v.country_code);
  if (!affiliate || !country) return null;
  return {
    key: str(v.key) ?? `${affiliate}|${country}`,
    affiliate,
    country: country.toUpperCase(),
    severity: v.severity === "rejected" ? "rejected" : "fallback",
    fallbackAdvertisers: strings(v.fallback_advertisers),
    reasons: strings(v.reasons),
  };
}

export function toRuleList(
  body: Record<string, unknown>,
  asOf: number = Date.now(),
): {
  rules: RuleView[];
  dropped: number;
  counts: { all: number; active: number; inactive: number };
  warnings: RoutingWarning[];
  nextCursor: string | null;
} {
  const data = Array.isArray(body.data) ? body.data : [];
  const rules = data.map((r) => toRuleView(r, asOf)).filter((r): r is RuleView => r !== null);
  const c = obj(body.counts);
  const warnings = (Array.isArray(body.routing_warnings) ? body.routing_warnings : [])
    .map(toWarning)
    .filter((w): w is RoutingWarning => w !== null);
  return {
    rules,
    dropped: data.length - rules.length,
    counts: { all: int(c.all) ?? 0, active: int(c.active) ?? 0, inactive: int(c.inactive) ?? 0 },
    warnings,
    nextCursor: str(body.next_cursor),
  };
}

export type Lookups = { affiliates: Party[]; advertisers: Party[]; countries: string[] };

export function toLookups(body: Record<string, unknown>, { onlyWithRules = true } = {}): Lookups {
  const data = obj(body.data);
  // The CRM page's filters only offer affiliates/advertisers/countries that have rules.
  const restrictTo = (key: string) => (onlyWithRules && Array.isArray(data[key]) ? new Set(strings(data[key])) : null);
  const parties = (v: unknown, only: Set<string> | null) =>
    (Array.isArray(v) ? v : [])
      .map((p) => toParty(p, null))
      .filter((p): p is Party => p !== null && (!only || only.has(p.id)))
      .sort((a, b) => a.name.localeCompare(b.name));
  return {
    affiliates: parties(data.affiliates, restrictTo("affiliate_ids_with_rules")),
    advertisers: parties(data.advertisers, restrictTo("advertiser_ids_with_rules")),
    countries: [...new Set(strings(data.countries_with_rules).map((c) => c.toUpperCase()))].filter((c) => /^[A-Z]{2}$/.test(c)).sort(),
  };
}

export function toRotationGroup(body: Record<string, unknown>): RotationGroup | null {
  if (!isObject(body.data)) return null;
  const d = body.data;
  const members = (Array.isArray(d.members) ? d.members : [])
    .filter(isObject)
    .map((m) => ({
      ruleId: str(m.rule_id) ?? "",
      advertiser: str(obj(m.advertiser).name) ?? "Unknown advertiser",
      position: int(m.position) ?? 0,
      isNext: m.is_next === true,
      sent: int(m.sent) ?? 0,
      pending: int(m.pending) ?? 0,
      failed: int(m.failed) ?? 0,
      lastServedAt: str(m.last_served_at),
    }))
    .sort((a, b) => a.position - b.position);
  return { title: str(d.title) ?? "Rotation group", countingSince: str(d.counting_since), members };
}

export function toAdvertiserCountryCaps(body: Record<string, unknown>): AdvertiserCountryCaps | null {
  const d = obj(body.data);
  const advertiser = toParty(d.advertiser, null);
  if (!advertiser) return null;
  const caps = (Array.isArray(d.caps) ? d.caps : []).filter(isObject).flatMap((c) => {
    const country = str(c.country_code)?.toUpperCase();
    return country
      ? [{ country, dailyCap: int(c.daily_cap), hourlyCap: int(c.hourly_cap), timezone: str(c.timezone) || "UTC", active: c.is_active !== false }]
      : [];
  });
  return { advertiser, caps };
}

export function toAdvertiserWorkingHours(body: Record<string, unknown>): AdvertiserWorkingHours | null {
  const d = obj(body.data);
  const advertiser = toParty(d.advertiser, null);
  if (!advertiser) return null;
  return {
    advertiser,
    hasSettings: d.has_settings === true,
    summary: str(d.summary),
    weekly: isObject(d.weekly_schedule) ? d.weekly_schedule : null,
    timezone: str(d.timezone) || "UTC",
    paused: d.paused === true,
  };
}
