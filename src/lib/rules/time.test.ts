import { describe, expect, it } from "vitest";
import { formatClock, formatDuration, zonedMinutes } from "./time";

describe("time helpers", () => {
  it("formats durations like the design", () => {
    expect(formatDuration(252)).toBe("4h 12m");
    expect(formatDuration(185)).toBe("3h 05m");
    expect(formatDuration(45)).toBe("45m");
    expect(formatDuration(26 * 60)).toBe("1d 2h");
    expect(formatDuration(48 * 60)).toBe("2d");
  });

  it("formats clocks", () => {
    expect(formatClock(540)).toBe("09:00");
    expect(formatClock(1440)).toBe("00:00");
  });

  it("converts to a timezone's local time, falling back to UTC", () => {
    expect(zonedMinutes(Date.parse("2026-12-14T23:30:00Z"), "Australia/Sydney")).toBe(630);
    expect(zonedMinutes(Date.parse("2026-12-14T10:15:00Z"), "Not/AZone")).toBe(615);
  });
});
