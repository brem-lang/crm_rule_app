import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/session", () => ({ requireUser: vi.fn(async () => ({ username: "tester@example.com" })) }));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw Object.assign(new Error("NEXT_REDIRECT"), { url });
  }),
  unstable_rethrow: vi.fn((err: unknown) => {
    if (err instanceof Error && err.message === "NEXT_REDIRECT") throw err;
  }),
}));

const { bulkEditAction, deleteRuleAction, setRuleActiveAction } = await import("./actions");
const { requireUser } = await import("@/lib/auth/session");

const ID = "6f1c2a9e-0000-4000-8000-000000000001";

describe("rule actions", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    vi.stubEnv("RULES_API_URL", "https://crm.example.com/x");
    vi.stubEnv("RULES_API_KEY", "test-key");
    vi.stubEnv("RULES_WRITE_ENABLED", "true");
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "info").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    fetchMock.mockReset();
  });

  it("checks the session on every action", async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ success: true, data: {} })));
    await setRuleActiveAction(ID, false);
    expect(requireUser).toHaveBeenCalled();
  });

  it("does nothing when writes are turned off", async () => {
    vi.stubEnv("RULES_WRITE_ENABLED", "");
    const r = await setRuleActiveAction(ID, false);
    expect(r).toMatchObject({ status: "error", message: "Editing is turned off for this app." });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects bad input before calling the CRM", async () => {
    expect((await setRuleActiveAction("1 OR 1=1", true)).status).toBe("error");
    expect((await setRuleActiveAction(ID, "yes" as unknown as boolean)).status).toBe("error");
    const fd = new FormData();
    fd.append("ids", ID);
    expect((await bulkEditAction({ status: "idle" }, fd)).message).toMatch(/at least one setting/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("maps a 409 to a conflict and audits without the key", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ success: false, message: "Changed since" }), { status: 409 }));
    const r = await deleteRuleAction(ID, "2026-12-14T11:00:00+00:00");
    expect(r).toMatchObject({ status: "error", conflict: true, message: "Changed since" });
    const line = info.mock.calls.map((c) => String(c[0])).find((l) => l.startsWith("[audit]"));
    expect(line).toBe(`[audit] user=tester@example.com action=rule.delete target=${ID} result=HTTP 409`);
    expect(line).not.toContain("test-key");
  });

  it("redirects to the list after a delete", async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ success: true, data: { id: ID } })));
    await expect(deleteRuleAction(ID, null)).rejects.toMatchObject({ url: "/?deleted=1" });
  });

  it("warns that a write may have happened on a network error", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
    const r = await setRuleActiveAction(ID, true);
    expect(r.message).toMatch(/may or may not have been saved/);
  });
});
