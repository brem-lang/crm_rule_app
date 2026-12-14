import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RulesApiError, toLookups, toRuleView } from "./api";
import { parseRuleQuery } from "./query";
import { getRule, listRules } from "./repository";

// Example rule shaped like the API docs (not real data).
const apiRule = (over: Record<string, unknown> = {}) => ({
  id: "6f1c2a9e-0000-4000-8000-000000000001",
  affiliate_id: "aff-1",
  advertiser_id: "adv-1",
  affiliate: { id: "aff-1", name: "Atlas Traffic", is_active: true },
  advertiser: { id: "adv-1", name: "Northwind Media", is_active: true },
  country_code: "de",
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
  timezone: "Europe/Berlin",
  usage: { daily: 86, hourly: 9, failed_daily: 2 },
  updated_at: "2026-12-14T11:00:00.000000+00:00",
  ...over,
});

describe("toRuleView", () => {
  it("maps the documented rule object", () => {
    expect(toRuleView(apiRule())).toEqual({
      id: "6f1c2a9e-0000-4000-8000-000000000001",
      priorityType: "primary",
      affiliate: { id: "aff-1", name: "Atlas Traffic", active: true },
      advertiser: { id: "adv-1", name: "Northwind Media", active: true },
      offer: "Crypto DE",
      country: "DE",
      enabled: true,
      priority: 1,
      weight: 60,
      dailyCap: 100,
      hourlyCap: 12,
      usage: { daily: 86, hourly: 9, failedDaily: 2 },
      schedule: { kind: "always", timezone: "Europe/Berlin" },
      createdAt: "",
      updatedAt: "2026-12-14T11:00:00.000000+00:00",
    });
  });

  it("maps schedules", () => {
    expect(toRuleView(apiRule({ start_time: "08:00", end_time: "20:00" }))?.schedule).toEqual({
      kind: "window", startMinutes: 480, endMinutes: 1200, timezone: "Europe/Berlin",
    });
    expect(toRuleView(apiRule({ start_time: "22:00", end_time: null }))?.schedule).toMatchObject({ startMinutes: 1320, endMinutes: 0 });
    expect(toRuleView(apiRule({ weekly_schedule: { anything: true } }))?.schedule.kind).toBe("custom");
    expect(toRuleView(apiRule({ start_time: "garbage", end_time: "20:00" }))?.schedule.kind).toBe("always");
  });

  it("handles optional and odd values", () => {
    const r = toRuleView(apiRule({ hourly_cap: null, set_offer_name: "  ", priority_type: "fallback", usage: null, timezone: null }));
    expect(r).toMatchObject({ hourlyCap: null, offer: null, priorityType: "fallback", usage: { daily: 0, hourly: 0, failedDaily: 0 } });
    expect(r?.schedule.timezone).toBe("UTC");
    expect(toRuleView(apiRule({ advertiser: { id: "adv-1", name: "X", is_active: false } }))?.advertiser.active).toBe(false);
  });

  it("drops malformed rules", () => {
    expect(toRuleView(null)).toBeNull();
    expect(toRuleView(apiRule({ id: 5 }))).toBeNull();
    expect(toRuleView(apiRule({ affiliate: null }))).toBeNull();
    expect(toRuleView(apiRule({ daily_cap: "100" }))).toBeNull();
  });
});

describe("toLookups", () => {
  it("maps and sorts parties", () => {
    expect(
      toLookups({ data: { affiliates: [{ id: "2", name: "Zed", is_active: true }, { id: "1", name: "Atlas", is_active: false }, { bad: 1 }], advertisers: null } }),
    ).toEqual({ affiliates: [{ id: "1", name: "Atlas", active: false }, { id: "2", name: "Zed", active: true }], advertisers: [] });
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

  const page = (rules: unknown[], next: string | null) =>
    new Response(JSON.stringify({ success: true, data: rules, counts: { all: 3, active: 2, inactive: 1 }, next_cursor: next }), { status: 200 });

  it("sends the key and filters, and follows cursors up to the limit", async () => {
    fetchMock
      .mockResolvedValueOnce(page([apiRule({ id: "r1" }), apiRule({ id: "r2" })], "CUR"))
      .mockResolvedValueOnce(page([apiRule({ id: "r3" })], null));

    const q = parseRuleQuery({ tab: "active", country: "DE,GB", affiliate: "11111111-1111-4111-8111-111111111111", q: "atlas" });
    const result = await listRules({ ...q, limit: 30 });

    expect(result.items.map((r) => r.id)).toEqual(["r1", "r2", "r3"]);
    expect(result.total).toBe(2); // counts.active for the active tab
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
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("surfaces non-404 failures for one rule", async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ success: false }), { status: 500 }));
    await expect(getRule("6f1c2a9e-0000-4000-8000-000000000001")).rejects.toBeInstanceOf(RulesApiError);
  });
});
