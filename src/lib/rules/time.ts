import type { Weekday } from "./types";

export const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
export const MINUTES_PER_DAY = 24 * 60;

export type ZonedNow = { weekday: Weekday; minutes: number };

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let f = formatters.get(timeZone);
  if (!f) {
    try {
      f = new Intl.DateTimeFormat("en-US", {
        timeZone,
        weekday: "short",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      });
    } catch {
      // Unknown timezone: fall back to UTC rather than crashing the page.
      f = formatterFor("UTC");
    }
    formatters.set(timeZone, f);
  }
  return f;
}

/** Weekday and minutes since local midnight for `now` in `timeZone`. */
export function zonedNow(now: number, timeZone: string): ZonedNow {
  const parts = formatterFor(timeZone).formatToParts(new Date(now));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const weekday = WEEKDAY_SHORT.indexOf(get("weekday") as (typeof WEEKDAY_SHORT)[number]);
  const hour = Number(get("hour")) % 24;
  const minute = Number(get("minute"));
  return { weekday: (weekday < 0 ? 0 : weekday) as Weekday, minutes: hour * 60 + minute };
}

const pad2 = (n: number) => String(n).padStart(2, "0");

/** 9 -> "09:00", 24 -> "00:00" */
export function formatHour(hour: number): string {
  return `${pad2(hour % 24)}:00`;
}

/** 8, 20 -> "08–20"; 0, 24 -> "All day" */
export function formatHourRange(start: number, end: number): string {
  if (start === 0 && end === 24) return "All day";
  return `${pad2(start)}–${pad2(end)}`;
}

/** 252 -> "4h 12m", 185 -> "3h 05m", 45 -> "45m", 1560 -> "1d 2h" */
export function formatDuration(totalMinutes: number): string {
  const m = Math.max(0, Math.round(totalMinutes));
  if (m < 60) return `${m}m`;
  if (m < MINUTES_PER_DAY) return `${Math.floor(m / 60)}h ${pad2(m % 60)}m`;
  const days = Math.floor(m / MINUTES_PER_DAY);
  const hours = Math.floor((m % MINUTES_PER_DAY) / 60);
  return hours ? `${days}d ${hours}h` : `${days}d`;
}

const MON_FIRST: Weekday[] = [1, 2, 3, 4, 5, 6, 0];

/** [1..5] -> "Mon–Fri", all -> "Daily", [6,0] -> "Sat–Sun", [1,3,5] -> "Mon, Wed, Fri" */
export function formatDays(days: Weekday[]): string {
  const set = new Set(days);
  if (set.size === 7) return "Daily";
  if (set.size === 0) return "No days";
  const ordered = MON_FIRST.filter((d) => set.has(d));
  const positions = ordered.map((d) => MON_FIRST.indexOf(d));
  const contiguous = positions.every((p, i) => i === 0 || p === positions[i - 1] + 1);
  if (contiguous && ordered.length >= 2) {
    return `${WEEKDAY_SHORT[ordered[0]]}–${WEEKDAY_SHORT[ordered[ordered.length - 1]]}`;
  }
  return ordered.map((d) => WEEKDAY_SHORT[d]).join(", ");
}
