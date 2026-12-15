import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RulesApiError, toLookups, toRotationGroup, toRuleView } from "./api";
import { parseRuleQuery } from "./query";
import { getRule, getRuleRotation, listRules } from "./repository";

// Example rule shaped like the API docs (not real data).
const apiRule = (over: Record<string, unknown> = {}) => ({
  id: "6f1c2a9e-0000-4000-8000-000000000001",
  affiliate_id: "aff-1",
  advertiser_id: "adv-1",
  affiliate: { id: "aff-1", name: "Atlas Traffic", is_active: true },
  advertiser: { id: "adv-1", name: "Northwind Media", is_active: true, paused: false },
  country_code: "de",
  country_restricted: false,
  priority: 1,
  weight: 60,
  priority_type: "primary",
  is_active: true,
  set_offer_name: "Crypto DE",
  daily_cap: 100,
  hourly_cap: 12,
  start_time: null,
  end_time: null,
  weekly_schedule: null,
  timezone: "UTC",
  created_at: "2026-12-14T10:00:00.000000+00:00",
  updated_at: "2026-12-14T11:00:00.000000+00:00",
  status: { kind: "eligible", label: "Eligible", reason: "Will receive leads" },
  working_hours: { advertiser: "Mon-Fri 08:00–20:00", rule: "24/7" },
  window: { state: "open", changes_at: "2026-12-14T20:00:00.000Z", seconds_left: 15120, timezone: "UTC" },
  caps: {
    daily_used: 86, daily_cap: 100, hourly_used: 9, hourly_cap: 12, failed_today: 2,
    affiliate_country: { country: "*", daily_used: 140, daily_cap: 500, hourly_used: 20, hourly_cap: null, timezone: "UTC" },
    advertiser_country: null,
  },
  usage: { daily: 86, hourly: 9, failed_daily: 2 },
  rotation: { group_key: "x|DE|primary|1|60", group_id: "g1", position: 1, group_size: 3, is_next: true, label: "Next lead" },
  ...over,
});

describe("toRuleView", () => {
  it("maps the documented rule object, including computed fields", () => {
    expect(toRuleView(apiRule())).toEqual({
      id: "6f1c2a9e-0000-4000-8000-000000000001",
      priorityType: "primary",
      affiliate: { id: "aff-1", name: "Atlas Traffic", active: true },
      advertiser: { id: "adv-1", name: "Northwind Media", active: true, paused: false },
      offer: "Crypto DE",
      country: "DE",
      countryRestricted: false,
      enabled: true,
      priority: 1,
      weight: 60,
      status: { kind: "eligible", label: "Eligible", reason: "Will receive leads" },
      hours: { rule: "24/7", advertiser: "Mon-Fri 08:00–20:00" },
      window: { state: "open", changesAt: Date.parse("2026-12-14T20:00:00.000Z"), timezone: "UTC" },
      caps: {
        dailyUsed: 86, dailyCap: 100, hourlyUsed: 9, hourlyCap: 12, failedToday: 2,
        affiliateCountry: { country: "*", dailyUsed: 140, dailyCap: 500, hourlyUsed: 20, hourlyCap: null, timezone: "UTC" },
        advertiserCountry: null,
      },
      rotation: { position: 1, groupSize: 3, isNext: true, label: "Next lead" },
      schedule: { startTime: null, endTime: null, weekly: null },
      timezone: "UTC",
      createdAt: "2026-12-14T10:00:00.000000+00:00",
      updatedAt: "2026-12-14T11:00:00.000000+00:00",
    });
  });

  it("maps every documented status kind and tolerates unknown ones", () => {
    for (const kind of ["eligible", "rule_off", "advertiser_inactive", "paused", "hours", "cap"]) {
      expect(toRuleView(apiRule({ status: { kind, label: "L", reason: "R" } }))?.status.kind).toBe(kind);
    }
    expect(toRuleView(apiRule({ status: { kind: "brand_new", label: "Something new" } }))?.status).toEqual({
      kind: "unknown", label: "Something new", reason: "",
    });
    expect(toRuleView(apiRule({ status: null, is_active: false }))?.status).toEqual({ kind: "rule_off", label: "Rule off", reason: "" });
  });

  it("derives changesAt from seconds_left when changes_at is missing", () => {
    const asOf = Date.parse("2026-12-14T12:00:00Z");
    const r = toRuleView(apiRule({ window: { state: "closed", changes_at: null, seconds_left: 600, timezone: "Europe/Berlin" } }), asOf);
    expect(r?.window).toEqual({ state: "closed", changesAt: asOf + 600_000, timezone: "Europe/Berlin" });
  });

  it("falls back to the first-version fields (usage, top-level caps)", () => {
    const r = toRuleView(apiRule({ caps: null, rotation: null, status: undefined, window: undefined, working_hours: undefined }));
    expect(r?.caps).toMatchObject({ dailyUsed: 86, dailyCap: 100, hourlyUsed: 9, hourlyCap: 12, failedToday: 2 });
    expect(r?.rotation).toBeNull();
    expect(r?.window.state).toBe("unknown");
    expect(r?.hours).toEqual({ rule: null, advertiser: null });
  });

  it("maps paused advertisers, restricted countries and fallback type", () => {
    const r = toRuleView(apiRule({ advertiser: { id: "adv-1", name: "X", is_active: true, paused: true }, country_restricted: true, priority_type: "fallback" }));
    expect(r).toMatchObject({ advertiser: { paused: true }, countryRestricted: true, priorityType: "fallback" });
  });

  it("drops malformed rules", () => {
    expect(toRuleView(null)).toBeNull();
    expect(toRuleView(apiRule({ id: 5 }))).toBeNull();
    expect(toRuleView(apiRule({ affiliate: null }))).toBeNull();
    expect(toRuleView(apiRule({ caps: { daily_cap: "100" }, daily_cap: "100" }))).toBeNull();
  });
});

