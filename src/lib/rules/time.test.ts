import { describe, expect, it } from "vitest";
import { formatClock, formatDuration, formatWindow, parseClock, zonedMinutes } from "./time";

describe("time helpers", () => {
  it("formats durations like the design", () => {
    expect(formatDuration(252)).toBe("4h 12m");
    expect(formatDuration(185)).toBe("3h 05m");
    expect(formatDuration(45)).toBe("45m");
  });

  it("formats clocks and windows", () => {
    expect(formatClock(540)).toBe("09:00");
    expect(formatClock(1440)).toBe("00:00");
    expect(formatWindow(480, 1200)).toBe("08–20");
    expect(formatWindow(1320, 360)).toBe("22–06");
    expect(formatWindow(480, 0)).toBe("08–24");
    expect(formatWindow(510, 1200)).toBe("08:30–20:00");
  });

  it("parses HH:MM from the API", () => {
    expect(parseClock("08:30")).toBe(510);
    expect(parseClock("8:05")).toBe(485);
    expect(parseClock("24:00")).toBe(1440);
    expect(parseClock("08:30:00")).toBe(510);
    expect(parseClock("25:00")).toBeNull();
    expect(parseClock("24:30")).toBeNull();
    expect(parseClock("noon")).toBeNull();
  });

  it("converts to a timezone's local time, falling back to UTC", () => {
    expect(zonedMinutes(Date.parse("2026-12-14T23:30:00Z"), "Australia/Sydney")).toBe(630);
    expect(zonedMinutes(Date.parse("2026-12-14T10:15:00Z"), "Not/AZone")).toBe(615);
  });
});
