import { describe, expect, it } from "vitest";
import { getRuleStatus, progressTone } from "./status";
import type { RuleView } from "./types";

// 2026-12-14 is a Monday.
const utc = (iso: string) => Date.parse(iso);

const base: Pick<
  RuleView,
  "enabled" | "advertiserPaused" | "schedule" | "dailyCap" | "hourlyCap" | "todayCount" | "hourCount"
> = {
  enabled: true,
  advertiserPaused: false,
  dailyCap: 100,
  hourlyCap: 12,
  todayCount: 86,
  hourCount: 9,
  schedule: { days: [1, 2, 3, 4, 5], startHour: 8, endHour: 20, timezone: "Europe/Berlin" },
};

describe("getRuleStatus", () => {
  it("is eligible inside the window, with time left until it closes", () => {
    // 14:48 UTC = 15:48 Berlin (UTC+1 in December) → 4h 12m until 20:00
    expect(getRuleStatus(base, utc("2026-12-14T14:48:00Z"))).toEqual({ kind: "eligible", minutesLeft: 252 });
  });

  it("uses the rule's own timezone", () => {
    const sameInstant = utc("2026-12-14T19:30:00Z"); // 20:30 Berlin, 19:30 London
    expect(getRuleStatus(base, sameInstant).kind).toBe("outside");
    const london = { ...base, schedule: { ...base.schedule, timezone: "Europe/London" } };
    expect(getRuleStatus(london, sameInstant)).toEqual({ kind: "eligible", minutesLeft: 30 });
  });

  it("treats the window end as exclusive", () => {
    expect(getRuleStatus(base, utc("2026-12-14T19:00:00Z")).kind).toBe("outside"); // 20:00 Berlin
    expect(getRuleStatus(base, utc("2026-12-14T07:00:00Z")).kind).toBe("eligible"); // 08:00 Berlin
  });

  it("reports when it opens later today", () => {
    // 05:55 Berlin → opens 08:00 in 2h 05m
    expect(getRuleStatus(base, utc("2026-12-14T04:55:00Z"))).toEqual({
      kind: "outside",
      opensLabel: "08:00",
      opensInMinutes: 125,
    });
  });

  it("rolls over to the next scheduled day, naming it when it's not tomorrow", () => {
    // Friday 21:00 Berlin → next Monday 08:00 = 3 + 24 + 24 + 8 hours
    expect(getRuleStatus(base, utc("2026-12-18T20:00:00Z"))).toEqual({
      kind: "outside",
      opensLabel: "Mon 08:00",
      opensInMinutes: (3 + 48 + 8) * 60,
    });
    // Monday 21:00 Berlin → Tuesday 08:00, shown without a day name
    expect(getRuleStatus(base, utc("2026-12-14T20:00:00Z"))).toMatchObject({ opensLabel: "08:00", opensInMinutes: 11 * 60 });
  });

  it("handles a rule with no scheduled days", () => {
    const none = { ...base, schedule: { ...base.schedule, days: [] } };
    expect(getRuleStatus(none, utc("2026-12-14T12:00:00Z"))).toEqual({
      kind: "outside",
      opensLabel: null,
      opensInMinutes: null,
    });
  });

  it("flags the daily cap first, resetting at local midnight", () => {
    const capped = { ...base, todayCount: 100, hourCount: 12 };
    expect(getRuleStatus(capped, utc("2026-12-14T12:00:00Z"))).toEqual({
      kind: "capped",
      scope: "daily",
      count: 100,
      cap: 100,
      resetsAt: "00:00",
    });
  });

  it("flags the hourly cap, resetting at the next local hour", () => {
    const hourly = { ...base, hourCount: 12 };
    // 13:20 UTC = 14:20 Berlin → resets 15:00
    expect(getRuleStatus(hourly, utc("2026-12-14T13:20:00Z"))).toMatchObject({
      kind: "capped",
      scope: "hourly",
      resetsAt: "15:00",
    });
  });

  it("applies precedence: off > paused > outside hours > capped", () => {
    const now = utc("2026-12-14T12:00:00Z");
    expect(getRuleStatus({ ...base, enabled: false, advertiserPaused: true }, now).kind).toBe("off");
    expect(getRuleStatus({ ...base, advertiserPaused: true, todayCount: 100 }, now).kind).toBe("paused");
    expect(getRuleStatus({ ...base, todayCount: 100 }, utc("2026-12-14T22:00:00Z")).kind).toBe("outside");
  });
});

describe("progressTone", () => {
  it("is normal below 80%, warning from 80%, capped at the cap", () => {
    expect(progressTone(79, 100)).toBe("normal");
    expect(progressTone(80, 100)).toBe("warning");
    expect(progressTone(86, 100)).toBe("warning");
    expect(progressTone(120, 120)).toBe("capped");
    expect(progressTone(0, 0)).toBe("capped");
  });
});