describe("toLookups", () => {
  it("keeps only affiliates/advertisers/countries that have rules, sorted", () => {
    expect(
      toLookups({
        data: {
          affiliates: [{ id: "2", name: "Zed", is_active: true }, { id: "1", name: "Atlas", is_active: false }, { id: "3", name: "NoRules" }, { bad: 1 }],
          advertisers: [{ id: "a", name: "Adv" }],
          affiliate_ids_with_rules: ["1", "2"],
          countries_with_rules: ["gb", "DE", "XXX"],
        },
      }),
    ).toEqual({
      affiliates: [{ id: "1", name: "Atlas", active: false }, { id: "2", name: "Zed", active: true }],
      advertisers: [{ id: "a", name: "Adv", active: true }],
      countries: ["DE", "GB"],
    });
  });
});

describe("toRotationGroup", () => {
  it("maps members in turn order, and null data", () => {
    const g = toRotationGroup({
      data: {
        title: "Atlas Traffic · DE · Primary P1 / W50",
        counting_since: null,
        members: [
          { rule_id: "r2", advertiser: { name: "B" }, position: 2, is_next: false, sent: 3, pending: 0, failed: 1, last_served_at: null },
          { rule_id: "r1", advertiser: { name: "A" }, position: 1, is_next: true, sent: 40, pending: 2, failed: 1, last_served_at: "2026-12-14T10:58:00+00:00" },
        ],
      },
    });
    expect(g?.members.map((m) => [m.ruleId, m.isNext])).toEqual([["r1", true], ["r2", false]]);
    expect(toRotationGroup({ data: null })).toBeNull();
  });
});

