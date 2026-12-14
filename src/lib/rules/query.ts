// URL <-> query state for the rules list. Shared by server and client.

export const PAGE_SIZE = 12;
const MAX_LIMIT = 500;
const MAX_TEXT = 100;
const MAX_VALUES = 20;

export const TABS = ["all", "active", "inactive"] as const;
export type RuleTab = (typeof TABS)[number];

export const FILTER_KEYS = ["affiliate", "country", "advertiser", "tier"] as const;
export type FilterKey = (typeof FILTER_KEYS)[number];

export const FILTER_LABELS: Record<FilterKey, string> = {
  affiliate: "Affiliate",
  country: "Country",
  advertiser: "Advertiser",
  tier: "Tier",
};

export type RuleQuery = {
  q: string;
  tab: RuleTab;
  limit: number;
} & Record<FilterKey, string[]>;

type RawParams = Record<string, string | string[] | undefined>;

function list(value: string | string[] | undefined): string[] {
  const values = value === undefined ? [] : Array.isArray(value) ? value : [value];
  const cleaned = values
    .map((v) => v.trim().slice(0, MAX_TEXT))
    .filter(Boolean);
  return [...new Set(cleaned)].slice(0, MAX_VALUES);
}

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

/** Parse untrusted search params into a bounded, well-typed query. */
export function parseRuleQuery(params: RawParams): RuleQuery {
  const tabRaw = first(params.tab);
  const limitRaw = Number.parseInt(first(params.limit), 10);
  return {
    q: first(params.q).trim().slice(0, MAX_TEXT),
    tab: (TABS as readonly string[]).includes(tabRaw) ? (tabRaw as RuleTab) : "all",
    limit: Number.isFinite(limitRaw)
      ? Math.min(MAX_LIMIT, Math.max(PAGE_SIZE, limitRaw))
      : PAGE_SIZE,
    affiliate: list(params.affiliate),
    country: list(params.country).map((c) => c.toUpperCase()),
    advertiser: list(params.advertiser),
    tier: list(params.tier).map((t) => t.toUpperCase()),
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
  for (const key of FILTER_KEYS) for (const v of next[key]) sp.append(key, v);
  if (next.limit !== PAGE_SIZE) sp.set("limit", String(next.limit));
  const s = sp.toString();
  return s ? `/?${s}` : "/";
}

export function activeFilterCount(query: RuleQuery): number {
  return FILTER_KEYS.filter((k) => query[k].length > 0).length;
}
