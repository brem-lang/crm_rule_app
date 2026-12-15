// The CRM's weekly schedule JSON ("heatmap"): matrix[day][hour], day 0 = Monday.
// Shared by the server (validation) and the browser (editor).

export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export type Matrix = boolean[][]; // 7 x 24

export type WeeklySchedule = {
  matrix: Matrix;
  timezone: string;
  /** Other fields the CRM stores (smart_pacing, soft_cap_pct, …), kept as-is on save. */
  extra: Record<string, unknown>;
};

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

export function emptyMatrix(value = false): Matrix {
  return Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => value));
}

/** Days x [from, to) hours -> matrix. to = 24 means midnight. */
export function matrixFrom(days: boolean[], from: number, to: number): Matrix {
  return emptyMatrix().map((row, d) => row.map((_, h) => days[d] === true && h >= from && h < to));
}

/** Parse the CRM JSON; null if it isn't the heatmap format we can edit. */
export function parseWeeklySchedule(raw: unknown): WeeklySchedule | null {
  if (!isObject(raw)) return null;
  const m = raw.matrix;
  if (!Array.isArray(m) || m.length !== 7) return null;
  if (!m.every((row) => Array.isArray(row) && row.length === 24 && row.every((c) => typeof c === "boolean"))) return null;
  const { matrix: _m, timezone, ...extra } = raw;
  void _m;
  return { matrix: m as Matrix, timezone: typeof timezone === "string" && timezone ? timezone : "UTC", extra };
}

/** Matrix -> the CRM JSON, with derived from/to hours and days. */
export function toApiSchedule(matrix: Matrix, timezone: string, extra: Record<string, unknown> = {}): Record<string, unknown> {
  const hours = matrix.flatMap((row) => row.flatMap((on, h) => (on ? [h] : [])));
  return {
    ...extra,
    format: "heatmap",
    matrix,
    timezone,
    from_hour: hours.length ? Math.min(...hours) : 0,
    to_hour: hours.length ? Math.max(...hours) + 1 : 0,
    custom_days: matrix.map((row) => row.some(Boolean)),
  };
}

/** "0101…" (168 chars, Monday 00:00 first) <-> matrix: compact form field. */
export function encodeMatrix(matrix: Matrix): string {
  return matrix.map((row) => row.map((c) => (c ? "1" : "0")).join("")).join("");
}
export function decodeMatrix(value: string): Matrix | null {
  if (!/^[01]{168}$/.test(value)) return null;
  return emptyMatrix().map((row, d) => row.map((_, h) => value[d * 24 + h] === "1"));
}

export function sameMatrix(a: Matrix, b: Matrix): boolean {
  return encodeMatrix(a) === encodeMatrix(b);
}

const pad = (h: number) => `${String(h).padStart(2, "0")}:00`;

/** Short summary: "24/7", "Mon-Fri 09:00–17:00", "Closed", "Custom hours". */
export function summarizeMatrix(matrix: Matrix): string {
  const open = matrix.flat().filter(Boolean).length;
  if (open === 0) return "Closed";
  if (open === 168) return "24/7";
  const days = matrix.map((row) => row.some(Boolean));
  const first = matrix.find((row) => row.some(Boolean))!;
  const sameRows = matrix.every((row, d) => !days[d] || row.every((c, h) => c === first[h]));
  const from = first.indexOf(true);
  const to = first.lastIndexOf(true) + 1;
  const contiguous = first.slice(from, to).every(Boolean);
  if (!sameRows || !contiguous) return "Custom hours";
  const idx = days.flatMap((on, d) => (on ? [d] : []));
  const consecutive = idx.every((d, i) => i === 0 || d === idx[i - 1] + 1);
  const dayLabel =
    idx.length === 7 ? "Every day" : consecutive && idx.length > 1 ? `${DAYS[idx[0]]}-${DAYS[idx[idx.length - 1]]}` : idx.map((d) => DAYS[d]).join(", ");
  return from === 0 && to === 24 ? dayLabel : `${dayLabel} ${pad(from)}–${to === 24 ? "24:00" : pad(to)}`;
}
