import { describeWindow, hoursSummary, type ProgressTone } from "@/lib/rules/status";
import { formatDuration } from "@/lib/rules/time";
import type { RuleView, StatusKind } from "@/lib/rules/types";

/** Chip colour per CRM status kind (the label text comes from the CRM). */
export const STATUS_STYLE: Record<StatusKind, string> = {
  eligible: "border-emerald-200 bg-emerald-50 text-emerald-700",
  cap: "border-orange-300 bg-orange-50 text-orange-700",
  paused: "border-amber-300 bg-amber-50 text-amber-700",
  advertiser_inactive: "border-amber-300 bg-amber-50 text-amber-700",
  hours: "border-sky-200 bg-sky-50 text-sky-700",
  rule_off: "border-slate-200 bg-white text-slate-600",
  unknown: "border-slate-200 bg-white text-slate-600",
};

/** Kinds whose CRM reason is shown as a banner on the card. */
export const BANNER_STYLE: Partial<Record<StatusKind, string>> = {
  cap: "bg-orange-50 text-orange-800",
  paused: "bg-amber-50 text-amber-900",
  advertiser_inactive: "bg-amber-50 text-amber-900",
};

export const BAR: Record<ProgressTone, string> = {
  normal: "bg-indigo-500",
  warning: "bg-amber-500",
  capped: "bg-orange-600",
};

export const chip = "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium";
export const neutralChip = `${chip} border-slate-200 bg-white text-slate-700`;
export const rotationChip = `${chip} border-indigo-200 bg-indigo-50 text-indigo-700`;
export const restrictedChip = `${chip} border-red-200 bg-red-50 text-red-700`;

export const shortId = (id: string) => id.replace(/-/g, "").slice(0, 6);
export const typeLabel = (rule: Pick<RuleView, "priorityType">) => (rule.priorityType === "primary" ? "Primary" : "Fallback");

/** Working-hours chip: "Mon-Fri 08:00–20:00 · 4h 12m left", "Opens 09:00 · in 3h 05m", "24/7". */
export function hoursChipLabel(rule: RuleView, now: number): string {
  const w = describeWindow(rule.window, now);
  const summary = hoursSummary(rule);
  switch (w.kind) {
    case "open":
      return `${summary} · ${formatDuration(w.minutesLeft)} left`;
    case "closed":
      return `Opens ${w.opensAt} · in ${formatDuration(w.opensInMinutes)}`;
    case "never":
      return "No working hours";
    default:
      return summary;
  }
}
