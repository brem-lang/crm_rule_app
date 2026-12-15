import { describe, expect, it } from "vitest";
import { decodeMatrix, emptyMatrix, encodeMatrix, matrixFrom, parseWeeklySchedule, summarizeMatrix, toApiSchedule } from "./schedule";

const weekdays = [true, true, true, true, true, false, false];

describe("weekly schedule", () => {
  it("parses the CRM heatmap JSON and keeps unknown fields", () => {
    const raw = { format: "heatmap", matrix: matrixFrom(weekdays, 9, 17), timezone: "Europe/Berlin", smart_pacing: false, soft_cap_pct: null };
    const s = parseWeeklySchedule(raw);
    expect(s?.timezone).toBe("Europe/Berlin");
    expect(s?.extra).toEqual({ format: "heatmap", smart_pacing: false, soft_cap_pct: null });
    expect(parseWeeklySchedule({ matrix: [[true]] })).toBeNull();
    expect(parseWeeklySchedule(null)).toBeNull();
  });

  it("writes the CRM format with derived hours and days", () => {
    const api = toApiSchedule(matrixFrom(weekdays, 9, 17), "UTC", { smart_pacing: true, from_hour: 0 });
    expect(api).toMatchObject({ format: "heatmap", timezone: "UTC", from_hour: 9, to_hour: 17, custom_days: weekdays, smart_pacing: true });
  });

  it("round-trips the compact form encoding and rejects bad input", () => {
    const m = matrixFrom(weekdays, 9, 17);
    expect(decodeMatrix(encodeMatrix(m))).toEqual(m);
    expect(decodeMatrix("01")).toBeNull();
    expect(decodeMatrix("2".repeat(168))).toBeNull();
  });

  it("summarises like the CRM", () => {
    expect(summarizeMatrix(matrixFrom(weekdays, 9, 17))).toBe("Mon-Fri 09:00–17:00");
    expect(summarizeMatrix(emptyMatrix(true))).toBe("24/7");
    expect(summarizeMatrix(emptyMatrix())).toBe("Closed");
    expect(summarizeMatrix(matrixFrom(Array(7).fill(true), 8, 20))).toBe("Every day 08:00–20:00");
    const custom = matrixFrom(weekdays, 9, 17);
    custom[0][20] = true;
    expect(summarizeMatrix(custom)).toBe("Custom hours");
  });
});
