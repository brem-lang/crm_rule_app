"use client";

import type { ReactNode } from "react";
import { countryName } from "@/lib/rules/countries";
import { getRuleStatus, progressTone } from "@/lib/rules/status";
import { formatClock, zonedMinutes } from "@/lib/rules/time";
import type { Party, RuleView } from "@/lib/rules/types";
import { useNow } from "./now-provider";
import {
  BAR,
  MESSAGE_STYLE,
  STATUS_CHIP,
  chip,
  hoursLabel,
  neutralChip,
  scheduleLabel,
  shortId,
  statusMessage,
  typeLabel,
} from "./rule-display";
import { StateSwitch } from "./toggle";

// Fixed locale + UTC so server and browser render the same text.
const timestampFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "UTC",
});
function formatTimestamp(iso: string): string {
  const t = Date.parse(iso);
  return Number.isNaN(t) ? "—" : `${timestampFormat.format(t)} UTC`;
}

export function RuleDetail({ rule }: { rule: RuleView }) {
  const now = useNow();
  const status = getRuleStatus(rule, now);
  const message = statusMessage(status);

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-900/[0.03]">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="font-mono text-xs text-slate-500">
              #{shortId(rule.id)} · {typeLabel(rule)}
            </p>
            <h1 className="mt-1 break-words text-xl font-bold tracking-tight text-slate-900">
              {rule.affiliate.name} <span aria-label="to">→</span> {rule.advertiser.name}
            </h1>
            {rule.offer && <p className="mt-1 text-sm text-slate-500">Offer: {rule.offer}</p>}
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <StateSwitch on={rule.enabled} label={rule.enabled ? "Rule is on" : "Rule is off"} />
            <span className="text-xs text-slate-500">{rule.enabled ? "On" : "Off"}</span>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5">
          <span className={neutralChip}>{rule.country}</span>
          <span className={`${chip} ${STATUS_CHIP[status.kind].className}`}>{STATUS_CHIP[status.kind].label}</span>
          {status.kind !== "off" && <span className={neutralChip}>{scheduleLabel(rule, status)}</span>}
        </div>

        {message && <p className={`mt-4 rounded-lg px-3 py-2 text-sm ${MESSAGE_STYLE[message.tone]}`}>{message.text}</p>}
      </section>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Panel title="Today">
          <Usage label="Daily cap" used={rule.usage.daily} cap={rule.dailyCap} />
          {rule.hourlyCap !== null ? (
            <Usage label="This hour" used={rule.usage.hourly} cap={rule.hourlyCap} />
          ) : (
            <Row label="Hourly cap">No hourly limit</Row>
          )}
          <Row label="Failed today">
            <span className={rule.usage.failedDaily > 0 ? "font-semibold text-red-600" : undefined}>{rule.usage.failedDaily}</span>
          </Row>
        </Panel>

        <Panel title="Routing">
          <Row label="Priority">{rule.priority}</Row>
          <Row label="Weight">{rule.weight}</Row>
          <Row label="Type">{typeLabel(rule)}</Row>
          <Row label="Country">
            {countryName(rule.country)} ({rule.country})
          </Row>
        </Panel>

        <Panel title="Schedule">
          <Row label="Hours">{hoursLabel(rule)}</Row>
          <Row label="Timezone">{rule.schedule.timezone}</Row>
          <Row label="Local time now">{formatClock(zonedMinutes(now, rule.schedule.timezone))}</Row>
          {rule.schedule.kind === "custom" && (
            <p className="text-xs text-slate-500">
              This rule uses a weekly schedule from the CRM. Its days and hours aren&apos;t shown here yet.
            </p>
          )}
        </Panel>

        <Panel title="Affiliate & advertiser">
          <PartyRow label="Affiliate" party={rule.affiliate} />
          <PartyRow label="Advertiser" party={rule.advertiser} />
        </Panel>
      </div>

      <Panel title="Record">
        <div className="text-sm sm:flex sm:items-baseline sm:justify-between sm:gap-4">
          <span className="text-slate-500">Rule ID</span>
          <span className="mt-1 block break-all font-mono text-xs text-slate-900 sm:mt-0">{rule.id}</span>
        </div>
        <Row label="Created">{formatTimestamp(rule.createdAt)}</Row>
        <Row label="Last updated">{formatTimestamp(rule.updatedAt)}</Row>
      </Panel>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-900/[0.03]">
      <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 text-sm">
      <span className="shrink-0 text-slate-500">{label}</span>
      <span className="min-w-0 text-right text-slate-900">{children}</span>
    </div>
  );
}

function PartyRow({ label, party }: { label: string; party: Party }) {
  return (
    <Row label={label}>
      <span className="font-medium">{party.name}</span>{" "}
      <span
        className={`${chip} ml-1 ${party.active ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-amber-300 bg-amber-50 text-amber-700"}`}
      >
        {party.active ? "Active" : "Inactive"}
      </span>
    </Row>
  );
}

function Usage({ label, used, cap }: { label: string; used: number; cap: number }) {
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <span className="text-slate-500">{label}</span>
        <span className="text-slate-600">
          <span className="font-semibold text-slate-900">{used}</span> / {cap}
        </span>
      </div>
      <div
        className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={cap}
        aria-valuenow={Math.min(used, cap)}
      >
        <div
          className={`h-full rounded-full ${BAR[progressTone(used, cap)]}`}
          style={{ width: `${Math.min(100, (used / Math.max(1, cap)) * 100)}%` }}
        />
      </div>
    </div>
  );
}
