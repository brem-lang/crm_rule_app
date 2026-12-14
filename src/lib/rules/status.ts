import { MINUTES_PER_DAY, formatClock, zonedMinutes } from "./time";
import type { RuleView } from "./types";

export type RuleStatus =
  | { kind: "off" }
  | { kind: "paused"; who: "advertiser" | "affiliate" }
  | { kind: "outside"; opensAt: string; opensInMinutes: number }
  | { kind: "capped"; scope: "daily" | "hourly"; count: number; cap: number; resetsAt: string }
  /** minutesLeft is null when the rule has no closing time. */
  | { kind: "eligible"; minutesLeft: number | null };

type StatusInput = Pick<RuleView, "enabled" | "advertiser" | "affiliate" | "schedule" | "dailyCap" | "hourlyCap" | "usage">;

/**
 * Single status shown on a rule card. First match wins:
 * off → paused (advertiser, then affiliate inactive) → outside hours →
 * capped (daily, then hourly) → eligible. Times use the rule's timezone.
 */
export function getRuleStatus(rule: StatusInput, now: number): RuleStatus {
  if (!rule.enabled) return { kind: "off" };
  if (!rule.advertiser.active) return { kind: "paused", who: "advertiser" };
  if (!rule.affiliate.active) return { kind: "paused", who: "affiliate" };

  const local = zonedMinutes(now, rule.schedule.timezone);
  let minutesLeft: number | null = null;

  if (rule.schedule.kind === "window") {
    const window = evaluateWindow(rule.schedule.startMinutes, rule.schedule.endMinutes, local);
    if (!window.inside) {
      return { kind: "outside", opensAt: formatClock(rule.schedule.startMinutes), opensInMinutes: window.opensIn };
    }
    minutesLeft = window.minutesLeft;
  }

  if (rule.usage.daily >= rule.dailyCap) {
    return { kind: "capped", scope: "daily", count: rule.usage.daily, cap: rule.dailyCap, resetsAt: "00:00" };
  }
  if (rule.hourlyCap !== null && rule.usage.hourly >= rule.hourlyCap) {
    return {
      kind: "capped",
      scope: "hourly",
      count: rule.usage.hourly,
      cap: rule.hourlyCap,
      resetsAt: formatClock((Math.floor(local / 60) + 1) * 60),
    };
  }
  return { kind: "eligible", minutesLeft };
}

/** Daily window [start, end); end <= start means it runs past midnight. */
export function evaluateWindow(
  start: number,
  end: number,
  now: number,
): { inside: true; minutesLeft: number } | { inside: false; opensIn: number } {
  if (start === end) return { inside: true, minutesLeft: MINUTES_PER_DAY }; // full day
  const overnight = end < start;
  const inside = overnight ? now >= start || now < end : now >= start && now < end;
  if (inside) {
    const minutesLeft = overnight && now >= start ? MINUTES_PER_DAY - now + end : end - now;
    return { inside: true, minutesLeft };
  }
  return { inside: false, opensIn: start > now ? start - now : MINUTES_PER_DAY - now + start };
}

export type ProgressTone = "normal" | "warning" | "capped";

/** Bar colour: capped at 100%, warning from 80%. */
export function progressTone(count: number, cap: number): ProgressTone {
  if (cap <= 0 || count >= cap) return "capped";
  return count / cap >= 0.8 ? "warning" : "normal";
}
