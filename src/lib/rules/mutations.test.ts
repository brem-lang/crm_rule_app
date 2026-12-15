import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RulesApiError, apiSend, toRuleView } from "./api";
import { bulkDelete, createRule, deleteRule, ruleChanges, saveCountryCaps, updateRule } from "./mutations";
import { matrixFrom } from "./schedule";
import type { RuleInput } from "./validation";

const ID = "6f1c2a9e-0000-4000-8000-000000000001";
const ADV = "22222222-2222-4222-8222-222222222222";
const ok = (data: unknown = {}, status = 200) => new Response(JSON.stringify({ success: true, data }), { status });

const rule = toRuleView({
  id: ID,
  affiliate: { id: "a", name: "Atlas" },
  advertiser: { id: ADV, name: "Northwind" },
  country_code: "DE",
  priority: 1,
  weight: 60,
  priority_type: "primary",
  is_active: true,
  set_offer_name: null,
  daily_cap: 100,
  hourly_cap: null,
  timezone: "UTC",
  start_time: null,
  end_time: null,
  weekly_schedule: null,
  updated_at: "2026-12-14T11:00:00+00:00",
})!;

const input = (over: Partial<RuleInput> = {}): RuleInput => ({
  affiliate_id: "",
  advertiser_id: "",
  country_code: "",
  priority_type: "primary",
  priority: 1,
  weight: 60,
  is_active: true,
  set_offer_name: null,
  daily_cap: 100,
  hourly_cap: null,
  timezone: "UTC",
  hours: { mode: "always" },
  ...over,
});

describe("ruleChanges", () => {
  it("is empty when nothing changed", () => {
    expect(ruleChanges(rule, input())).toEqual({});
  });

  it("only includes changed fields", () => {
    expect(ruleChanges(rule, input({ weight: 50, hourly_cap: 10, is_active: false }))).toEqual({ weight: 50, hourly_cap: 10, is_active: false });
  });

  it("sends schedule fields when hours change", () => {
    expect(ruleChanges(rule, input({ hours: { mode: "daily", start: "08:00", end: "20:00" } }))).toEqual({
      start_time: "08:00",
      end_time: "20:00",
      weekly_schedule: null,
    });
    const weekly = ruleChanges(rule, input({ hours: { mode: "weekly", matrix: matrixFrom([true, true, true, true, true, false, false], 9, 17) } }));
    expect(weekly.weekly_schedule).toMatchObject({ format: "heatmap", from_hour: 9, to_hour: 17 });
  });

  it("keeps a schedule format it can't edit", () => {
    const odd = { ...rule, schedule: { startTime: null, endTime: null, weekly: { format: "other" } } };
    expect(ruleChanges(odd, input({ hours: { mode: "keep" } }))).toEqual({});
  });
});

describe("writes (mocked API)", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    vi.stubEnv("RULES_API_URL", "https://crm.example.com/functions/v1/distribution-rules-api");
    vi.stubEnv("RULES_API_KEY", "test-key");
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });
  const call = (i = 0) => {
    const [url, init] = fetchMock.mock.calls[i];
    return { url: new URL(url), method: init.method, body: init.body ? JSON.parse(init.body) : undefined, headers: init.headers };
  };

  it("creates with POST / and returns the new id; omits a blank daily cap", async () => {
    fetchMock.mockResolvedValueOnce(ok({ id: ID }, 201));
    const id = await createRule(input({ affiliate_id: "a", advertiser_id: ADV, country_code: "DE", daily_cap: null }));
    expect(id).toBe(ID);
    const c = call();
    expect(c.method).toBe("POST");
    expect(c.url.pathname).toBe("/functions/v1/distribution-rules-api");
    expect(c.headers).toMatchObject({ "Api-Key": "test-key", "Content-Type": "application/json" });
    expect(c.body).not.toHaveProperty("daily_cap");
  });

  it("updates with PATCH and expected_updated_at", async () => {
    fetchMock.mockResolvedValueOnce(ok({ id: ID }));
    await updateRule(ID, { weight: 5 }, "2026-12-14T11:00:00+00:00");
    expect(call()).toMatchObject({ method: "PATCH", body: { weight: 5, expected_updated_at: "2026-12-14T11:00:00+00:00" } });
  });

  it("deletes with the version in the query string", async () => {
    fetchMock.mockResolvedValueOnce(ok({ id: ID }));
    await deleteRule(ID, "2026-12-14T11:00:00.000000+00:00");
    const c = call();
    expect(c.method).toBe("DELETE");
    expect(c.url.searchParams.get("expected_updated_at")).toBe("2026-12-14T11:00:00.000000+00:00");
    expect(c.url.search).toContain("%2B00"); // "+" encoded
  });

  it("surfaces the CRM's 409 and 422 details", async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ success: false, message: "Rule changed", errors: {} }), { status: 409 }));
    const err = await updateRule(ID, { weight: 5 }, null).catch((e) => e);
    expect(err).toBeInstanceOf(RulesApiError);
    expect(err.status).toBe(409);
    expect(err.detail.message).toBe("Rule changed");
    expect(err.message).not.toContain("crm.example.com");

    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ success: false, message: "Validation failed", errors: { weight: "1–100" } }), { status: 422 }));
    const e2 = await updateRule(ID, { weight: 500 }, null).catch((e) => e);
    expect(e2.detail.fields).toEqual({ weight: "1–100" });
  });

  it("bulk delete posts ids and rejects bad ones before calling", async () => {
    fetchMock.mockResolvedValueOnce(ok({ deleted_count: 1, not_found: [] }));
    expect(await bulkDelete([ID])).toEqual({ deleted: 1, notFound: 0 });
    expect(call()).toMatchObject({ method: "POST", body: { ids: [ID] } });
    await expect(bulkDelete(["../x"])).rejects.toThrow();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("country caps: saves rows and removes dropped countries", async () => {
    fetchMock
      .mockResolvedValueOnce(ok({ advertiser: { id: ADV, name: "N" }, caps: [{ country_code: "DE" }, { country_code: "AT" }] }))
      .mockResolvedValueOnce(ok({}));
    await saveCountryCaps(ADV, [{ country_code: "DE", daily_cap: 300, hourly_cap: null, timezone: "UTC", is_active: true }]);
    expect(call(1)).toMatchObject({ method: "PUT", body: { removed_countries: ["AT"] } });
  });

  it("refuses undocumented routes and methods", async () => {
    await expect(apiSend("DELETE", "/bulk")).rejects.toThrow(/unexpected API route/);
    await expect(apiSend("POST", `/${ID}/rotation/leads`)).rejects.toThrow(/unexpected API route/);
    await expect(apiSend("PUT", `/${ID}`)).rejects.toThrow(/unexpected API route/);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
