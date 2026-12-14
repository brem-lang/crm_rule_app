"use client";

import { useOptimistic, useState, useTransition } from "react";
import { resumeAdvertiserAction, setRuleEnabledAction } from "@/app/rules-actions";
import { countryName } from "@/lib/rules/countries";
import { getRuleStatus, progressTone, type ProgressTone, type RuleStatus } from "@/lib/rules/status";
import { formatDays, formatDuration, formatHourRange } from "@/lib/rules/time";
import type { RuleView } from "@/lib/rules/types";
import { useNow } from "./now-provider";
import { RuleMenu } from "./rule-menu";
import { Toggle } from "./toggle";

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

export function RuleCard({ rule }: { rule: RuleView }) {
  const now = useNow();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [enabled, setOptimisticEnabled] = useOptimistic(rule.enabled);
  const [advertiserPaused, setOptimisticPaused] = useOptimistic(rule.advertiserPaused);

  const status = getRuleStatus({ ...rule, enabled, advertiserPaused }, now);
  const { schedule } = rule;
  const scheduleText = `${formatDays(schedule.days)} · ${formatHourRange(schedule.startHour, schedule.endHour)}`;

  function toggle(next: boolean) {
    setError(null);
    startTransition(async () => {
      setOptimisticEnabled(next);
      const result = await setRuleEnabledAction(rule.id, next);
      if (!result.ok) setError(result.error);
    });
  }

  function resume() {
    setError(null);
    startTransition(async () => {
      setOptimisticPaused(false);
      const result = await resumeAdvertiserAction(rule.advertiserId);
      if (!result.ok) setError(result.error);
    });
  }

  const isOff = status.kind === "off";

  return (
    <article
      aria-busy={pending}
      className={`flex flex-col rounded-2xl border border-slate-200 p-4 shadow-sm shadow-slate-900/[0.03] ${
        isOff ? "bg-white/60" : "bg-white"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-xs text-slate-500">
            #{rule.id} · {rule.tier}
          </p>
          <h2 className={`mt-0.5 truncate text-[15px] font-semibold ${isOff ? "text-slate-500" : "text-slate-900"}`}>
            {rule.affiliate} <span aria-label="to">→</span> {rule.advertiser}
          </h2>
          {rule.offer && <p className="mt-0.5 text-xs text-slate-500">Offer: {rule.offer}</p>}
        </div>
        <Toggle
          checked={enabled}
          onChange={toggle}
          disabled={pending}
          label={`Rule #${rule.id} ${enabled ? "on" : "off"}`}
        />
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        <span className={`${chip} border-slate-200 bg-white text-slate-700`} title={countryName(rule.country)}>
          {rule.country}
        </span>
        <span className={`${chip} ${STATUS_CHIP[status.kind].className}`}>{STATUS_CHIP[status.kind].label}</span>
        {status.kind !== "off" && (
          <span className={`${chip} border-slate-200 bg-white text-slate-700`} title={`Times in ${schedule.timezone}`}>
            {status.kind === "outside"
              ? status.opensLabel
                ? `Opens ${status.opensLabel} · in ${formatDuration(status.opensInMinutes ?? 0)}`
                : "No scheduled days"
              : status.kind === "eligible"
                ? `${scheduleText} · ${formatDuration(status.minutesLeft)} left`
                : scheduleText}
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
        <div className="mt-3 flex items-center justify-between gap-3 rounded-lg bg-amber-50 px-3 py-2">
          <p className="text-xs text-amber-900">Advertiser is paused in Distribution Settings.</p>
          <button
            type="button"
            onClick={resume}
            disabled={pending}
            className="shrink-0 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50 disabled:opacity-60"
          >
            Resume
          </button>
        </div>
      )}

      {(status.kind === "eligible" || status.kind === "capped") && (
        <div className="mt-3">
          <div className="flex items-baseline justify-between text-xs text-slate-600">
            <span>
              <span className="font-semibold text-slate-900">{rule.todayCount}</span> / {rule.dailyCap} today
            </span>
            {rule.hourlyCap !== null && (
              <span>
                {rule.hourCount} / {rule.hourlyCap} this hour
              </span>
            )}
          </div>
          <div
            className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200"
            role="progressbar"
            aria-label="Daily cap used"
            aria-valuemin={0}
            aria-valuemax={rule.dailyCap}
            aria-valuenow={Math.min(rule.todayCount, rule.dailyCap)}
          >
            <div
              className={`h-full rounded-full ${BAR[progressTone(rule.todayCount, rule.dailyCap)]}`}
              style={{ width: `${Math.min(100, (rule.todayCount / Math.max(1, rule.dailyCap)) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-3 text-xs text-red-600">
          {error}
        </p>
      )}

      {!isOff && (
        <>
          {/* pushes the footer to the bottom so cards in a grid row line up */}
          <div className="flex-1" />
          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs text-slate-600">
          {status.kind === "eligible" || status.kind === "capped" ? (
            <span>
              Priority <span className="font-semibold text-slate-900">{rule.priority}</span> · Weight{" "}
              <span className="font-semibold text-slate-900">{rule.weight}</span>
            </span>
          ) : (
            <span>
              <span className="font-semibold text-slate-900">{rule.todayCount}</span> / {rule.dailyCap} today · Priority{" "}
              <span className="font-semibold text-slate-900">{rule.priority}</span>
            </span>
          )}
          <RuleMenu ruleId={rule.id} enabled={enabled} onToggle={toggle} />
          </div>
        </>
      )}
    </article>
  );
}
