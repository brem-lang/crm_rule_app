import "server-only";
import { ADVERTISERS, seedRules, type StoredAdvertiser, type StoredRule } from "./mock-data";
import { countryName } from "./countries";
import type { RuleQuery } from "./query";
import type { RuleView } from "./types";

// Data-access layer for distribution rules. Today this is an in-memory sample
// store: changes last only until the server restarts, and on Vercel each
// serverless instance has its own copy. Swap these functions for database or
// CRM API calls later; callers and UI stay the same.

type Store = { rules: StoredRule[]; advertisers: Map<string, StoredAdvertiser> };

const globalStore = globalThis as unknown as { __rulesStore?: Store };
function store(): Store {
  globalStore.__rulesStore ??= {
    rules: seedRules(),
    advertisers: new Map(ADVERTISERS.map((a) => [a.id, { ...a }])),
  };
  return globalStore.__rulesStore;
}

function toView(rule: StoredRule, advertisers: Store["advertisers"]): RuleView {
  const adv = advertisers.get(rule.advertiserId);
  return {
    id: rule.id,
    tier: rule.tier,
    affiliate: rule.affiliate,
    advertiserId: rule.advertiserId,
    advertiser: adv?.name ?? "Unknown advertiser",
    advertiserPaused: adv?.paused ?? false,
    offer: rule.offer,
    country: rule.country,
    enabled: rule.enabled,
    priority: rule.priority,
    weight: rule.weight,
    dailyCap: rule.dailyCap,
    hourlyCap: rule.hourlyCap,
    todayCount: rule.todayCount,
    hourCount: rule.hourCount,
    schedule: {
      days: [...rule.days],
      startHour: rule.startHour,
      endHour: rule.endHour,
      timezone: rule.timezone,
    },
  };
}

export type RuleFacets = {
  affiliate: string[];
  country: string[];
  advertiser: string[];
  tier: string[];
};

export async function getRuleFacets(): Promise<RuleFacets> {
  const s = store();
  const views = s.rules.map((r) => toView(r, s.advertisers));
  const uniq = (xs: string[]) => [...new Set(xs)].sort((a, b) => a.localeCompare(b));
  return {
    affiliate: uniq(views.map((r) => r.affiliate)),
    country: uniq(views.map((r) => r.country)),
    advertiser: uniq(views.map((r) => r.advertiser)),
    tier: uniq(views.map((r) => r.tier)),
  };
}

function matchesSearch(rule: RuleView, q: string): boolean {
  if (!q) return true;
  const needle = q.toLowerCase().replace(/^#/, "");
  return [
    String(rule.id),
    rule.affiliate,
    rule.advertiser,
    rule.offer ?? "",
    rule.country,
    countryName(rule.country),
  ].some((field) => field.toLowerCase().includes(needle));
}

export type RuleListResult = {
  items: RuleView[];
  total: number;
  counts: { all: number; active: number; inactive: number };
  /** When the counts were read (ms since epoch); statuses are computed from it. */
  asOf: number;
};

export async function listRules(query: RuleQuery): Promise<RuleListResult> {
  const s = store();
  const filtered = s.rules
    .map((r) => toView(r, s.advertisers))
    .filter(
      (r) =>
        matchesSearch(r, query.q) &&
        (query.affiliate.length === 0 || query.affiliate.includes(r.affiliate)) &&
        (query.country.length === 0 || query.country.includes(r.country)) &&
        (query.advertiser.length === 0 || query.advertiser.includes(r.advertiser)) &&
        (query.tier.length === 0 || query.tier.includes(r.tier)),
    );

  const counts = {
    all: filtered.length,
    active: filtered.filter((r) => r.enabled).length,
    inactive: filtered.filter((r) => !r.enabled).length,
  };

  const inTab = filtered
    .filter((r) => (query.tab === "all" ? true : query.tab === "active" ? r.enabled : !r.enabled))
    .sort(
      (a, b) =>
        Number(b.enabled) - Number(a.enabled) ||
        a.priority - b.priority ||
        b.weight - a.weight ||
        b.id - a.id,
    );

  return { items: inTab.slice(0, query.limit), total: inTab.length, counts, asOf: Date.now() };
}

export async function setRuleEnabled(id: number, enabled: boolean): Promise<boolean> {
  const rule = store().rules.find((r) => r.id === id);
  if (!rule) return false;
  rule.enabled = enabled;
  return true;
}

export async function resumeAdvertiser(advertiserId: string): Promise<boolean> {
  const adv = store().advertisers.get(advertiserId);
  if (!adv) return false;
  adv.paused = false;
  return true;
}
