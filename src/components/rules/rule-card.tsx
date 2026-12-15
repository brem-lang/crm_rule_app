"use client";

import Link from "next/link";
import { countryName } from "@/lib/rules/countries";
import { progressTone, showsProgress } from "@/lib/rules/status";
import type { RuleView } from "@/lib/rules/types";
import { useNow } from "./now-provider";
import {
  BANNER_STYLE,
  BAR,
  STATUS_STYLE,
  chip,
  hoursChipLabel,
  neutralChip,
  restrictedChip,
  rotationChip,
  shortId,
  typeLabel,
} from "./rule-display";
import { RuleSwitch } from "./rule-switch";
import { useSelection } from "./selection";
import { StateSwitch } from "./toggle";

export function RuleCard({ rule, canEdit = false }: { rule: RuleView; canEdit?: boolean }) {
  const now = useNow();
  const selection = useSelection();
  const selecting = selection?.selecting ?? false;
  const isSelected = selection?.selected.has(rule.id) ?? false;
  const { status, caps } = rule;
  const isOff = status.kind === "rule_off";
  const banner = BANNER_STYLE[status.kind];
  const withProgress = showsProgress(status.kind);
  const title = `${rule.affiliate.name} → ${rule.advertiser.name}`;

  return (
    <article
      className={`relative flex flex-col rounded-2xl border p-4 ${isSelected ? "border-indigo-400 ring-2 ring-indigo-500/30" : "border-slate-200"} shadow-sm shadow-slate-900/[0.03] transition hover:border-slate-300 hover:shadow-md has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-indigo-600 ${
        isOff ? "bg-white/60" : "bg-white"
      }`}
    >
      {selecting ? (
        // Select mode: the whole card toggles selection.
        <label className="absolute inset-0 z-30 cursor-pointer rounded-2xl">
          <input
            type="checkbox"
            checked={isSelected}
            onChange={() => selection?.toggle(rule.id)}
            aria-label={`Select rule ${title}`}
            className="absolute left-3 top-3 size-5 accent-indigo-600"
          />
        </label>
      ) : (
        // Whole card opens the rule; only the switch sits above this link.
        <Link href={`/rules/${rule.id}`} className="absolute inset-0 z-10 rounded-2xl outline-none" aria-label={`View rule ${title}`} />
      )}

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={`font-mono text-xs text-slate-500 ${selecting ? "pl-7" : ""}`} title={`Rule ID ${rule.id}`}>
            #{shortId(rule.id)} · {typeLabel(rule)}
          </p>
          <h2 title={title} className={`mt-0.5 truncate text-[15px] font-semibold ${isOff ? "text-slate-500" : "text-slate-900"}`}>
            {rule.affiliate.name} <span aria-label="to">→</span> {rule.advertiser.name}
          </h2>
          {rule.offer && <p className="mt-0.5 truncate text-xs text-slate-500">Offer: {rule.offer}</p>}
        </div>
        {canEdit && !selecting ? (
          <RuleSwitch id={rule.id} on={rule.enabled} name={title} />
        ) : (
          <StateSwitch on={rule.enabled} label={rule.enabled ? "Rule is on" : "Rule is off"} />
        )}
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        <span className={neutralChip} title={countryName(rule.country)}>
          {rule.country}
        </span>
        {rule.countryRestricted && <span className={restrictedChip}>Restricted</span>}
        <span className={`${chip} ${STATUS_STYLE[status.kind]}`} title={status.reason || undefined}>
          {status.label}
        </span>
        {!isOff && <span className={neutralChip}>{hoursChipLabel(rule, now)}</span>}
        {rule.rotation && !isOff && (
          <span className={rotationChip} title={`Round-robin: position ${rule.rotation.position} of ${rule.rotation.groupSize}`}>
            {rule.rotation.label}
          </span>
        )}
      </div>

      {banner && status.reason && <p className={`mt-3 rounded-lg px-3 py-2 text-xs ${banner}`}>{status.reason}</p>}

      {withProgress && !isOff && (
        <div className="mt-3">
          <div className="flex items-baseline justify-between gap-2 text-xs text-slate-600">
            <span>
              <span className="font-semibold text-slate-900">{caps.dailyUsed}</span> / {caps.dailyCap} today
              {caps.failedToday > 0 && <span className="text-red-600"> · {caps.failedToday} failed</span>}
            </span>
            {caps.hourlyCap !== null && (
              <span>
                {caps.hourlyUsed} / {caps.hourlyCap} this hour
              </span>
            )}
          </div>
          <div
            className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200"
            role="progressbar"
            aria-label="Daily cap used"
            aria-valuemin={0}
            aria-valuemax={caps.dailyCap}
            aria-valuenow={Math.min(caps.dailyUsed, caps.dailyCap)}
          >
            <div
              className={`h-full rounded-full ${BAR[progressTone(caps.dailyUsed, caps.dailyCap)]}`}
              style={{ width: `${Math.min(100, (caps.dailyUsed / Math.max(1, caps.dailyCap)) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {!isOff && (
        <>
          {/* pushes the footer down so cards in a grid row line up */}
          <div className="flex-1" />
          <div className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-600">
            {withProgress ? (
              <span>
                Priority <span className="font-semibold text-slate-900">{rule.priority}</span> · Weight{" "}
                <span className="font-semibold text-slate-900">{rule.weight}</span>
              </span>
            ) : (
              <span>
                <span className="font-semibold text-slate-900">{caps.dailyUsed}</span> / {caps.dailyCap} today · Priority{" "}
                <span className="font-semibold text-slate-900">{rule.priority}</span>
              </span>
            )}
          </div>
        </>
      )}
    </article>
  );
}
