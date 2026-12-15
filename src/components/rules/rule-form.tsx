"use client";

import Link from "next/link";
import { Field, FormMessage, errorProps, inputClass, primaryButton, secondaryButton, useFormAction } from "@/components/ui/form";
import type { ActionState } from "@/lib/rules/action-state";
import type { Matrix } from "@/lib/rules/schedule";
import type { Party } from "@/lib/rules/types";
import { ScheduleEditor, type HoursMode } from "./schedule-editor";

export type RuleFormOptions = {
  affiliates: Party[];
  advertisers: Party[];
  countries: { code: string; name: string }[];
  timezones: string[];
};

export type RuleFormInitial = {
  priorityType: "primary" | "fallback";
  priority: number;
  weight: number;
  enabled: boolean;
  offer: string;
  dailyCap: number | null;
  hourlyCap: number | null;
  timezone: string;
  hoursMode: HoursMode;
  start?: string;
  end?: string;
  matrix: Matrix | null;
};

export const NEW_RULE: RuleFormInitial = {
  priorityType: "primary",
  priority: 1,
  weight: 50,
  enabled: true,
  offer: "",
  dailyCap: null,
  hourlyCap: null,
  timezone: "UTC",
  hoursMode: "always",
  matrix: null,
};

const partyLabel = (p: Party) => (p.active ? p.name : `${p.name} (inactive)`);

