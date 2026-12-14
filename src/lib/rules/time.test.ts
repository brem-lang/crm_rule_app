import { describe, expect, it } from "vitest";
import { formatDays, formatDuration, formatHour, formatHourRange, zonedNow } from "./time";

describe("time helpers", () => {
  it("formats durations like the design", () => {
    expect(formatDuration(252)).toBe("4h 12m");
    expect(formatDuration(185)).toBe("3h 05m");
    expect(formatDuration(45)).toBe("45m");
    expect(formatDuration(26 * 60)).toBe("1d 2h");
    expect(formatDuration(48 * 60)).toBe("2d");
  });

  it("formats days", () => {
    expect(formatDays([1, 2, 3, 4, 5])).toBe("Mon–Fri");
    expect(formatDays([0, 1, 2, 3, 4, 5, 6])).toBe("Daily");
    expect(formatDays([6, 0])).toBe("Sat–Sun");
    expect(formatDays([1, 3, 5])).toBe("Mon, Wed, Fri");
    expect(formatDays([])).toBe("No days");
  });

  it("formats hours", () => {
    expect(formatHour(9)).toBe("09:00");
    expect(formatHour(24)).toBe("00:00");
    expect(formatHourRange(8, 20)).toBe("08–20");
    expect(formatHourRange(0, 24)).toBe("All day");
  });

  it("converts to a timezone's local weekday and time", () => {
    // Monday 23:30 UTC is already Tuesday 10:30 in Sydney (UTC+11 in December)
    expect(zonedNow(Date.parse("2026-12-14T23:30:00Z"), "Australia/Sydney")).toEqual({ weekday: 2, minutes: 630 });
  });

  it("falls back to UTC for an unknown timezone", () => {
    expect(zonedNow(Date.parse("2026-12-14T10:15:00Z"), "Not/AZone")).toEqual({ weekday: 1, minutes: 615 });
  });
});
