// URL <-> query state for the rules list. Shared by server and client.

export const PAGE_SIZE = 24;
const MAX_LIMIT = 300;
const MAX_TEXT = 100;

export const TABS = ["all", "active", "inactive"] as const;
export type RuleTab = (typeof TABS)[number];

export const PRIORITY_TYPES = ["primary", "fallback"] as const;

export const FILTER_KEYS = ["affiliate", "advertiser", "country", "type"] as const;
export type FilterKey = (typeof FILTER_KEYS)[number];

export const FILTER_LABELS: Record<FilterKey, string> = {
  affiliate: "Affiliate",
  advertiser: "Advertiser",
  country: "Country",
  type: "Type",
};

/** Filters the API supports with one value only. */
export const SINGLE_VALUE: Record<FilterKey, boolean> = {
  affiliate: true,
  advertiser: true,
  country: false,
  type: true,
};

export type RuleQuery = {
  q: string;
  tab: RuleTab;
  limit: number;
} & Record<FilterKey, string[]>;

type RawParams = Record<string, string | string[] | undefined>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID.test(value);
}
const COUNTRY = /^[A-Z]{2}$/;

function list(value: string | string[] | undefined): string[] {
  const values = value === undefined ? [] : Array.isArray(value) ? value : [value];
  return [...new Set(values.flatMap((v) => v.split(",")).map((v) => v.trim()).filter(Boolean))];
}

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

/** Parse untrusted search params into a bounded, validated query. */
export function parseRuleQuery(params: RawParams): RuleQuery {
  const tabRaw = first(params.tab);
  const limitRaw = Number.parseInt(first(params.limit), 10);
  return {
    q: first(params.q).trim().slice(0, MAX_TEXT),
    tab: (TABS as readonly string[]).includes(tabRaw) ? (tabRaw as RuleTab) : "all",
    limit: Number.isFinite(limitRaw) ? Math.min(MAX_LIMIT, Math.max(PAGE_SIZE, limitRaw)) : PAGE_SIZE,
    affiliate: list(params.affiliate).filter((v) => UUID.test(v)).slice(0, 1),
    advertiser: list(params.advertiser).filter((v) => UUID.test(v)).slice(0, 1),
    country: list(params.country).map((c) => c.toUpperCase()).filter((c) => COUNTRY.test(c)).slice(0, 30),
    type: list(params.type).filter((t) => (PRIORITY_TYPES as readonly string[]).includes(t)).slice(0, 1),
  };
}

/**
 * Build a link to the list with some fields changed. Any change other than
 * `limit` starts again from the first page.
 */
export function hrefFor(query: RuleQuery, patch: Partial<RuleQuery> = {}): string {
  const next: RuleQuery = { ...query, ...patch };
  if (!("limit" in patch)) next.limit = PAGE_SIZE;

  const sp = new URLSearchParams();
  if (next.q) sp.set("q", next.q);
  if (next.tab !== "all") sp.set("tab", next.tab);
  for (const key of FILTER_KEYS) if (next[key].length) sp.set(key, next[key].join(","));
  if (next.limit !== PAGE_SIZE) sp.set("limit", String(next.limit));
  const s = sp.toString();
  return s ? `/?${s}` : "/";
}

export function activeFilterCount(query: RuleQuery): number {
  return FILTER_KEYS.filter((k) => query[k].length > 0).length;
}