export function RuleForm({
  mode,
  action,
  options,
  initial,
  fixed,
  updatedAt,
  cancelHref,
}: {
  mode: "create" | "edit";
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  options: RuleFormOptions;
  initial: RuleFormInitial;
  /** Edit: the parts of a rule that can't change. */
  fixed?: { affiliate: string; advertiser: string; country: string };
  updatedAt?: string;
  cancelHref: string;
}) {
  const { state, onSubmit, pending } = useFormAction(action);
  const err = state.fields ?? {};

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      {updatedAt && <input type="hidden" name="expected_updated_at" value={updatedAt} />}
      <FormMessage state={state} />

      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-900/[0.03]">
        <h2 className="text-sm font-semibold text-slate-900">Route</h2>
        {fixed ? (
          <dl className="space-y-2 text-sm">
            {(
              [
                ["Affiliate", fixed.affiliate],
                ["Advertiser", fixed.advertiser],
                ["Country", fixed.country],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4">
                <dt className="text-slate-500">{k}</dt>
                <dd className="text-right font-medium text-slate-900">{v}</dd>
              </div>
            ))}
            <p className="pt-1 text-xs text-slate-500">To route a different pair or country, create a new rule.</p>
          </dl>
        ) : (
          <>
            <Field label="Affiliate" htmlFor="affiliate_id" error={err.affiliate_id}>
              <select id="affiliate_id" name="affiliate_id" defaultValue="" className={inputClass} {...errorProps("affiliate_id", state)}>
                <option value="" disabled>
                  Choose an affiliate
                </option>
                {options.affiliates.map((p) => (
                  <option key={p.id} value={p.id}>
                    {partyLabel(p)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Advertiser" htmlFor="advertiser_id" error={err.advertiser_id}>
              <select id="advertiser_id" name="advertiser_id" defaultValue="" className={inputClass} {...errorProps("advertiser_id", state)}>
                <option value="" disabled>
                  Choose an advertiser
                </option>
                {options.advertisers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {partyLabel(p)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Country" htmlFor="country_code" error={err.country_code}>
              <select id="country_code" name="country_code" defaultValue="" className={inputClass} {...errorProps("country_code", state)}>
                <option value="" disabled>
                  Choose a country
                </option>
                {options.countries.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </Field>
          </>
        )}
      </section>

      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-900/[0.03]">
        <h2 className="text-sm font-semibold text-slate-900">Routing</h2>
        <fieldset>
          <legend className="mb-1.5 block text-sm font-medium text-slate-700">Type</legend>
          <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1">
            {(["primary", "fallback"] as const).map((t) => (
              <label
                key={t}
                className="cursor-pointer rounded-lg py-2 text-center text-sm text-slate-600 transition has-[:checked]:bg-white has-[:checked]:font-semibold has-[:checked]:text-slate-900 has-[:checked]:shadow-sm has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-indigo-600"
              >
                <input type="radio" name="priority_type" value={t} defaultChecked={initial.priorityType === t} className="sr-only" />
                {t === "primary" ? "Primary" : "Fallback"}
              </label>
            ))}
          </div>
          {err.priority_type && <p className="mt-1.5 text-xs text-red-600">{err.priority_type}</p>}
        </fieldset>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Priority" htmlFor="priority" error={err.priority} hint="1 = tried first">
            <input id="priority" name="priority" type="number" inputMode="numeric" min={1} max={10} defaultValue={initial.priority} className={inputClass} {...errorProps("priority", state)} />
          </Field>
          <Field label="Weight" htmlFor="weight" error={err.weight} hint="1–100, split by priority">
            <input id="weight" name="weight" type="number" inputMode="numeric" min={1} max={100} defaultValue={initial.weight} className={inputClass} {...errorProps("weight", state)} />
          </Field>
        </div>
        <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 px-3 py-2.5">
          <span className="text-sm font-medium text-slate-700">Rule is on</span>
          <input type="checkbox" name="is_active" defaultChecked={initial.enabled} className="peer sr-only" />
          <span className="relative inline-flex h-6 w-10 shrink-0 items-center rounded-full bg-slate-300 transition peer-checked:bg-indigo-600 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-indigo-600 after:absolute after:left-[3px] after:size-4.5 after:rounded-full after:bg-white after:shadow-sm after:transition peer-checked:after:translate-x-4" />
        </label>
      </section>

      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-900/[0.03]">
        <h2 className="text-sm font-semibold text-slate-900">Caps &amp; offer</h2>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Daily cap" htmlFor="daily_cap" error={err.daily_cap} hint={mode === "create" ? "Blank = advertiser's cap, else 100" : undefined}>
            <input
              id="daily_cap"
              name="daily_cap"
              type="number"
              inputMode="numeric"
              min={0}
              defaultValue={initial.dailyCap ?? ""}
              placeholder={mode === "create" ? "Default" : undefined}
              className={inputClass}
              {...errorProps("daily_cap", state)}
            />
          </Field>
          <Field label="Hourly cap" htmlFor="hourly_cap" error={err.hourly_cap} hint="Blank = no limit">
            <input
              id="hourly_cap"
              name="hourly_cap"
              type="number"
              inputMode="numeric"
              min={0}
              defaultValue={initial.hourlyCap ?? ""}
              placeholder="No limit"
              className={inputClass}
              {...errorProps("hourly_cap", state)}
            />
          </Field>
        </div>
        <Field label="Offer name" htmlFor="set_offer_name" error={err.set_offer_name} hint="Optional, up to 100 characters">
          <input id="set_offer_name" name="set_offer_name" maxLength={100} defaultValue={initial.offer} className={inputClass} {...errorProps("set_offer_name", state)} />
        </Field>
      </section>

      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-900/[0.03]">
        <h2 className="text-sm font-semibold text-slate-900">Schedule</h2>
        <Field label="Time zone" htmlFor="timezone" error={err.timezone}>
          <select id="timezone" name="timezone" defaultValue={initial.timezone} className={inputClass} {...errorProps("timezone", state)}>
            {options.timezones.map((z) => (
              <option key={z} value={z}>
                {z.replaceAll("_", " ")}
              </option>
            ))}
          </select>
        </Field>
        <ScheduleEditor
          initialMode={initial.hoursMode}
          initialStart={initial.start}
          initialEnd={initial.end}
          initialMatrix={initial.matrix}
          allowDaily
          canKeep={initial.hoursMode === "keep"}
          errors={err}
        />
      </section>

      <div className="sticky bottom-0 -mx-4 flex gap-3 border-t border-slate-200 bg-slate-50/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0">
        <Link href={cancelHref} className={`${secondaryButton} flex-1 sm:flex-none`}>
          Cancel
        </Link>
        <button type="submit" disabled={pending} className={`${primaryButton} flex-1 sm:flex-none`}>
          {pending ? "Saving…" : mode === "create" ? "Create rule" : "Save changes"}
        </button>
      </div>
    </form>
  );
}