describe("listRules (mocked API)", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    vi.stubEnv("RULES_API_URL", "https://crm.example.com/functions/v1/distribution-rules-api/");
    vi.stubEnv("RULES_API_KEY", "test-key");
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });

  const page = (rules: unknown[], next: string | null, warnings: unknown[] = []) =>
    new Response(
      JSON.stringify({ success: true, data: rules, counts: { all: 3, active: 2, inactive: 1 }, routing_warnings: warnings, next_cursor: next }),
      { status: 200 },
    );
  const warning = (key: string, severity: string) => ({
    key, affiliate_name: "Atlas Traffic", country_code: "DE", severity, fallback_advertisers: ["Bluepeak"], reasons: ["cap reached"],
  });

  it("sends the key and filters, and follows cursors up to the limit", async () => {
    fetchMock
      .mockResolvedValueOnce(page([apiRule({ id: "r1" }), apiRule({ id: "r2" })], "CUR", [warning("a|DE", "fallback")]))
      .mockResolvedValueOnce(page([apiRule({ id: "r3" })], null, [warning("a|DE", "fallback"), warning("b|GB", "rejected")]));

    const q = parseRuleQuery({ tab: "active", country: "DE,GB", affiliate: "11111111-1111-4111-8111-111111111111", q: "atlas" });
    const result = await listRules({ ...q, limit: 30 });

    expect(result.items.map((r) => r.id)).toEqual(["r1", "r2", "r3"]);
    expect(result.total).toBe(2); // counts.active for the active tab
    expect(result.warnings.map((w) => [w.key, w.severity])).toEqual([["b|GB", "rejected"], ["a|DE", "fallback"]]); // deduped, rejected first
    const [url1, init] = fetchMock.mock.calls[0];
    const u1 = new URL(url1);
    expect(u1.origin + u1.pathname).toBe("https://crm.example.com/functions/v1/distribution-rules-api");
    expect(Object.fromEntries(u1.searchParams)).toEqual({
      status: "active", limit: "30", q: "atlas", affiliate_id: "11111111-1111-4111-8111-111111111111", country: "DE,GB",
    });
    expect(init.headers["Api-Key"]).toBe("test-key");
    expect(init.method).toBe("GET");
    expect(new URL(fetchMock.mock.calls[1][0]).searchParams.get("cursor")).toBe("CUR");
    expect(new URL(fetchMock.mock.calls[1][0]).searchParams.get("limit")).toBe("28");
  });

  it("raises a safe error on API failure", async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ success: false, message: "Invalid key" }), { status: 401 }));
    const err = await listRules(parseRuleQuery({})).catch((e) => e);
    expect(err).toBeInstanceOf(RulesApiError);
    expect(err.status).toBe(401);
    expect(err.message).not.toContain("test-key");
  });

  it("refuses to run without configuration or over plain http", async () => {
    vi.stubEnv("RULES_API_KEY", "");
    await expect(listRules(parseRuleQuery({}))).rejects.toThrow(/not set/);
    vi.stubEnv("RULES_API_KEY", "k");
    vi.stubEnv("RULES_API_URL", "http://crm.example.com/x");
    await expect(listRules(parseRuleQuery({}))).rejects.toThrow(/https/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("gets one rule by id, and returns null for 404 or a bad id", async () => {
    const id = "6f1c2a9e-0000-4000-8000-000000000001";
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ success: true, data: apiRule({ id }) }), { status: 200 }));
    expect((await getRule(id))?.rule.id).toBe(id);
    expect(new URL(fetchMock.mock.calls[0][0]).pathname).toBe(`/functions/v1/distribution-rules-api/${id}`);

    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ success: false, message: "Not found" }), { status: 404 }));
    expect(await getRule(id)).toBeNull();

    fetchMock.mockClear();
    expect(await getRule("../lookups")).toBeNull();
    expect(await getRule("1;DROP")).toBeNull();
    expect(await getRuleRotation("../bulk")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("gets a rotation group from /:id/rotation (null when not in a group)", async () => {
    const id = "6f1c2a9e-0000-4000-8000-000000000001";
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ success: true, data: { title: "G", members: [] } }), { status: 200 }));
    expect((await getRuleRotation(id))?.title).toBe("G");
    expect(new URL(fetchMock.mock.calls[0][0]).pathname).toBe(`/functions/v1/distribution-rules-api/${id}/rotation`);
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ success: true, data: null }), { status: 200 }));
    expect(await getRuleRotation(id)).toBeNull();
  });

  it("surfaces non-404 failures for one rule", async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ success: false }), { status: 500 }));
    await expect(getRule("6f1c2a9e-0000-4000-8000-000000000001")).rejects.toBeInstanceOf(RulesApiError);
  });
});
