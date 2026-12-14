import { formatClock, zonedMinutes } from "./time";
import type { RuleView, RuleWindow, StatusKind } from "./types";

// Status itself comes from the CRM API (same code as its Distribution Rules
// page). These helpers only turn it into display text, live, from `now`.

export type WindowDisplay =
  | { kind: "open"; minutesLeft: number }
  | { kind: "closed"; opensAt: string; opensInMinutes: number }
  | { kind: "always" }
  | { kind: "never" }
  | { kind: "unknown" };

/**
 * Countdown for the rule's working-hours window at `now`. Once `changesAt`
 * has passed the data is stale and the page refreshes (see NowProvider).
 */
export function describeWindow(window: RuleWindow, now: number): WindowDisplay {
  if (window.state === "always" || window.state === "never" || window.state === "unknown") return { kind: window.state };
  if (window.changesAt === null) return { kind: window.state === "open" ? "always" : "never" };
  const minutes = Math.max(0, Math.ceil((window.changesAt - now) / 60_000));
  if (window.state === "open") return { kind: "open", minutesLeft: minutes };
  return {
    kind: "closed",
    opensAt: formatClock(zonedMinutes(window.changesAt, window.timezone)),
    opensInMinutes: minutes,
  };
}

/** Hours summary to show on a card: the rule's own, else the advertiser's. */
export function hoursSummary(rule: Pick<RuleView, "hours">): string {
  const { rule: own, advertiser } = rule.hours;
  if (own && own !== "24/7") return own;
  return advertiser ?? own ?? "24/7";
}

/** Statuses whose card shows the cap progress bar. */
export function showsProgress(kind: StatusKind): boolean {
  return kind === "eligible" || kind === "cap" || kind === "unknown";
}

export type ProgressTone = "normal" | "warning" | "capped";

/** Bar colour: capped at 100%, warning from 80%. */
export function progressTone(count: number, cap: number | null): ProgressTone {
  if (cap === null) return "normal";
  if (cap <= 0 || count >= cap) return "capped";
  return count / cap >= 0.8 ? "warning" : "normal";
}

/** Earliest future moment any of these rules' windows flips (for auto-refresh). */
export function nextWindowChange(rules: Pick<RuleView, "window">[], after: number): number | null {
  let next: number | null = null;
  for (const r of rules) {
    const t = r.window.changesAt;
    if ((r.window.state === "open" || r.window.state === "closed") && t !== null && t > after && (next === null || t < next)) next = t;
  }
  return next;
}
