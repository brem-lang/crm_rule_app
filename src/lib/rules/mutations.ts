import "server-only";
import { apiSend, int, isObject, toRotationGroup, toRuleView } from "./api";
import { isUuid } from "./query";
import { getAdvertiserCountryCaps, invalidateFacets } from "./repository";
import { parseWeeklySchedule, sameMatrix, toApiSchedule } from "./schedule";
import type { RotationGroup, RuleView } from "./types";
import type { BulkCreateInput, CountryCapInput, HoursInput, RuleInput } from "./validation";
import type { Matrix } from "./schedule";

// Writes to the CRM's distribution-rules-api. Callers (server actions) must
// check the session and validate input first; ids are re-checked here.

/** Writes are off unless RULES_WRITE_ENABLED=true (a kill switch for the app). */
export function writesEnabled(): boolean {
  return process.env.RULES_WRITE_ENABLED?.trim().toLowerCase() === "true";
}

function assertId(id: string): string {
  if (!isUuid(id)) throw new Error("Invalid id.");
  return id.toLowerCase();
}

/** The rule's current schedule, as the form models it. */
export function currentHours(rule: RuleView): HoursInput & { extra?: Record<string, unknown> } {
  const weekly = parseWeeklySchedule(rule.schedule.weekly);
  if (weekly) return { mode: "weekly", matrix: weekly.matrix, extra: weekly.extra };
  if (rule.schedule.weekly) return { mode: "keep" }; // a format we can't edit
  if (rule.schedule.startTime && rule.schedule.endTime) return { mode: "daily", start: rule.schedule.startTime, end: rule.schedule.endTime };
  return { mode: "always" };
}

function hoursFields(hours: HoursInput, timezone: string, extra: Record<string, unknown> = {}): Record<string, unknown> {
  switch (hours.mode) {
    case "always":
      return { start_time: null, end_time: null, weekly_schedule: null };
    case "daily":
      return { start_time: hours.start, end_time: hours.end, weekly_schedule: null };
    case "weekly":
      return { weekly_schedule: toApiSchedule(hours.matrix, timezone, extra) };
    case "keep":
      return {};
  }
}

export async function createRule(input: RuleInput): Promise<string> {
  const body: Record<string, unknown> = {
    affiliate_id: input.affiliate_id,
    advertiser_id: input.advertiser_id,
    country_code: input.country_code,
    priority_type: input.priority_type,
    priority: input.priority,
    weight: input.weight,
    is_active: input.is_active,
    set_offer_name: input.set_offer_name,
    hourly_cap: input.hourly_cap,
    timezone: input.timezone,
    ...hoursFields(input.hours, input.timezone),
  };
  if (input.daily_cap !== null) body.daily_cap = input.daily_cap;
  const res = await apiSend("POST", "", body);
  invalidateFacets();
  const id = isObject(res.data) && typeof res.data.id === "string" ? res.data.id : null;
  if (!id) throw new Error("The CRM did not return the new rule's id.");
  return id;
}

/** Only the fields that differ from `current`. */
export function ruleChanges(current: RuleView, input: RuleInput): Record<string, unknown> {
  const changes: Record<string, unknown> = {};
  const set = (key: string, next: unknown, prev: unknown) => {
    if (next !== prev) changes[key] = next;
  };
  set("priority_type", input.priority_type, current.priorityType);
  set("priority", input.priority, current.priority);
  set("weight", input.weight, current.weight);
  set("is_active", input.is_active, current.enabled);
  set("set_offer_name", input.set_offer_name, current.offer);
  if (input.daily_cap !== null) set("daily_cap", input.daily_cap, current.caps.dailyCap);
  set("hourly_cap", input.hourly_cap, current.caps.hourlyCap);
  set("timezone", input.timezone, current.timezone);

  const before = currentHours(current);
  const next = input.hours;
  const tzChanged = input.timezone !== current.timezone;
  let hoursChanged: boolean;
  if (next.mode === "keep") hoursChanged = false;
  else if (next.mode !== before.mode) hoursChanged = true;
  else if (next.mode === "daily" && before.mode === "daily") hoursChanged = next.start !== before.start || next.end !== before.end;
  else if (next.mode === "weekly" && before.mode === "weekly") hoursChanged = tzChanged || !sameMatrix(next.matrix, before.matrix);
  else hoursChanged = false;
  if (hoursChanged) Object.assign(changes, hoursFields(next, input.timezone, before.extra));
  return changes;
}

