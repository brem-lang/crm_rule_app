import { describe, expect, it } from "vitest";
import { evaluateWindow, getRuleStatus, progressTone } from "./status";
import type { RuleView, Schedule } from "./types";

const utc = (iso: string) => Date.parse(iso);
const window = (start: string, end: string, timezone = "Europe/Berlin"): Schedule => {
  const m = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
  return { kind: "window", startMinutes: m(start), endMinutes: m(end) % 1440, timezone };
};

type Input = Parameters<typeof getRuleStatus>[0];
const base: Input = {
  enabled: true,
  advertiser: { id: "adv", name: "Northwind Media", active: true },
  affiliate: { id: "aff", name: "Atlas Traffic", active: true },
  dailyCap: 100,
  hourlyCap: 12,
  usage: { daily: 86, hourly: 9, failedDaily: 0 },
  schedule: window("08:00", "20:00"),
} satisfies Partial<RuleView>;

describe("getRuleStatus", () => {
  it("is eligible inside the window, with time left until it closes", () => {
    // 14:48 UTC = 15:48 Berlin (UTC+1 in December) → 4h 12m until 20:00
    expect(getRuleStatus(base, utc("2026-12-14T14:48:00Z"))).toEqual({ kind: "eligible", minutesLeft: 252 });
  });

  it("has no time left when the rule is always on", () => {
    const always = { ...base, schedule: { kind: "always", timezone: "UTC" } as const };
    expect(getRuleStatus(always, utc("2026-12-14T03:00:00Z"))).toEqual({ kind: "eligible", minutesLeft: null });
  });

  it("treats a custom weekly schedule as open (format not interpreted yet)", () => {
    const custom = { ...base, schedule: { kind: "custom", timezone: "UTC" } as const };
    expect(getRuleStatus(custom, utc("2026-12-14T03:00:00Z")).kind).toBe("eligible");
  });

  it("uses the rule's own timezone", () => {
    const instant = utc("2026-12-14T19:30:00Z"); // 20:30 Berlin, 19:30 London
    expect(getRuleStatus(base, instant).kind).toBe("outside");
    const london = { ...base, schedule: window("08:00", "20:00", "Europe/London") };
    expect(getRuleStatus(london, instant)).toEqual({ kind: "eligible", minutesLeft: 30 });
  });

  it("reports when it opens next, including tomorrow", () => {
    expect(getRuleStatus(base, utc("2026-12-14T04:55:00Z"))).toEqual({ kind: "outside", opensAt: "08:00", opensInMinutes: 125 });
    expect(getRuleStatus(base, utc("2026-12-14T20:00:00Z"))).toEqual({ kind: "outside", opensAt: "08:00", opensInMinutes: 660 });
  });

  it("supports half-hour windows and windows that cross midnight", () => {
    const night = { ...base, schedule: window("22:30", "06:00", "UTC") };
    expect(getRuleStatus(night, utc("2026-12-14T23:00:00Z"))).toEqual({ kind: "eligible", minutesLeft: 420 });
    expect(getRuleStatus(night, utc("2026-12-15T05:30:00Z"))).toEqual({ kind: "eligible", minutesLeft: 30 });
    expect(getRuleStatus(night, utc("2026-12-15T12:00:00Z"))).toEqual({ kind: "outside", opensAt: "22:30", opensInMinutes: 630 });
  });

  it("flags the daily cap first, then the hourly cap", () => {
    const now = utc("2026-12-14T13:20:00Z"); // 14:20 Berlin
    expect(getRuleStatus({ ...base, usage: { daily: 100, hourly: 12, failedDaily: 0 } }, now)).toEqual({
      kind: "capped", scope: "daily", count: 100, cap: 100, resetsAt: "00:00",
    });
    expect(getRuleStatus({ ...base, usage: { daily: 50, hourly: 12, failedDaily: 0 } }, now)).toMatchObject({
      kind: "capped", scope: "hourly", resetsAt: "15:00",
    });
    expect(getRuleStatus({ ...base, hourlyCap: null, usage: { daily: 50, hourly: 99, failedDaily: 0 } }, now).kind).toBe("eligible");
  });

  it("applies precedence: off > paused advertiser > inactive affiliate > outside > capped", () => {
    const now = utc("2026-12-14T12:00:00Z");
    const pausedAdv = { ...base.advertiser, active: false };
    const inactiveAff = { ...base.affiliate, active: false };
    expect(getRuleStatus({ ...base, enabled: false, advertiser: pausedAdv }, now).kind).toBe("off");
    expect(getRuleStatus({ ...base, advertiser: pausedAdv, affiliate: inactiveAff }, now)).toEqual({ kind: "paused", who: "advertiser" });
    expect(getRuleStatus({ ...base, affiliate: inactiveAff }, now)).toEqual({ kind: "paused", who: "affiliate" });
    expect(getRuleStatus({ ...base, usage: { daily: 100, hourly: 0, failedDaily: 0 } }, utc("2026-12-14T22:00:00Z")).kind).toBe("outside");
  });
});

describe("evaluateWindow", () => {
  it("treats equal start and end as a full day", () => {
    expect(evaluateWindow(600, 600, 0)).toEqual({ inside: true, minutesLeft: 1440 });
  });
});

describe("progressTone", () => {
  it("is normal below 80%, warning from 80%, capped at the cap", () => {
    expect(progressTone(79, 100)).toBe("normal");
    expect(progressTone(80, 100)).toBe("warning");
    expect(progressTone(120, 120)).toBe("capped");
    expect(progressTone(0, 0)).toBe("capped");
  });
});
