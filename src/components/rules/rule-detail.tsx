"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { deleteRuleAction, resetRotationAction, resumeAdvertiserAction } from "@/app/rules/actions";
import { secondaryButton } from "@/components/ui/form";
import { countryName } from "@/lib/rules/countries";
import { describeWindow, progressTone } from "@/lib/rules/status";
import { formatClock, formatDuration, zonedMinutes } from "@/lib/rules/time";
import type { CountryCap, Party, RotationGroup, RuleView } from "@/lib/rules/types";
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
import { ConfirmButton } from "./confirm-button";
import { RuleSwitch } from "./rule-switch";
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
function formatTimestamp(iso: string | null): string {
  const t = iso ? Date.parse(iso) : NaN;
  return Number.isNaN(t) ? "—" : `${timestampFormat.format(t)} UTC`;
}

const smallButton = `${secondaryButton} h-9 px-3`;

export function RuleDetail({
  rule,
  rotation,
  canEdit,
}: {
  rule: RuleView;
  rotation: RotationGroup | null | "error";
  canEdit: boolean;
}) {
  const now = useNow();
  const { status, caps } = rule;
  const isOff = status.kind === "rule_off";
  const banner = BANNER_STYLE[status.kind];
  const w = describeWindow(rule.window, now);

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
            {canEdit ? (
              <RuleSwitch id={rule.id} on={rule.enabled} name={`${rule.affiliate.name} → ${rule.advertiser.name}`} />
            ) : (
              <StateSwitch on={rule.enabled} label={rule.enabled ? "Rule is on" : "Rule is off"} />
            )}
            <span className="text-xs text-slate-500">{rule.enabled ? "On" : "Off"}</span>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5">
          <span className={neutralChip}>{rule.country}</span>
          {rule.countryRestricted && <span className={restrictedChip}>Restricted</span>}
          <span className={`${chip} ${STATUS_STYLE[status.kind]}`}>{status.label}</span>
          {!isOff && <span className={neutralChip}>{hoursChipLabel(rule, now)}</span>}
          {rule.rotation && !isOff && <span className={rotationChip}>{rule.rotation.label}</span>}
        </div>

        {status.reason && (
          <div className={`mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm ${banner ?? "bg-slate-50 text-slate-700"}`}>
            <span>{status.reason}</span>
            {canEdit && rule.advertiser.paused && (
              <ConfirmButton
                label="Resume advertiser"
                className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 shadow-sm ring-1 ring-amber-300 hover:bg-amber-100"
                title={`Resume ${rule.advertiser.name}?`}
                body={<p>Turns distribution back on for this advertiser. All of its rules can receive leads again.</p>}
                confirmLabel="Resume"
                run={() => resumeAdvertiserAction(rule.advertiser.id)}
              />
            )}
          </div>
        )}

        {canEdit && (
          <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
            <Link href={`/rules/${rule.id}/edit`} className={smallButton}>
              Edit
            </Link>
            <ConfirmButton
              label="Delete"
              className={`${smallButton} border-red-200 text-red-700 hover:bg-red-50`}
              title="Delete this rule?"
              body={
                <p>
                  <strong className="text-slate-900">
                    {rule.affiliate.name} → {rule.advertiser.name} · {rule.country}
                  </strong>{" "}
                  will be removed from the CRM and stop routing leads. This can&apos;t be undone.
                </p>
              }
              confirmLabel="Delete rule"
              danger
              run={() => deleteRuleAction(rule.id, rule.updatedAt || null)}
            />
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Panel title="Today">
          <Usage label="Daily cap" used={caps.dailyUsed} cap={caps.dailyCap} />
          {caps.hourlyCap !== null ? (
            <Usage label="This hour" used={caps.hourlyUsed} cap={caps.hourlyCap} />
          ) : (
            <Row label="Hourly cap">No hourly limit</Row>
          )}
          <Row label="Failed today">
            <span className={caps.failedToday > 0 ? "font-semibold text-red-600" : undefined}>{caps.failedToday}</span>
          </Row>
        </Panel>

        <Panel title="Routing">
          <Row label="Priority">{rule.priority}</Row>
          <Row label="Weight">{rule.weight}</Row>
          <Row label="Type">{typeLabel(rule)}</Row>
          <Row label="Country">
            {countryName(rule.country)} ({rule.country}){rule.countryRestricted && " · restricted"}
          </Row>
          <Row label="Round-robin">
            {rule.rotation ? `${rule.rotation.label} (${rule.rotation.position} of ${rule.rotation.groupSize})` : "Not in a group"}
          </Row>
        </Panel>

        <Panel title="Working hours">
          <Row label="Rule">{rule.hours.rule ?? "24/7"}</Row>
          <Row label="Advertiser">{rule.hours.advertiser ?? "No settings (24/7)"}</Row>
          <Row label="Right now">
            {w.kind === "open"
              ? `Open · ${formatDuration(w.minutesLeft)} left`
              : w.kind === "closed"
                ? `Closed · opens ${w.opensAt} (in ${formatDuration(w.opensInMinutes)})`
                : w.kind === "always"
                  ? "Always open"
                  : w.kind === "never"
                    ? "No working hours"
                    : "—"}
          </Row>
          <Row label="Timezone">
            {rule.window.timezone} · {formatClock(zonedMinutes(now, rule.window.timezone))}
          </Row>
        </Panel>

        <Panel title="Affiliate & advertiser">
          <PartyRow label="Affiliate" party={rule.affiliate} />
          <PartyRow label="Advertiser" party={rule.advertiser} paused={rule.advertiser.paused} />
          <div className="flex flex-wrap gap-2 pt-1">
            <Link href={`/advertisers/${rule.advertiser.id}/working-hours?rule=${rule.id}`} className={smallButton}>
              Advertiser hours
            </Link>
            <Link href={`/advertisers/${rule.advertiser.id}/country-caps?rule=${rule.id}`} className={smallButton}>
              Country caps
            </Link>
          </div>
        </Panel>
      </div>

      {(caps.affiliateCountry || caps.advertiserCountry) && (
        <Panel title="Country caps">
          {caps.affiliateCountry && (
            <CountryCapRows
              label={`Affiliate · ${caps.affiliateCountry.country === "*" ? "default" : caps.affiliateCountry.country}`}
              cap={caps.affiliateCountry}
            />
          )}
          {caps.advertiserCountry && <CountryCapRows label={`Advertiser pool · ${caps.advertiserCountry.country}`} cap={caps.advertiserCountry} />}
        </Panel>
      )}

      {rotation === "error" ? (
        <Panel title="Rotation">
          <p className="text-sm text-slate-500">Couldn&apos;t load the rotation group right now.</p>
        </Panel>
      ) : (
        rotation && <RotationPanel group={rotation} currentRuleId={rule.id} canEdit={canEdit} />
      )}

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

function RotationPanel({ group, currentRuleId, canEdit }: { group: RotationGroup; currentRuleId: string; canEdit: boolean }) {
  return (
    <Panel title="Rotation">
      <p className="text-sm text-slate-600">{group.title}</p>
      <p className="text-xs text-slate-500">
        Counting since {group.countingSince ? formatTimestamp(group.countingSince) : "the group began"}
      </p>
      <ol className="divide-y divide-slate-100 rounded-xl border border-slate-200">
        {group.members.map((m) => (
          <li key={m.ruleId || m.position} className={`flex items-center gap-3 px-3 py-2.5 text-sm ${m.ruleId === currentRuleId ? "bg-indigo-50/50" : ""}`}>
            <span className="w-6 shrink-0 text-center font-mono text-xs text-slate-500">{m.position}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium text-slate-900">{m.advertiser}</p>
              {m.ruleId === currentRuleId && <p className="text-xs font-medium text-indigo-700">This rule</p>}
              <p className="text-xs text-slate-500">
                {m.sent} sent · {m.pending} pending · {m.failed} failed
                {m.lastServedAt && ` · last ${formatTimestamp(m.lastServedAt)}`}
              </p>
            </div>
            {m.isNext && <span className={rotationChip}>Next lead</span>}
          </li>
        ))}
      </ol>
      {canEdit && (
        <ConfirmButton
          label="Reset rotation"
          className={smallButton}
          title="Reset this rotation?"
          body={<p>Starts the turns over: every advertiser&apos;s count in this group goes back to 0. The CRM won&apos;t record this in the rules&apos; History.</p>}
          confirmLabel="Reset"
          run={() => resetRotationAction(currentRuleId)}
        />
      )}
    </Panel>
  );
}

function CountryCapRows({ label, cap }: { label: string; cap: CountryCap }) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-slate-500">
        {label} <span className="font-normal">({cap.timezone})</span>
      </p>
      {cap.dailyCap !== null ? <Usage label="Daily" used={cap.dailyUsed} cap={cap.dailyCap} /> : <Row label="Daily">{cap.dailyUsed} · no limit</Row>}
      {cap.hourlyCap !== null ? (
        <Usage label="This hour" used={cap.hourlyUsed} cap={cap.hourlyCap} />
      ) : (
        <Row label="This hour">{cap.hourlyUsed} · no limit</Row>
      )}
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

function PartyRow({ label, party, paused = false }: { label: string; party: Party; paused?: boolean }) {
  const state = !party.active ? "Inactive" : paused ? "Paused" : "Active";
  const style = state === "Active" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-amber-300 bg-amber-50 text-amber-700";
  return (
    <Row label={label}>
      <span className="font-medium">{party.name}</span> <span className={`${chip} ml-1 ${style}`}>{state}</span>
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