export async function updateRule(id: string, changes: Record<string, unknown>, expectedUpdatedAt: string | null): Promise<void> {
  const body = { ...changes, ...(expectedUpdatedAt ? { expected_updated_at: expectedUpdatedAt } : {}) };
  await apiSend("PATCH", `/${assertId(id)}`, body);
}

export async function setRuleActive(id: string, active: boolean): Promise<RuleView | null> {
  const res = await apiSend("PATCH", `/${assertId(id)}`, { is_active: active });
  return toRuleView(res.data);
}

export async function deleteRule(id: string, expectedUpdatedAt: string | null): Promise<void> {
  const params = new URLSearchParams();
  if (expectedUpdatedAt) params.set("expected_updated_at", expectedUpdatedAt);
  await apiSend("DELETE", `/${assertId(id)}`, undefined, params);
  invalidateFacets();
}

export async function bulkCreate(input: BulkCreateInput): Promise<{ created: number; skipped: number; message: string | null }> {
  const res = await apiSend("POST", "/bulk", {
    affiliate_ids: input.affiliate_ids,
    country_codes: input.country_codes,
    advertiser_ids: input.advertiser_ids,
    ...input.settings,
  });
  invalidateFacets();
  const d = isObject(res.data) ? res.data : {};
  return { created: int(d.created_count) ?? 0, skipped: int(d.skipped_count) ?? 0, message: typeof res.message === "string" ? res.message : null };
}

export async function bulkUpdate(ids: string[], updates: Record<string, unknown>): Promise<{ updated: number; notFound: number }> {
  const res = await apiSend("PATCH", "/bulk", { ids: ids.map(assertId), updates });
  const d = isObject(res.data) ? res.data : {};
  return { updated: int(d.updated_count) ?? 0, notFound: Array.isArray(d.not_found) ? d.not_found.length : 0 };
}

export async function bulkDelete(ids: string[]): Promise<{ deleted: number; notFound: number }> {
  const res = await apiSend("POST", "/bulk-delete", { ids: ids.map(assertId) });
  invalidateFacets();
  const d = isObject(res.data) ? res.data : {};
  return { deleted: int(d.deleted_count) ?? 0, notFound: Array.isArray(d.not_found) ? d.not_found.length : 0 };
}

export async function resetRotation(ruleId: string): Promise<RotationGroup | null> {
  return toRotationGroup(await apiSend("POST", `/${assertId(ruleId)}/rotation/reset`));
}

export async function setAdvertiserDistribution(advertiserId: string, active: boolean): Promise<void> {
  await apiSend("PATCH", `/advertisers/${assertId(advertiserId)}/distribution`, { is_active: active });
}

/** Saves the given rows and removes countries that were dropped from the list. */
export async function saveCountryCaps(advertiserId: string, caps: CountryCapInput[]): Promise<void> {
  const id = assertId(advertiserId);
  const current = await getAdvertiserCountryCaps(id);
  const keep = new Set(caps.map((c) => c.country_code));
  const removed_countries = (current?.caps ?? []).map((c) => c.country).filter((c) => !keep.has(c));
  await apiSend("PUT", `/advertisers/${id}/country-caps`, { caps, removed_countries });
}

/** null matrix = 24/7. Keeps CRM-only fields of the existing schedule. */
export async function saveWorkingHours(advertiserId: string, matrix: Matrix | null, timezone: string, existing: unknown): Promise<void> {
  const extra = parseWeeklySchedule(existing)?.extra ?? {};
  await apiSend("PUT", `/advertisers/${assertId(advertiserId)}/working-hours`, {
    weekly_schedule: matrix ? toApiSchedule(matrix, timezone, extra) : null,
  });
}
