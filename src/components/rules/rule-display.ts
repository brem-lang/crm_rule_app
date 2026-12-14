import type { ProgressTone, RuleStatus } from "@/lib/rules/status";
import { formatDuration, formatWindow } from "@/lib/rules/time";
import type { RuleView } from "@/lib/rules/types";

export const STATUS_CHIP: Record<RuleStatus["kind"], { label: string; className: string }> = {
  eligible: { label: "Eligible", className: "border-emerald-200 bg-emerald-50 text-emerald-700" },
  capped: { label: "Capped", className: "border-orange-300 bg-orange-50 text-orange-700" },
  paused: { label: "Paused", className: "border-amber-300 bg-amber-50 text-amber-700" },
  outside: { label: "Outside hours", className: "border-sky-200 bg-sky-50 text-sky-700" },
  off: { label: "Rule off", className: "border-slate-200 bg-white text-slate-600" },
};

export const BAR: Record<ProgressTone, string> = {
  normal: "bg-indigo-500",
  warning: "bg-amber-500",
  capped: "bg-orange-600",
};

export const chip = "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium";
export const neutralChip = `${chip} border-slate-200 bg-white text-slate-700`;

export const shortId = (id: string) => id.replace(/-/g, "").slice(0, 6);
export const typeLabel = (rule: RuleView) => (rule.priorityType === "primary" ? "Primary" : "Fallback");

/** Hours text: "All day", "08–20" or "Custom schedule". */
export function hoursLabel(rule: RuleView): string {
  const s = rule.schedule;
  if (s.kind === "window") return formatWindow(s.startMinutes, s.endMinutes);
  return s.kind === "custom" ? "Custom schedule" : "All day";
}

/** Schedule chip text, including countdowns. */
export function scheduleLabel(rule: RuleView, status: RuleStatus): string {
  if (status.kind === "outside") return `Opens ${status.opensAt} · in ${formatDuration(status.opensInMinutes)}`;
  const base = hoursLabel(rule);
  if (status.kind === "eligible" && status.minutesLeft !== null) return `${base} · ${formatDuration(status.minutesLeft)} left`;
  return base;
}

export function statusMessage(status: RuleStatus): { tone: "orange" | "amber"; text: string } | null {
  if (status.kind === "capped") {
    const what = status.scope === "daily" ? "Daily rule cap reached" : "Hourly cap reached";
    return { tone: "orange", text: `${what} (${status.count} / ${status.cap}). Resets at ${status.resetsAt}.` };
  }
  if (status.kind === "paused") {
    return {
      tone: "amber",
      text: status.who === "advertiser" ? "Advertiser is paused in Distribution Settings." : "Affiliate is inactive in the CRM.",
    };
  }
  return null;
}

export const MESSAGE_STYLE = {
  orange: "bg-orange-50 text-orange-800",
  amber: "bg-amber-50 text-amber-900",
} as const;
