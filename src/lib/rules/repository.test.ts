import { describe, expect, it } from "vitest";
import { parseRuleQuery } from "./query";
import { getRuleFacets, listRules, resumeAdvertiser, setRuleEnabled } from "./repository";

describe("sample repository", () => {
  it("matches the design's totals", async () => {
    const { counts, total, items } = await listRules(parseRuleQuery({}));
    expect(counts).toEqual({ all: 64, active: 52, inactive: 12 });
    expect(total).toBe(64);
    expect(items).toHaveLength(12);
    expect(new Set((await listRules(parseRuleQuery({ limit: "500" }))).items.map((r) => r.id)).size).toBe(64);
  });

  it("filters by tab, facets and search", async () => {
    const atlas = await listRules(parseRuleQuery({ affiliate: "Atlas Traffic", country: ["DE", "GB"], limit: "500" }));
    expect(atlas.items.every((r) => r.affiliate === "Atlas Traffic" && ["DE", "GB"].includes(r.country))).toBe(true);
    expect(atlas.items.map((r) => r.id)).toEqual(expect.arrayContaining([1042, 1038, 1031, 1035, 1019]));

    const inactive = await listRules(parseRuleQuery({ tab: "inactive", limit: "500" }));
    expect(inactive.items.every((r) => !r.enabled)).toBe(true);

    expect((await listRules(parseRuleQuery({ q: "#1042" }))).items.map((r) => r.id)).toContain(1042);
    expect((await listRules(parseRuleQuery({ q: "germany", limit: "500" }))).items.every((r) => r.country === "DE")).toBe(true);
    expect((await listRules(parseRuleQuery({ affiliate: "No Such Affiliate" }))).total).toBe(0);
  });

  it("toggles rules and resumes advertisers", async () => {
    expect(await setRuleEnabled(1019, true)).toBe(true);
    expect((await listRules(parseRuleQuery({}))).counts.active).toBe(53);
    expect(await setRuleEnabled(999999, true)).toBe(false);

    expect(await resumeAdvertiser("adv-harbor")).toBe(true);
    const harbor = await listRules(parseRuleQuery({ advertiser: "Harbor Digital", limit: "500" }));
    expect(harbor.items.every((r) => !r.advertiserPaused)).toBe(true);
    expect(await resumeAdvertiser("nope")).toBe(false);
  });

  it("lists facet values for the filter panel", async () => {
    const f = await getRuleFacets();
    expect(f.affiliate).toContain("Atlas Traffic");
    expect(f.country).toEqual(expect.arrayContaining(["DE", "GB"]));
    expect(f.tier).toEqual(expect.arrayContaining(["T1", "T2"]));
  });
});
