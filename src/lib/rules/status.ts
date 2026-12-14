import { MINUTES_PER_DAY, WEEKDAY_SHORT, formatHour, zonedNow } from "./time";
import type { RuleView, Weekday } from "./types";

export type RuleStatus =
  | { kind: "off" }
  | { kind: "paused" }
  | { kind: "outside"; opensLabel: string | null; opensInMinutes: number | null }
  | {
      kind: "capped";
      scope: "daily" | "hourly";
      count: number;
      cap: number;
      resetsAt: string;
    }
  | { kind: "eligible"; minutesLeft: number };

type StatusInput = Pick<
  RuleView,
  "enabled" | "advertiserPaused" | "schedule" | "dailyCap" | "hourlyCap" | "todayCount" | "hourCount"
>;

/**
 * Single status shown on a rule card. First match wins:
 * off → paused → outside hours → capped (daily, then hourly) → eligible.
 * All times are evaluated in the rule's own timezone.
 */
export function getRuleStatus(rule: StatusInput, now: number): RuleStatus {
  if (!rule.enabled) return { kind: "off" };
  if (rule.advertiserPaused) return { kind: "paused" };

  const { days, startHour, endHour, timezone } = rule.schedule;
  const local = zonedNow(now, timezone);
  const start = startHour * 60;
  const end = endHour * 60;
  const scheduledToday = days.includes(local.weekday);

  if (!(scheduledToday && local.minutes >= start && local.minutes < end)) {
    return { kind: "outside", ...nextOpening(days, startHour, local.weekday, local.minutes) };
  }

  if (rule.todayCount >= rule.dailyCap) {
    return {
      kind: "capped",
      scope: "daily",
      count: rule.todayCount,
      cap: rule.dailyCap,
      resetsAt: formatHour(0),
    };
  }
  if (rule.hourlyCap !== null && rule.hourCount >= rule.hourlyCap) {
    return {
      kind: "capped",
      scope: "hourly",
      count: rule.hourCount,
      cap: rule.hourlyCap,
      resetsAt: formatHour(Math.floor(local.minutes / 60) + 1),
    };
  }
  return { kind: "eligible", minutesLeft: end - local.minutes };
}

function nextOpening(
  days: Weekday[],
  startHour: number,
  weekday: Weekday,
  minutes: number,
): { opensLabel: string | null; opensInMinutes: number | null } {
  const start = startHour * 60;
  if (days.includes(weekday) && minutes < start) {
    return { opensLabel: formatHour(startHour), opensInMinutes: start - minutes };
  }
  for (let offset = 1; offset <= 7; offset++) {
    const day = ((weekday + offset) % 7) as Weekday;
    if (days.includes(day)) {
      const inMinutes = MINUTES_PER_DAY - minutes + (offset - 1) * MINUTES_PER_DAY + start;
      const label = offset === 1 ? formatHour(startHour) : `${WEEKDAY_SHORT[day]} ${formatHour(startHour)}`;
      return { opensLabel: label, opensInMinutes: inMinutes };
    }
  }
  return { opensLabel: null, opensInMinutes: null }; // no scheduled days
}

export type ProgressTone = "normal" | "warning" | "capped";

/** Bar colour: capped at 100%, warning from 80%. */
export function progressTone(count: number, cap: number): ProgressTone {
  if (cap <= 0 || count >= cap) return "capped";
  return count / cap >= 0.8 ? "warning" : "normal";
}
