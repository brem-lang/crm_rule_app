"use client";

import { countryName } from "@/lib/rules/countries";
import { getRuleStatus, progressTone, type ProgressTone, type RuleStatus } from "@/lib/rules/status";
import { formatDuration, formatWindow } from "@/lib/rules/time";
import type { RuleView } from "@/lib/rules/types";
import { useNow } from "./now-provider";
import { StateSwitch } from "./toggle";

const STATUS_CHIP: Record<RuleStatus["kind"], { label: string; className: string }> = {
  eligible: { label: "Eligible", className: "border-emerald-200 bg-emerald-50 text-emerald-700" },
  capped: { label: "Capped", className: "border-orange-300 bg-orange-50 text-orange-700" },
  paused: { label: "Paused", className: "border-amber-300 bg-amber-50 text-amber-700" },
  outside: { label: "Outside hours", className: "border-sky-200 bg-sky-50 text-sky-700" },
  off: { label: "Rule off", className: "border-slate-200 bg-white text-slate-600" },
};

const BAR: Record<ProgressTone, string> = {
  normal: "bg-indigo-500",
  warning: "bg-amber-500",
  capped: "bg-orange-600",
};

const chip = "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium";
const neutral = `${chip} border-slate-200 bg-white text-slate-700`;

function scheduleLabel(rule: RuleView, status: RuleStatus): string {
  const s = rule.schedule;
  if (status.kind === "outside") return `Opens ${status.opensAt} · in ${formatDuration(status.opensInMinutes)}`;
  const base = s.kind === "window" ? formatWindow(s.startMinutes, s.endMinutes) : s.kind === "custom" ? "Custom schedule" : "All day";
  if (status.kind === "eligible" && status.minutesLeft !== null) return `${base} · ${formatDuration(status.minutesLeft)} left`;
  return base;
}

export function RuleCard({ rule }: { rule: RuleView }) {
  const now = useNow();
  const status = getRuleStatus(rule, now);
  const isOff = status.kind === "off";
  const showProgress = status.kind === "eligible" || status.kind === "capped";

  return (
    <article
      className={`flex flex-col rounded-2xl border border-slate-200 p-4 shadow-sm shadow-slate-900/[0.03] ${
        isOff ? "bg-white/60" : "bg-white"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-xs text-slate-500" title={`Rule ID ${rule.id}`}>
            #{rule.id.replace(/-/g, "").slice(0, 6)} · {rule.priorityType === "primary" ? "Primary" : "Fallback"}
          </p>
          <h2
            title={`${rule.affiliate.name} → ${rule.advertiser.name}`}
            className={`mt-0.5 truncate text-[15px] font-semibold ${isOff ? "text-slate-500" : "text-slate-900"}`}>
            {rule.affiliate.name} <span aria-label="to">→</span> {rule.advertiser.name}
          </h2>
          {rule.offer && <p className="mt-0.5 truncate text-xs text-slate-500">Offer: {rule.offer}</p>}
        </div>
        <StateSwitch on={rule.enabled} label={rule.enabled ? "Rule is on" : "Rule is off"} />
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        <span className={neutral} title={countryName(rule.country)}>
          {rule.country}
        </span>
        <span className={`${chip} ${STATUS_CHIP[status.kind].className}`}>{STATUS_CHIP[status.kind].label}</span>
        {!isOff && (
          <span className={neutral} title={`Times in ${rule.schedule.timezone}`}>
            {scheduleLabel(rule, status)}
          </span>
        )}
      </div>

      {status.kind === "capped" && (
        <p className="mt-3 rounded-lg bg-orange-50 px-3 py-2 text-xs text-orange-800">
          {status.scope === "daily" ? "Daily rule cap reached" : "Hourly cap reached"} ({status.count} / {status.cap}).
          Resets at {status.resetsAt}.
        </p>
      )}

      {status.kind === "paused" && (
        <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
          {status.who === "advertiser"
            ? "Advertiser is paused in Distribution Settings."
            : "Affiliate is inactive in the CRM."}
        </p>
      )}

      {showProgress && (
        <div className="mt-3">
          <div className="flex items-baseline justify-between gap-2 text-xs text-slate-600">
            <span>
              <span className="font-semibold text-slate-900">{rule.usage.daily}</span> / {rule.dailyCap} today
              {rule.usage.failedDaily > 0 && <span className="text-red-600"> · {rule.usage.failedDaily} failed</span>}
            </span>
            {rule.hourlyCap !== null && (
              <span>
                {rule.usage.hourly} / {rule.hourlyCap} this hour
              </span>
            )}
          </div>
          <div
            className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200"
            role="progressbar"
            aria-label="Daily cap used"
            aria-valuemin={0}
            aria-valuemax={rule.dailyCap}
            aria-valuenow={Math.min(rule.usage.daily, rule.dailyCap)}
          >
            <div
              className={`h-full rounded-full ${BAR[progressTone(rule.usage.daily, rule.dailyCap)]}`}
              style={{ width: `${Math.min(100, (rule.usage.daily / Math.max(1, rule.dailyCap)) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {!isOff && (
        <>
          {/* pushes the footer down so cards in a grid row line up */}
          <div className="flex-1" />
          <div className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-600">
            {showProgress ? (
              <span>
                Priority <span className="font-semibold text-slate-900">{rule.priority}</span> · Weight{" "}
                <span className="font-semibold text-slate-900">{rule.weight}</span>
              </span>
            ) : (
              <span>
                <span className="font-semibold text-slate-900">{rule.usage.daily}</span> / {rule.dailyCap} today · Priority{" "}
                <span className="font-semibold text-slate-900">{rule.priority}</span>
              </span>
            )}
          </div>
        </>
      )}
    </article>
  );
}
