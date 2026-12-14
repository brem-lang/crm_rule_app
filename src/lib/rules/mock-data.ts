import type { Tier, Weekday } from "./types";

// Sample data only. Replace the repository implementation when a real data
// source (database or CRM API) is connected.

export type StoredRule = {
  id: number;
  tier: Tier;
  affiliate: string;
  advertiserId: string;
  offer?: string;
  country: string;
  enabled: boolean;
  priority: number;
  weight: number;
  dailyCap: number;
  hourlyCap: number | null;
  todayCount: number;
  hourCount: number;
  days: Weekday[];
  startHour: number;
  endHour: number;
  timezone: string;
};

export type StoredAdvertiser = { id: string; name: string; paused: boolean };

export const ADVERTISERS: StoredAdvertiser[] = [
  { id: "adv-northwind", name: "Northwind Media", paused: false },
  { id: "adv-bluepeak", name: "Bluepeak Partners", paused: false },
  { id: "adv-harbor", name: "Harbor Digital", paused: true },
  { id: "adv-kestrel", name: "Kestrel Finance", paused: false },
  { id: "adv-crestline", name: "Crestline Capital", paused: false },
  { id: "adv-lumen", name: "Lumen Trade", paused: false },
  { id: "adv-vertex", name: "Vertex Markets", paused: false },
];

const AFFILIATES = ["Atlas Traffic", "Orbit Leads", "Nova Media", "Peak Affiliates", "Summit Clicks"];

const COUNTRY_TZ: Record<string, string> = {
  DE: "Europe/Berlin",
  GB: "Europe/London",
  FR: "Europe/Paris",
  ES: "Europe/Madrid",
  IT: "Europe/Rome",
  NL: "Europe/Amsterdam",
  AU: "Australia/Sydney",
  CA: "America/Toronto",
};

const WEEKDAYS: Weekday[] = [1, 2, 3, 4, 5];
const EVERY_DAY: Weekday[] = [0, 1, 2, 3, 4, 5, 6];

// The five rules from the design, kept recognisable.
const DESIGN_RULES: StoredRule[] = [
  { id: 1042, tier: "T1", affiliate: "Atlas Traffic", advertiserId: "adv-northwind", offer: "Crypto DE", country: "DE", enabled: true, priority: 1, weight: 60, dailyCap: 100, hourlyCap: 12, todayCount: 86, hourCount: 9, days: WEEKDAYS, startHour: 8, endHour: 20, timezone: COUNTRY_TZ.DE },
  { id: 1038, tier: "T2", affiliate: "Atlas Traffic", advertiserId: "adv-bluepeak", country: "GB", enabled: true, priority: 2, weight: 100, dailyCap: 120, hourlyCap: 15, todayCount: 120, hourCount: 14, days: WEEKDAYS, startHour: 9, endHour: 18, timezone: COUNTRY_TZ.GB },
  { id: 1031, tier: "T1", affiliate: "Atlas Traffic", advertiserId: "adv-harbor", country: "DE", enabled: true, priority: 1, weight: 50, dailyCap: 60, hourlyCap: null, todayCount: 12, hourCount: 2, days: EVERY_DAY, startHour: 6, endHour: 22, timezone: COUNTRY_TZ.DE },
  { id: 1035, tier: "T2", affiliate: "Atlas Traffic", advertiserId: "adv-kestrel", country: "GB", enabled: true, priority: 1, weight: 40, dailyCap: 50, hourlyCap: 8, todayCount: 0, hourCount: 0, days: WEEKDAYS, startHour: 9, endHour: 17, timezone: COUNTRY_TZ.GB },
  { id: 1019, tier: "T2", affiliate: "Atlas Traffic", advertiserId: "adv-northwind", country: "GB", enabled: false, priority: 3, weight: 20, dailyCap: 80, hourlyCap: null, todayCount: 0, hourCount: 0, days: WEEKDAYS, startHour: 8, endHour: 20, timezone: COUNTRY_TZ.GB },
];

const TOTAL = 64;
const DISABLED_TOTAL = 12;

/** Small deterministic PRNG so the sample data is stable between restarts. */
function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seedRules(): StoredRule[] {
  const rand = mulberry32(20261214);
  const pick = <T,>(arr: readonly T[]) => arr[Math.floor(rand() * arr.length)];
  const used = new Set(DESIGN_RULES.map((r) => r.id));
  const countries = Object.keys(COUNTRY_TZ);
  const schedules: Array<Pick<StoredRule, "days" | "startHour" | "endHour">> = [
    { days: EVERY_DAY, startHour: 0, endHour: 24 },
    { days: EVERY_DAY, startHour: 6, endHour: 23 },
    { days: WEEKDAYS, startHour: 8, endHour: 20 },
    { days: WEEKDAYS, startHour: 9, endHour: 18 },
    { days: [1, 2, 3, 4, 5, 6], startHour: 7, endHour: 22 },
    { days: [6, 0], startHour: 10, endHour: 20 },
  ];
  const offers = ["Crypto", "Forex", "Stocks", "Savings", undefined, undefined];

  const rules: StoredRule[] = [...DESIGN_RULES];
  let disabled = DESIGN_RULES.filter((r) => !r.enabled).length;
  let nextId = 1001;

  while (rules.length < TOTAL) {
    while (used.has(nextId)) nextId++;
    const id = nextId++;
    used.add(id);
    const country = pick(countries);
    const dailyCap = pick([40, 50, 60, 80, 100, 120, 150, 200]);
    const hourlyCap = rand() < 0.7 ? Math.max(4, Math.round(dailyCap / 8)) : null;
    const roll = rand();
    const todayCount =
      roll < 0.12 ? dailyCap : roll < 0.3 ? Math.round(dailyCap * (0.8 + rand() * 0.19)) : Math.round(dailyCap * rand() * 0.75);
    const hourCount = hourlyCap ? Math.min(hourlyCap, Math.round(hourlyCap * rand())) : Math.round(rand() * 10);
    const remaining = TOTAL - rules.length;
    const enabled = !(disabled < DISABLED_TOTAL && rand() < (DISABLED_TOTAL - disabled) / remaining + 0.05);
    if (!enabled) disabled++;
    const offer = pick(offers);

    rules.push({
      id,
      tier: rand() < 0.55 ? "T1" : rand() < 0.8 ? "T2" : "T3",
      affiliate: pick(AFFILIATES),
      advertiserId: pick(ADVERTISERS).id,
      offer: offer ? `${offer} ${country}` : undefined,
      country,
      enabled,
      priority: 1 + Math.floor(rand() * 4),
      weight: pick([20, 30, 40, 50, 60, 80, 100]),
      dailyCap,
      hourlyCap,
      todayCount,
      hourCount,
      ...pick(schedules),
      timezone: COUNTRY_TZ[country],
    });
  }

  // Guarantee exactly DISABLED_TOTAL inactive rules.
  for (const r of rules) {
    if (disabled === DISABLED_TOTAL) break;
    if (disabled < DISABLED_TOTAL && r.enabled && !DESIGN_RULES.includes(r)) { r.enabled = false; disabled++; }
  }
  for (const r of [...rules].reverse()) {
    if (disabled <= DISABLED_TOTAL) break;
    if (!r.enabled && !DESIGN_RULES.includes(r)) { r.enabled = true; disabled--; }
  }
  return rules;
}
