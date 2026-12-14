export const MINUTES_PER_DAY = 24 * 60;

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let f = formatters.get(timeZone);
  if (!f) {
    try {
      f = new Intl.DateTimeFormat("en-US", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
    } catch {
      f = formatterFor("UTC"); // unknown timezone: fall back rather than crash
    }
    formatters.set(timeZone, f);
  }
  return f;
}

/** Minutes since local midnight for `now` in `timeZone`. */
export function zonedMinutes(now: number, timeZone: string): number {
  const parts = formatterFor(timeZone).formatToParts(new Date(now));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return (get("hour") % 24) * 60 + get("minute");
}

const pad2 = (n: number) => String(n).padStart(2, "0");

/** 540 -> "09:00", 1440 -> "00:00" */
export function formatClock(minutes: number): string {
  const m = ((minutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  return `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`;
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

