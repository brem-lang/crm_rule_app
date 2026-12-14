export type Tier = "T1" | "T2" | "T3";

/** 0 = Sunday … 6 = Saturday (same as Date#getDay). */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type Schedule = {
  days: Weekday[];
  /** Window start hour, 0–23, in the rule's timezone. */
  startHour: number;
  /** Window end hour, 1–24 (exclusive), must be > startHour. */
  endHour: number;
  /** IANA timezone, e.g. "Europe/Berlin". */
  timezone: string;
};

/** A distribution rule as the UI sees it (advertiser state already joined). */
export type RuleView = {
  id: number;
  tier: Tier;
  affiliate: string;
  advertiserId: string;
  advertiser: string;
  advertiserPaused: boolean;
  offer?: string;
  country: string; // ISO 3166-1 alpha-2
  enabled: boolean;
  priority: number;
  weight: number;
  dailyCap: number;
  hourlyCap: number | null;
  todayCount: number;
  hourCount: number;
  schedule: Schedule;
};
