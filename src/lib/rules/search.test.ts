import { describe, expect, it } from "vitest";
import { allCountryCodes, countryName } from "./countries";
import { searchOptions } from "./search";

const countries = allCountryCodes().map((code) => ({ value: code, label: `${countryName(code)} (${code})` }));
const values = (q: string, opts = countries) => searchOptions(opts, q, { countryCodes: true }).map((o) => o.value);

describe("country search", () => {
  it("a real 2-letter code shows only that country, any case, trimmed", () => {
    expect(values("es")).toEqual(["ES"]);
    expect(values("ph")).toEqual(["PH"]);
    expect(values("GB")).toEqual(["GB"]);
    expect(values(" Gb ")).toEqual(["GB"]);
    expect(values("in")).toEqual(["IN"]);
  });

  it("a real code that isn't in the list matches nothing", () => {
    const withRules = countries.filter((c) => ["PH", "DE"].includes(c.value));
    expect(values("es", withRules)).toEqual([]); // not Philippines via "pES"
  });

  it("2 letters that aren't a code search names", () => {
    expect(values("xy")).toEqual([]);
    expect(values("ql")).toEqual([]);
  });

  it("1 letter: names starting with it first", () => {
    const r = values("e");
    expect(r.slice(0, 3).every((c) => countryName(c).toLowerCase().startsWith("e"))).toBe(true);
    expect(r).toContain("DE"); // "Germany" contains e, later
  });

  it("3+ letters search names, prefix first, not the code suffix", () => {
    expect(values("spa")).toEqual(["ES"]);
    expect(values("germ")).toEqual(["DE"]);
    expect(values("ind")[0]).toBe("IN");
    expect(values("ind")).toContain("ID");
  });

  it("empty query returns everything", () => {
    expect(values("  ")).toHaveLength(countries.length);
  });
});

describe("plain search (affiliates, time zones)", () => {
  const opts = [
    { value: "1", label: "Atlas Traffic" },
    { value: "2", label: "Northwind", hint: "inactive" },
    { value: "3", label: "Blue Atlas" },
  ];
  it("prefix first, then contains, plus hints; 2 letters are not codes", () => {
    expect(searchOptions(opts, "atl").map((o) => o.value)).toEqual(["1", "3"]);
    expect(searchOptions(opts, "inact").map((o) => o.value)).toEqual(["2"]);
    expect(searchOptions(opts, "at").map((o) => o.value)).toEqual(["1", "3"]);
  });
});
