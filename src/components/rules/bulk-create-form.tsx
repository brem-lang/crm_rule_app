"use client";

import Link from "next/link";
import { useState } from "react";
import { bulkCreateAction } from "@/app/rules/actions";
import { Field, FormMessage, inputClass, primaryButton, secondaryButton, useFormAction } from "@/components/ui/form";
import { MAX_BULK } from "@/lib/rules/validation";
import { MultiPicker } from "./multi-picker";
import type { RuleFormOptions } from "./rule-form";

/** Add Rules: every affiliate x country x advertiser gets a rule with the same settings. */
export function BulkCreateForm({ options }: { options: Omit<RuleFormOptions, "timezones"> }) {
  const { state, onSubmit, pending } = useFormAction(bulkCreateAction);
  const [affiliates, setAffiliates] = useState<string[]>([]);
  const [advertisers, setAdvertisers] = useState<string[]>([]);
  const [countries, setCountries] = useState<string[]>([]);
  const err = state.fields ?? {};
  const total = affiliates.length * advertisers.length * countries.length;
  const tooMany = total > MAX_BULK;

  const party = (p: RuleFormOptions["affiliates"][number]) => ({ value: p.id, label: p.name, hint: p.active ? undefined : "inactive" });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <FormMessage state={state} />
      {state.status === "success" && (
        <Link href="/" className="block text-sm font-semibold text-indigo-600 hover:text-indigo-500">
          View rules →
        </Link>
      )}

      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-900/[0.03]">
        <MultiPicker name="affiliate_ids" label="Affiliates" options={options.affiliates.map(party)} selected={affiliates} onChange={setAffiliates} error={err.affiliate_ids} />
        <MultiPicker
          name="country_codes"
          label="Countries"
          countryCodes
          options={options.countries.map((c) => ({ value: c.code, label: `${c.name} (${c.code})` }))}
          selected={countries}
          onChange={setCountries}
          error={err.country_codes}
        />
        <MultiPicker name="advertiser_ids" label="Advertisers" options={options.advertisers.map(party)} selected={advertisers} onChange={setAdvertisers} error={err.advertiser_ids} />
      </section>

      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-900/[0.03]">
        <h2 className="text-sm font-semibold text-slate-900">Settings for every new rule</h2>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Type" htmlFor="b-type">
            <select id="b-type" name="priority_type" defaultValue="primary" className={inputClass}>
              <option value="primary">Primary</option>
              <option value="fallback">Fallback</option>
            </select>
          </Field>
          <Field label="On / off" htmlFor="b-active">
            <select id="b-active" name="is_active" defaultValue="on" className={inputClass}>
              <option value="on">On</option>
              <option value="off">Off</option>
            </select>
          </Field>
          <Field label="Priority" htmlFor="b-priority" error={err.priority}>
            <input id="b-priority" name="priority" type="number" inputMode="numeric" min={1} max={10} defaultValue={1} className={inputClass} />
          </Field>
          <Field label="Weight" htmlFor="b-weight" error={err.weight}>
            <input id="b-weight" name="weight" type="number" inputMode="numeric" min={1} max={100} defaultValue={50} className={inputClass} />
          </Field>
          <Field label="Daily cap" htmlFor="b-daily" error={err.daily_cap} hint="Blank = default">
            <input id="b-daily" name="daily_cap" type="number" inputMode="numeric" min={0} placeholder="Default" className={inputClass} />
          </Field>
          <Field label="Hourly cap" htmlFor="b-hourly" error={err.hourly_cap} hint="Blank = no limit">
            <input id="b-hourly" name="hourly_cap" type="number" inputMode="numeric" min={0} placeholder="No limit" className={inputClass} />
          </Field>
        </div>
        <Field label="Offer name" htmlFor="b-offer" error={err.set_offer_name} hint="Optional">
          <input id="b-offer" name="set_offer_name" maxLength={100} className={inputClass} />
        </Field>
      </section>

      <div className="sticky bottom-0 -mx-4 space-y-2 border-t border-slate-200 bg-slate-50/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0">
        <p className={`text-sm ${tooMany ? "text-red-600" : "text-slate-600"}`} aria-live="polite">
          {affiliates.length} × {countries.length} × {advertisers.length} ={" "}
          <strong>
            {total} rule{total === 1 ? "" : "s"}
          </strong>
          {tooMany ? ` (max ${MAX_BULK} at once)` : total ? " · existing ones are skipped" : ""}
        </p>
        <div className="flex gap-3">
          <Link href="/rules/new" className={`${secondaryButton} flex-1 sm:flex-none`}>
            Cancel
          </Link>
          <button type="submit" disabled={pending || total === 0 || tooMany} className={`${primaryButton} flex-1 sm:flex-none`}>
            {pending ? "Creating…" : `Create ${total || ""} rule${total === 1 ? "" : "s"}`}
          </button>
        </div>
      </div>
    </form>
  );
}
