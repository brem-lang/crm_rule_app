import "server-only";
import { RulesApiError, apiGet, toLookups, toRuleList, toRuleView } from "./api";
import { isUuid, type RuleQuery } from "./query";
import type { Party, RuleView } from "./types";

// Data-access layer for distribution rules: reads from the CRM API.
// Read-only for now; create/update/delete will be added here later.

const API_MAX_PAGE = 100;
const LOOKUP_TTL_MS = 5 * 60 * 1000;

export type RuleListResult = {
  items: RuleView[];
  total: number;
  counts: { all: number; active: number; inactive: number };
  /** When the data was read (ms since epoch); statuses are computed from it. */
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
  let cursor: string | null = null;
  let counts = { all: 0, active: 0, inactive: 0 };
  let dropped = 0;

  do {
    const pageSize = Math.min(API_MAX_PAGE, query.limit - items.length);
    const page = toRuleList(await apiGet("", listParams(query, pageSize, cursor)));
    items.push(...page.rules);
    dropped += page.dropped;
    counts = page.counts;
    cursor = page.nextCursor;
  } while (cursor && items.length < query.limit);

  if (dropped) console.warn(`[rules] skipped ${dropped} malformed rule(s) from the API`);
  return { items: items.slice(0, query.limit), total: counts[query.tab], counts, asOf: Date.now() };
}

// Small per-instance caches for filter options; they change rarely.
let lookupCache: { at: number; value: Pick<RuleFacets, "affiliate" | "advertiser"> } | null = null;
let countryCache: { at: number; value: string[] } | null = null;

async function getLookups() {
  if (lookupCache && Date.now() - lookupCache.at < LOOKUP_TTL_MS) return lookupCache.value;
  const { affiliates, advertisers } = toLookups(await apiGet("/lookups"));
  lookupCache = { at: Date.now(), value: { affiliate: affiliates, advertiser: advertisers } };
  return lookupCache.value;
}

/** Countries that rules actually use (the API has no country list). */
async function getCountries(): Promise<string[]> {
  if (countryCache && Date.now() - countryCache.at < LOOKUP_TTL_MS) return countryCache.value;
  const codes = new Set<string>();
  let cursor: string | null = null;
  let pages = 0;
  do {
    const p = new URLSearchParams({ status: "all", limit: String(API_MAX_PAGE) });
    if (cursor) p.set("cursor", cursor);
    const page = toRuleList(await apiGet("", p));
    page.rules.forEach((r) => codes.add(r.country));
    cursor = page.nextCursor;
  } while (cursor && ++pages < 10);
  countryCache = { at: Date.now(), value: [...codes].sort() };
  return countryCache.value;
}

export async function getRuleFacets(): Promise<RuleFacets> {
  const [lookups, country] = await Promise.all([getLookups(), getCountries()]);
  return { ...lookups, country };
}

/** One rule by id (with read time), or null if the id is invalid or the API says 404. */
export async function getRule(id: string): Promise<{ rule: RuleView; asOf: number } | null> {
  if (!isUuid(id)) return null;
  try {
    const body = await apiGet(`/${id.toLowerCase()}`);
    const rule = toRuleView(body.data);
    if (!rule) throw new RulesApiError("Rules API returned a malformed rule.", 200);
    return { rule, asOf: Date.now() };
  } catch (err) {
    if (err instanceof RulesApiError && err.status === 404) return null;
    throw err;
  }
}

export { RulesApiError };
