import { describe, expect, it } from "vitest";
import { PAGE_SIZE, activeFilterCount, hrefFor, parseRuleQuery } from "./query";

describe("parseRuleQuery", () => {
  it("defaults safely", () => {
    expect(parseRuleQuery({})).toEqual({
      q: "", tab: "all", limit: PAGE_SIZE, affiliate: [], country: [], advertiser: [], tier: [],
    });
  });

  it("rejects bad values and bounds sizes", () => {
    const q = parseRuleQuery({
      tab: "<script>",
      limit: "999999",
      q: "x".repeat(500),
      country: ["de", "gb", "de", ""],
      affiliate: Array.from({ length: 50 }, (_, i) => `a${i}`),
    });
    expect(q.tab).toBe("all");
    expect(q.limit).toBe(500);
    expect(q.q).toHaveLength(100);
    expect(q.country).toEqual(["DE", "GB"]);
    expect(q.affiliate).toHaveLength(20);
    expect(parseRuleQuery({ limit: "-5" }).limit).toBe(PAGE_SIZE);
    expect(parseRuleQuery({ limit: "abc" }).limit).toBe(PAGE_SIZE);
  });
});

describe("hrefFor", () => {
  const query = parseRuleQuery({ affiliate: "Atlas Traffic", country: ["DE", "GB"], limit: "24" });

  it("round-trips through the URL", () => {
    const href = hrefFor(query, { limit: 24 });
    const sp = new URLSearchParams(href.split("?")[1]);
    expect(parseRuleQuery({ affiliate: sp.getAll("affiliate"), country: sp.getAll("country"), limit: sp.get("limit") ?? undefined })).toEqual(query);
  });

  it("resets paging when anything but the limit changes", () => {
    expect(hrefFor(query, { tab: "active" })).toBe("/?tab=active&affiliate=Atlas+Traffic&country=DE&country=GB");
    expect(hrefFor(parseRuleQuery({}))).toBe("/");
  });

  it("counts active filter groups", () => {
    expect(activeFilterCount(query)).toBe(2);
  });
});
