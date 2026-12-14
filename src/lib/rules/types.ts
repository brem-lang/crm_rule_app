export type PriorityType = "primary" | "fallback";

/**
 * When a rule may receive leads, in its own timezone.
 * - always: no start/end time set
 * - window: daily window in minutes since midnight; end <= start crosses midnight
 * - custom: a CRM weekly schedule (format not interpreted yet)
 */
export type Schedule =
  | { kind: "always"; timezone: string }
  | { kind: "window"; startMinutes: number; endMinutes: number; timezone: string }
  | { kind: "custom"; timezone: string };

export type Party = { id: string; name: string; active: boolean };

/** A distribution rule as the UI uses it (mapped from the CRM API). */
export type RuleView = {
  id: string;
  priorityType: PriorityType;
  affiliate: Party;
  advertiser: Party;
  offer: string | null;
  country: string; // ISO 3166-1 alpha-2
  enabled: boolean;
  priority: number;
  weight: number;
  dailyCap: number;
  hourlyCap: number | null;
  usage: { daily: number; hourly: number; failedDaily: number };
  schedule: Schedule;
  /** ISO timestamps from the API ("" if missing). updatedAt is also the rule's version. */
  createdAt: string;
  updatedAt: string;
};
