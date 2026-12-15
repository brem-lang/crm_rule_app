export type PriorityType = "primary" | "fallback";

export type Party = { id: string; name: string; active: boolean };
export type Advertiser = Party & { paused: boolean };

/** Status computed by the CRM (same code as its Distribution Rules page). */
export type StatusKind = "eligible" | "rule_off" | "advertiser_inactive" | "paused" | "hours" | "cap" | "unknown";
export type RuleStatus = { kind: StatusKind; label: string; reason: string };

/**
 * Hours left / opens in. Rule and advertiser hours combined.
 * open/closed flip at changesAt (ms since epoch); always = 24/7; never = no hours.
 */
export type RuleWindow = {
  state: "open" | "closed" | "always" | "never" | "unknown";
  changesAt: number | null;
  timezone: string;
};

export type CountryCap = {
  country: string; // "*" = the affiliate's default cap
  dailyUsed: number;
  dailyCap: number | null;
  hourlyUsed: number;
  hourlyCap: number | null;
  timezone: string;
};

export type RuleCaps = {
  dailyUsed: number;
  dailyCap: number;
  hourlyUsed: number;
  hourlyCap: number | null;
  failedToday: number;
  affiliateCountry: CountryCap | null;
  advertiserCountry: CountryCap | null;
};

export type Rotation = { position: number; groupSize: number; isNext: boolean; label: string };

/** A distribution rule as the UI uses it (mapped from the CRM API). */
export type RuleView = {
  id: string;
  priorityType: PriorityType;
  affiliate: Party;
  advertiser: Advertiser;
  offer: string | null;
  country: string; // ISO 3166-1 alpha-2
  countryRestricted: boolean;
  enabled: boolean;
  priority: number;
  weight: number;
  status: RuleStatus;
  /** Working-hours summaries, e.g. "Mon-Fri 08:00–20:00" or "24/7"; null = none set. */
  hours: { rule: string | null; advertiser: string | null };
  window: RuleWindow;
  caps: RuleCaps;
  rotation: Rotation | null;
  /** The rule's own schedule as stored: HH:MM times and the CRM's weekly JSON (raw). */
  schedule: { startTime: string | null; endTime: string | null; weekly: unknown };
  timezone: string;
  createdAt: string;
  updatedAt: string;
};

export type RoutingWarning = {
  key: string;
  affiliate: string;
  country: string;
  severity: "fallback" | "rejected";
  fallbackAdvertisers: string[];
  reasons: string[];
};

export type RotationMember = {
  ruleId: string;
  advertiser: string;
  position: number;
  isNext: boolean;
  sent: number;
  pending: number;
  failed: number;
  lastServedAt: string | null;
};

export type RotationGroup = {
  title: string;
  countingSince: string | null;
  members: RotationMember[];
};

export type AdvertiserCountryCaps = {
  advertiser: Party;
  caps: { country: string; dailyCap: number | null; hourlyCap: number | null; timezone: string; active: boolean }[];
};

export type AdvertiserWorkingHours = {
  advertiser: Party;
  hasSettings: boolean;
  summary: string | null;
  /** Raw CRM weekly JSON (null = 24/7). */
  weekly: unknown;
  timezone: string;
  paused: boolean;
};
