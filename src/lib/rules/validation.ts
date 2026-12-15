import { isCountryCode } from "./countries";
import { isUuid } from "./query";
import { decodeMatrix, type Matrix } from "./schedule";
import { isTimeZone } from "./timezones";

// Validates form input before anything is sent to the CRM. Mirrors the API's
// documented field rules so most mistakes are caught here, next to the field.

export type FieldErrors = Record<string, string>;
type Source = { get(name: string): FormDataEntryValue | null; getAll(name: string): FormDataEntryValue[] };

export const MAX_BULK = 500;
const MAX_CAP = 100_000_000;
const MAX_OFFER = 100;

const text = (src: Source, name: string) => {
  const v = src.get(name);
  return typeof v === "string" ? v.trim() : "";
};

function intField(errors: FieldErrors, name: string, raw: string, min: number, max: number, label: string): number | null {
  if (!/^-?\d+$/.test(raw)) {
    errors[name] = `${label} must be a whole number.`;
    return null;
  }
  const n = Number(raw);
  if (n < min || n > max) {
    errors[name] = max === MAX_CAP ? `${label} must be ${min} or more.` : `${label} must be between ${min} and ${max}.`;
    return null;
  }
  return n;
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** "09:00:00" / "9:00" -> "09:00"; null if not a time. */
export function normalizeTime(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const m = /^(\d{1,2}):(\d{2})/.exec(v.trim());
  if (!m) return null;
  const t = `${m[1].padStart(2, "0")}:${m[2]}`;
  return TIME.test(t) ? t : null;
}

export type HoursInput =
  | { mode: "always" }
  | { mode: "daily"; start: string; end: string }
  | { mode: "weekly"; matrix: Matrix }
  | { mode: "keep" };

function parseHours(src: Source, errors: FieldErrors): HoursInput {
  const mode = text(src, "hours_mode");
  if (mode === "keep") return { mode };
  if (mode === "daily") {
    const start = text(src, "start_time");
    const end = text(src, "end_time");
    if (!TIME.test(start)) errors.start_time = "Use 24-hour HH:MM.";
    if (!TIME.test(end)) errors.end_time = "Use 24-hour HH:MM.";
    if (TIME.test(start) && start === end) errors.end_time = "End must differ from start.";
    return { mode, start, end };
  }
  if (mode === "weekly") {
    const matrix = decodeMatrix(text(src, "weekly_matrix"));
    if (!matrix) {
      errors.weekly_schedule = "The weekly schedule is invalid.";
      return { mode: "keep" };
    }
    if (!matrix.flat().some(Boolean)) errors.weekly_schedule = "Pick at least one hour, or choose 24/7.";
    return { mode, matrix };
  }
  return { mode: "always" };
}

export type RuleInput = {
  affiliate_id: string;
  advertiser_id: string;
  country_code: string;
  priority_type: "primary" | "fallback";
  priority: number;
  weight: number;
  is_active: boolean;
  set_offer_name: string | null;
  /** null on create = use the CRM default. */
  daily_cap: number | null;
  hourly_cap: number | null;
  timezone: string;
  hours: HoursInput;
};

/** Parse the rule form. On edit, affiliate/advertiser/country are not editable and daily cap is required. */
export function parseRuleForm(src: Source, mode: "create" | "edit"): { data: RuleInput; errors: FieldErrors } {
  const errors: FieldErrors = {};
  const affiliate_id = text(src, "affiliate_id");
  const advertiser_id = text(src, "advertiser_id");
  const country_code = text(src, "country_code").toUpperCase();
  if (mode === "create") {
    if (!isUuid(affiliate_id)) errors.affiliate_id = "Choose an affiliate.";
    if (!isUuid(advertiser_id)) errors.advertiser_id = "Choose an advertiser.";
    if (!isCountryCode(country_code)) errors.country_code = "Choose a country.";
  }

  const type = text(src, "priority_type");
  if (type !== "primary" && type !== "fallback") errors.priority_type = "Choose Primary or Fallback.";

  const priority = intField(errors, "priority", text(src, "priority"), 1, 10, "Priority") ?? 1;
  const weight = intField(errors, "weight", text(src, "weight"), 1, 100, "Weight") ?? 1;

  const dailyRaw = text(src, "daily_cap");
  let daily_cap: number | null = null;
  if (dailyRaw !== "" || mode === "edit") {
    daily_cap = dailyRaw === "" ? null : intField(errors, "daily_cap", dailyRaw, 0, MAX_CAP, "Daily cap");
    if (dailyRaw === "") errors.daily_cap = "Daily cap is required.";
  }
  const hourlyRaw = text(src, "hourly_cap");
  const hourly_cap = hourlyRaw === "" ? null : intField(errors, "hourly_cap", hourlyRaw, 0, MAX_CAP, "Hourly cap");

  const offer = text(src, "set_offer_name");
  if (offer.length > MAX_OFFER) errors.set_offer_name = `At most ${MAX_OFFER} characters.`;

  const timezone = text(src, "timezone") || "UTC";
  if (!isTimeZone(timezone)) errors.timezone = "Choose a valid time zone.";

  return {
    data: {
      affiliate_id,
      advertiser_id,
      country_code,
      priority_type: type === "fallback" ? "fallback" : "primary",
      priority,
      weight,
      is_active: src.get("is_active") === "on",
      set_offer_name: offer || null,
      daily_cap,
      hourly_cap,
      timezone,
      hours: parseHours(src, errors),
    },
    errors,
  };
}

function uuids(src: Source, name: string): string[] {
  return [...new Set(src.getAll(name).filter((v): v is string => typeof v === "string" && isUuid(v)).map((v) => v.toLowerCase()))];
}

export type BulkCreateInput = {
  affiliate_ids: string[];
  advertiser_ids: string[];
  country_codes: string[];
  settings: Record<string, unknown>;
};

/** Add Rules: affiliates x countries x advertisers with shared settings. */
export function parseBulkCreate(src: Source): { data: BulkCreateInput; errors: FieldErrors } {
  const errors: FieldErrors = {};
  const affiliate_ids = uuids(src, "affiliate_ids");
  const advertiser_ids = uuids(src, "advertiser_ids");
  const country_codes = [
    ...new Set(src.getAll("country_codes").filter((v): v is string => typeof v === "string").map((v) => v.trim().toUpperCase())),
  ];
  if (!affiliate_ids.length) errors.affiliate_ids = "Choose at least one affiliate.";
  if (!advertiser_ids.length) errors.advertiser_ids = "Choose at least one advertiser.";
  if (!country_codes.length) errors.country_codes = "Choose at least one country.";
  else if (!country_codes.every(isCountryCode)) errors.country_codes = "Unknown country code.";
  const combos = affiliate_ids.length * advertiser_ids.length * country_codes.length;
  if (combos > MAX_BULK) errors._form = `That's ${combos} rules; the CRM allows ${MAX_BULK} per request.`;

  const { data: rule, errors: ruleErrors } = parseRuleForm(src, "create");
  for (const k of ["priority_type", "priority", "weight", "daily_cap", "hourly_cap", "set_offer_name"]) {
    if (ruleErrors[k]) errors[k] = ruleErrors[k];
  }
  const settings: Record<string, unknown> = {
    priority_type: rule.priority_type,
    priority: rule.priority,
    weight: rule.weight,
    hourly_cap: rule.hourly_cap,
    is_active: rule.is_active,
    set_offer_name: rule.set_offer_name,
  };
  if (rule.daily_cap !== null) settings.daily_cap = rule.daily_cap;
  return { data: { affiliate_ids, advertiser_ids, country_codes, settings }, errors };
}

/** Bulk edit: blank / "keep" means unchanged. */
export function parseBulkEdit(src: Source): { ids: string[]; updates: Record<string, unknown>; errors: FieldErrors } {
  const errors: FieldErrors = {};
  const ids = uuids(src, "ids");
  if (!ids.length) errors._form = "Select at least one rule.";
  if (ids.length > MAX_BULK) errors._form = `Select at most ${MAX_BULK} rules.`;
  const updates: Record<string, unknown> = {};

  const active = text(src, "is_active");
  if (active === "on" || active === "off") updates.is_active = active === "on";
  const type = text(src, "priority_type");
  if (type === "primary" || type === "fallback") updates.priority_type = type;
  const p = text(src, "priority");
  if (p) updates.priority = intField(errors, "priority", p, 1, 10, "Priority");
  const w = text(src, "weight");
  if (w) updates.weight = intField(errors, "weight", w, 1, 100, "Weight");
  const d = text(src, "daily_cap");
  if (d) updates.daily_cap = intField(errors, "daily_cap", d, 0, MAX_CAP, "Daily cap");
  const hMode = text(src, "hourly_mode");
  if (hMode === "none") updates.hourly_cap = null;
  if (hMode === "set") updates.hourly_cap = intField(errors, "hourly_cap", text(src, "hourly_cap"), 0, MAX_CAP, "Hourly cap");

  if (!Object.keys(updates).length && !errors._form) errors._form = "Change at least one setting.";
  return { ids, updates, errors };
}

export function parseIds(src: Source): { ids: string[]; errors: FieldErrors } {
  const ids = uuids(src, "ids");
  const errors: FieldErrors = {};
  if (!ids.length) errors._form = "Select at least one rule.";
  if (ids.length > MAX_BULK) errors._form = `Select at most ${MAX_BULK} rules.`;
  return { ids, errors };
}

export type CountryCapInput = {
  country_code: string;
  daily_cap: number | null;
  hourly_cap: number | null;
  timezone: string;
  is_active: boolean;
};

/** Country caps editor sends its rows as JSON in one field. */
export function parseCountryCaps(src: Source): { caps: CountryCapInput[]; errors: FieldErrors } {
  const errors: FieldErrors = {};
  let rows: unknown;
  try {
    rows = JSON.parse(text(src, "caps") || "[]");
  } catch {
    rows = null;
  }
  if (!Array.isArray(rows) || rows.length > 300) return { caps: [], errors: { _form: "Invalid caps." } };
  const caps: CountryCapInput[] = [];
  const seen = new Set<string>();
  rows.forEach((r, i) => {
    const row = (typeof r === "object" && r !== null ? r : {}) as Record<string, unknown>;
    const code = String(row.country_code ?? "").toUpperCase();
    const capOf = (k: "daily_cap" | "hourly_cap") => {
      const v = row[k];
      if (v === null || v === "" || v === undefined) return null;
      const n = typeof v === "number" ? v : Number(String(v).trim());
      if (!Number.isInteger(n) || n < 0 || n > MAX_CAP) {
        errors[`${i}.${k}`] = "Whole number, 0 or more.";
        return null;
      }
      return n;
    };
    if (!isCountryCode(code)) errors[`${i}.country_code`] = "Choose a country.";
    else if (seen.has(code)) errors[`${i}.country_code`] = "Listed twice.";
    seen.add(code);
    const timezone = typeof row.timezone === "string" && row.timezone ? row.timezone : "UTC";
    if (!isTimeZone(timezone)) errors[`${i}.timezone`] = "Invalid time zone.";
    caps.push({ country_code: code, daily_cap: capOf("daily_cap"), hourly_cap: capOf("hourly_cap"), timezone, is_active: row.is_active !== false });
  });
  return { caps, errors };
}

/** Advertiser working hours: 24/7 (null) or a weekly matrix. */
export function parseWorkingHours(src: Source): { matrix: Matrix | null; timezone: string; errors: FieldErrors } {
  const errors: FieldErrors = {};
  const timezone = text(src, "timezone") || "UTC";
  if (!isTimeZone(timezone)) errors.timezone = "Choose a valid time zone.";
  if (text(src, "hours_mode") !== "weekly") return { matrix: null, timezone, errors };
  const matrix = decodeMatrix(text(src, "weekly_matrix"));
  if (!matrix) errors.weekly_schedule = "The weekly schedule is invalid.";
  else if (!matrix.flat().some(Boolean)) errors.weekly_schedule = "Pick at least one hour, or choose 24/7.";
  return { matrix, timezone, errors };
}
