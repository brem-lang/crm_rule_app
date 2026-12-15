import "server-only";
import {
  RulesApiError,
  apiGet,
  toAdvertiserCountryCaps,
  toAdvertiserWorkingHours,
  toLookups,
  toRotationGroup,
  toRuleList,
  toRuleView,
} from "./api";
import { isUuid, type RuleQuery } from "./query";
import type { AdvertiserCountryCaps, AdvertiserWorkingHours, Party, RotationGroup, RoutingWarning, RuleView } from "./types";

// Data-access layer for distribution rules: reads from the CRM API.
// Writes live in ./mutations.ts.

const API_MAX_PAGE = 100;
const LOOKUP_TTL_MS = 5 * 60 * 1000;

export type RuleListResult = {
  items: RuleView[];
  total: number;
  counts: { all: number; active: number; inactive: number };
  /** Routing problems for the affiliate + country groups on the loaded pages. */
  warnings: RoutingWarning[];
  /** When the data was read (ms since epoch). */
  asOf: number;
};

export type RuleFacets = {
  affiliate: Party[];
  advertiser: Party[];
  country: string[];
};

function listParams(query: RuleQuery, limit: number, cursor: string | null): URLSearchParams {
  const p = new URLSearchParams();
  p.set("status", query.tab);
  p.set("limit", String(limit));
  if (query.q) p.set("q", query.q);
  if (query.affiliate[0]) p.set("affiliate_id", query.affiliate[0]);
  if (query.advertiser[0]) p.set("advertiser_id", query.advertiser[0]);
  if (query.country.length) p.set("country", query.country.join(","));
  if (query.type[0]) p.set("priority_type", query.type[0]);
  if (cursor) p.set("cursor", cursor);
  return p;
}

/** Fetch up to query.limit rules, following the API's cursor pages. */
export async function listRules(query: RuleQuery): Promise<RuleListResult> {
  const items: RuleView[] = [];
  const warnings = new Map<string, RoutingWarning>();
  let cursor: string | null = null;
  let counts = { all: 0, active: 0, inactive: 0 };
  let dropped = 0;
  const asOf = Date.now();

  do {
    const pageSize = Math.min(API_MAX_PAGE, query.limit - items.length);
    const page = toRuleList(await apiGet("", listParams(query, pageSize, cursor)), asOf);
    items.push(...page.rules);
    page.warnings.forEach((w) => warnings.set(w.key, w));
    dropped += page.dropped;
    counts = page.counts;
    cursor = page.nextCursor;
  } while (cursor && items.length < query.limit);

  if (dropped) console.warn(`[rules] skipped ${dropped} malformed rule(s) from the API`);
  return {
    items: items.slice(0, query.limit),
    total: counts[query.tab],
    counts,
    warnings: [...warnings.values()].sort((a, b) => Number(b.severity === "rejected") - Number(a.severity === "rejected")),
    asOf,
  };
}

// Filter options change rarely: small per-instance cache.
let facetCache: { at: number; value: RuleFacets } | null = null;

export async function getRuleFacets(): Promise<RuleFacets> {
  if (facetCache && Date.now() - facetCache.at < LOOKUP_TTL_MS) return facetCache.value;
  const lookups = toLookups(await apiGet("/lookups"));
  facetCache = {
    at: Date.now(),
    value: { affiliate: lookups.affiliates, advertiser: lookups.advertisers, country: lookups.countries },
  };
  return facetCache.value;
}

/** Drop cached filter options (after a write adds/removes rules). */
export function invalidateFacets() {
  facetCache = null;
}

/** Every affiliate and advertiser (not only those with rules), for pickers. Never cached. */
export async function getRuleOptions(): Promise<{ affiliates: Party[]; advertisers: Party[] }> {
  const lookups = toLookups(await apiGet("/lookups"), { onlyWithRules: false });
  return { affiliates: lookups.affiliates, advertisers: lookups.advertisers };
}

/** One rule by id (with read time), or null if the id is invalid or the API says 404. */
export async function getRule(id: string): Promise<{ rule: RuleView; asOf: number } | null> {
  if (!isUuid(id)) return null;
  try {
    const asOf = Date.now();
    const body = await apiGet(`/${id.toLowerCase()}`);
    const rule = toRuleView(body.data, asOf);
    if (!rule) throw new RulesApiError("Rules API returned a malformed rule.", 200);
    return { rule, asOf };
  } catch (err) {
    if (err instanceof RulesApiError && err.status === 404) return null;
    throw err;
  }
}

/** The rule's round-robin group (turn order and counts), or null if it has none. */
export async function getRuleRotation(id: string): Promise<RotationGroup | null> {
  if (!isUuid(id)) return null;
  try {
    return toRotationGroup(await apiGet(`/${id.toLowerCase()}/rotation`));
  } catch (err) {
    if (err instanceof RulesApiError && err.status === 404) return null;
    throw err;
  }
}

async function getOrNull<T>(path: string, map: (body: Record<string, unknown>) => T | null): Promise<T | null> {
  try {
    return map(await apiGet(path));
  } catch (err) {
    if (err instanceof RulesApiError && err.status === 404) return null;
    throw err;
  }
}

export function getAdvertiserCountryCaps(id: string): Promise<AdvertiserCountryCaps | null> {
  if (!isUuid(id)) return Promise.resolve(null);
  return getOrNull(`/advertisers/${id.toLowerCase()}/country-caps`, toAdvertiserCountryCaps);
}

export function getAdvertiserWorkingHours(id: string): Promise<AdvertiserWorkingHours | null> {
  if (!isUuid(id)) return Promise.resolve(null);
  return getOrNull(`/advertisers/${id.toLowerCase()}/working-hours`, toAdvertiserWorkingHours);
}

export { RulesApiError };
