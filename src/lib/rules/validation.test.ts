import { describe, expect, it } from "vitest";
import { encodeMatrix, matrixFrom } from "./schedule";
import { parseBulkCreate, parseBulkEdit, parseCountryCaps, parseIds, parseRuleForm } from "./validation";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";

function form(fields: Record<string, string | string[]>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) for (const x of Array.isArray(v) ? v : [v]) fd.append(k, x);
  return fd;
}

const valid = {
  affiliate_id: A,
  advertiser_id: B,
  country_code: "de",
  priority_type: "primary",
  priority: "1",
  weight: "60",
  is_active: "on",
  daily_cap: "",
  hourly_cap: "12",
  set_offer_name: "  Crypto DE ",
  timezone: "Europe/Berlin",
  hours_mode: "always",
};

describe("parseRuleForm", () => {
  it("accepts a valid new rule", () => {
    const { data, errors } = parseRuleForm(form(valid), "create");
    expect(errors).toEqual({});
    expect(data).toMatchObject({ country_code: "DE", priority: 1, weight: 60, is_active: true, daily_cap: null, hourly_cap: 12, set_offer_name: "Crypto DE", hours: { mode: "always" } });
  });

  it("checks the documented ranges", () => {
    const { errors } = parseRuleForm(
      form({ ...valid, affiliate_id: "x", country_code: "XX", priority: "11", weight: "0", hourly_cap: "-1", daily_cap: "1.5", timezone: "Mars/Base", set_offer_name: "x".repeat(101), priority_type: "other" }),
      "create",
    );
    expect(Object.keys(errors).sort()).toEqual(
      ["affiliate_id", "country_code", "daily_cap", "hourly_cap", "priority", "priority_type", "set_offer_name", "timezone", "weight"].sort(),
    );
  });

  it("requires a daily cap on edit and ignores route fields", () => {
    const { errors } = parseRuleForm(form({ ...valid, affiliate_id: "", country_code: "" }), "edit");
    expect(errors).toEqual({ daily_cap: "Daily cap is required." });
  });

  it("parses daily and weekly hours", () => {
    expect(parseRuleForm(form({ ...valid, hours_mode: "daily", start_time: "22:00", end_time: "06:00" }), "create").data.hours).toEqual({
      mode: "daily",
      start: "22:00",
      end: "06:00",
    });
    expect(parseRuleForm(form({ ...valid, hours_mode: "daily", start_time: "25:00", end_time: "06:00" }), "create").errors.start_time).toBeTruthy();
    const m = matrixFrom([true, false, false, false, false, false, false], 9, 10);
    expect(parseRuleForm(form({ ...valid, hours_mode: "weekly", weekly_matrix: encodeMatrix(m) }), "create").data.hours).toEqual({ mode: "weekly", matrix: m });
    expect(parseRuleForm(form({ ...valid, hours_mode: "weekly", weekly_matrix: "0".repeat(168) }), "create").errors.weekly_schedule).toBeTruthy();
  });
});

describe("bulk", () => {
  it("builds combinations and enforces the 500 limit", () => {
    const ok = parseBulkCreate(form({ ...valid, affiliate_ids: [A, A], advertiser_ids: [B], country_codes: ["de", "AT"] }));
    expect(ok.errors).toEqual({});
    expect(ok.data).toMatchObject({ affiliate_ids: [A], advertiser_ids: [B], country_codes: ["DE", "AT"] });
    expect(ok.data.settings).not.toHaveProperty("daily_cap");

    const many = Array.from({ length: 26 }, (_, i) => `${String(i).padStart(8, "0")}-1111-4111-8111-111111111111`);
    const codes = ["DE", "AT", "FR", "IT", "ES", "PT", "GB", "IE", "NL", "BE", "PL", "CZ", "SK", "HU", "RO", "BG", "GR", "SE", "NO", "DK"];
    expect(parseBulkCreate(form({ ...valid, affiliate_ids: many, advertiser_ids: [B], country_codes: codes })).errors._form).toMatch(/520 rules/);
  });

  it("bulk edit only sends changed settings", () => {
    const r = parseBulkEdit(form({ ids: [A, "nope"], is_active: "off", priority_type: "keep", weight: "", hourly_mode: "none" }));
    expect(r.ids).toEqual([A]);
    expect(r.updates).toEqual({ is_active: false, hourly_cap: null });
    expect(parseBulkEdit(form({ ids: [A] })).errors._form).toMatch(/at least one setting/);
    expect(parseIds(form({})).errors._form).toBeTruthy();
  });
});

describe("parseCountryCaps", () => {
  it("validates rows from the JSON field", () => {
    const ok = parseCountryCaps(form({ caps: JSON.stringify([{ country_code: "de", daily_cap: "300", hourly_cap: "", timezone: "UTC", is_active: true }]) }));
    expect(ok).toEqual({ caps: [{ country_code: "DE", daily_cap: 300, hourly_cap: null, timezone: "UTC", is_active: true }], errors: {} });
    const bad = parseCountryCaps(form({ caps: JSON.stringify([{ country_code: "DE", daily_cap: "-3" }, { country_code: "DE" }]) }));
    expect(Object.keys(bad.errors).sort()).toEqual(["0.daily_cap", "1.country_code"]);
    expect(parseCountryCaps(form({ caps: "{oops" })).errors._form).toBeTruthy();
  });
});

describe("countries", async () => {
  const { allCountryCodes, isCountryCode } = await import("./countries");
  it("only offers current ISO codes (+XK), one per name", () => {
    const codes = allCountryCodes();
    expect(codes).toHaveLength(250);
    for (const bad of ["DD", "UK", "SU", "YU", "ZR", "EU", "UN", "ZZ", "XA"]) expect(isCountryCode(bad)).toBe(false);
    for (const ok of ["DE", "GB", "PH", "XK", "AE"]) expect(isCountryCode(ok)).toBe(true);
  });
});
