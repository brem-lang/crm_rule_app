import { describe, expect, it } from "vitest";
import { PAGE_SIZE, activeFilterCount, hrefFor, parseRuleQuery } from "./query";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";

describe("parseRuleQuery", () => {
  it("defaults safely", () => {
    expect(parseRuleQuery({})).toEqual({
      q: "", tab: "all", limit: PAGE_SIZE, affiliate: [], advertiser: [], country: [], type: [],
    });
  });

  it("rejects bad values and bounds sizes", () => {
    const q = parseRuleQuery({
      tab: "<script>",
      limit: "999999",
      q: "x".repeat(500),
      country: "de,gb,DEU,<img>,de",
      affiliate: [A, B],
      advertiser: "not-a-uuid",
      type: "superuser",
    });
    expect(q.tab).toBe("all");
    expect(q.limit).toBe(300);
    expect(q.q).toHaveLength(100);
    expect(q.country).toEqual(["DE", "GB"]);
    expect(q.affiliate).toEqual([A]); // API supports one affiliate
    expect(q.advertiser).toEqual([]);
    expect(q.type).toEqual([]);
    expect(parseRuleQuery({ limit: "-5" }).limit).toBe(PAGE_SIZE);
  });
});

describe("hrefFor", () => {
  const query = parseRuleQuery({ affiliate: A, country: "DE,GB", type: "primary" });

  it("round-trips through the URL", () => {
    const sp = new URLSearchParams(hrefFor(query, { limit: 48 }).split("?")[1]);
    expect(parseRuleQuery(Object.fromEntries(sp))).toEqual({ ...query, limit: 48 });
  });

  it("resets paging when anything but the limit changes", () => {
    expect(hrefFor({ ...query, limit: 48 }, { tab: "active" })).toBe(`/?tab=active&affiliate=${A}&country=DE%2CGB&type=primary`);
    expect(hrefFor(parseRuleQuery({}))).toBe("/");
  });

  it("counts active filter groups", () => {
    expect(activeFilterCount(query)).toBe(3);
  });
});
