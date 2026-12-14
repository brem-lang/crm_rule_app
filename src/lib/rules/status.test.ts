import { describe, expect, it } from "vitest";
import { describeWindow, hoursSummary, nextWindowChange, progressTone, showsProgress } from "./status";
import type { RuleWindow } from "./types";

const at = (iso: string) => Date.parse(iso);
const win = (state: RuleWindow["state"], changesAt: string | null, timezone = "UTC"): RuleWindow => ({
  state,
  changesAt: changesAt ? at(changesAt) : null,
  timezone,
});

describe("describeWindow", () => {
  it("counts down to closing while open", () => {
    expect(describeWindow(win("open", "2026-12-14T20:00:00Z"), at("2026-12-14T15:48:00Z"))).toEqual({ kind: "open", minutesLeft: 252 });
  });

  it("shows when a closed window opens, in the window's timezone", () => {
    // 08:00 UTC = 09:00 Berlin
    expect(describeWindow(win("closed", "2026-12-15T08:00:00Z", "Europe/Berlin"), at("2026-12-15T04:55:00Z"))).toEqual({
      kind: "closed",
      opensAt: "09:00",
      opensInMinutes: 185,
    });
  });

  it("never goes negative once the change time has passed", () => {
    expect(describeWindow(win("open", "2026-12-14T20:00:00Z"), at("2026-12-14T20:05:00Z"))).toEqual({ kind: "open", minutesLeft: 0 });
  });

  it("passes through always / never / unknown", () => {
    expect(describeWindow(win("always", null), 0)).toEqual({ kind: "always" });
    expect(describeWindow(win("never", null), 0)).toEqual({ kind: "never" });
    expect(describeWindow(win("unknown", null), 0)).toEqual({ kind: "unknown" });
    expect(describeWindow(win("open", null), 0)).toEqual({ kind: "always" });
  });
});

describe("hoursSummary", () => {
  it("prefers the rule's own hours, then the advertiser's", () => {
    expect(hoursSummary({ hours: { rule: "Mon-Fri 08:00–20:00", advertiser: "24/7" } })).toBe("Mon-Fri 08:00–20:00");
    expect(hoursSummary({ hours: { rule: "24/7", advertiser: "Mon-Fri 09:00–17:00" } })).toBe("Mon-Fri 09:00–17:00");
    expect(hoursSummary({ hours: { rule: "24/7", advertiser: null } })).toBe("24/7");
    expect(hoursSummary({ hours: { rule: null, advertiser: null } })).toBe("24/7");
  });
});

describe("nextWindowChange", () => {
  it("finds the earliest future open/closed flip", () => {
    const now = at("2026-12-14T12:00:00Z");
    expect(
      nextWindowChange(
        [
          { window: win("always", null) },
          { window: win("open", "2026-12-14T20:00:00Z") },
          { window: win("closed", "2026-12-14T13:00:00Z") },
          { window: win("open", "2026-12-14T11:00:00Z") }, // already passed
        ],
        now,
      ),
    ).toBe(at("2026-12-14T13:00:00Z"));
    expect(nextWindowChange([{ window: win("always", null) }], now)).toBeNull();
  });
});

describe("progress", () => {
  it("colours by share of the cap", () => {
    expect(progressTone(79, 100)).toBe("normal");
    expect(progressTone(80, 100)).toBe("warning");
    expect(progressTone(120, 120)).toBe("capped");
    expect(progressTone(5, null)).toBe("normal");
  });

  it("shows the bar for eligible and capped rules only", () => {
    expect(showsProgress("eligible")).toBe(true);
    expect(showsProgress("cap")).toBe(true);
    expect(showsProgress("hours")).toBe(false);
    expect(showsProgress("paused")).toBe(false);
  });
});
