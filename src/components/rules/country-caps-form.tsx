"use client";

import { useState } from "react";
import { FormMessage, inputClass, primaryButton, secondaryButton, useFormAction } from "@/components/ui/form";
import { XIcon } from "@/components/ui/icons";
import type { ActionState } from "@/lib/rules/action-state";

export type CapRow = { country_code: string; daily_cap: string; hourly_cap: string; timezone: string; is_active: boolean };

const small = inputClass.replace("h-11", "h-10");

/** Advertiser x country pools: add, edit or remove rows, then save all at once. */
export function CountryCapsForm({
  action,
  initial,
  countries,
  timezones,
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  initial: CapRow[];
  countries: { code: string; name: string }[];
  timezones: string[];
}) {
  const { state, onSubmit, pending } = useFormAction(action);
  const [rows, setRows] = useState<CapRow[]>(initial);
  const [adding, setAdding] = useState("");
  const err = state.fields ?? {};
  const used = new Set(rows.map((r) => r.country_code));
  const update = (i: number, patch: Partial<CapRow>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const name = (code: string) => countries.find((c) => c.code === code)?.name ?? code;

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <input type="hidden" name="caps" value={JSON.stringify(rows)} />
      <FormMessage state={state} />

      {rows.length === 0 && (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-8 text-center text-sm text-slate-500">
          No country pools. Each rule&apos;s own caps apply.
        </p>
      )}

      {rows.map((row, i) => (
        <fieldset key={row.country_code} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm shadow-slate-900/[0.03]">
          <div className="flex items-center justify-between gap-2">
            <legend className="font-semibold text-slate-900">
              {name(row.country_code)} <span className="font-mono text-xs text-slate-500">{row.country_code}</span>
            </legend>
            <button
              type="button"
              onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}
              aria-label={`Remove ${name(row.country_code)}`}
              className="flex size-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
            >
              <XIcon className="size-4" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs font-medium text-slate-600">
              Daily cap
              <input type="number" min={0} inputMode="numeric" placeholder="No limit" value={row.daily_cap} onChange={(e) => update(i, { daily_cap: e.target.value })} className={`${small} mt-1`} />
              {err[`${i}.daily_cap`] && <span className="mt-1 block text-red-600">{err[`${i}.daily_cap`]}</span>}
            </label>
            <label className="text-xs font-medium text-slate-600">
              Hourly cap
              <input type="number" min={0} inputMode="numeric" placeholder="No limit" value={row.hourly_cap} onChange={(e) => update(i, { hourly_cap: e.target.value })} className={`${small} mt-1`} />
              {err[`${i}.hourly_cap`] && <span className="mt-1 block text-red-600">{err[`${i}.hourly_cap`]}</span>}
            </label>
            <label className="text-xs font-medium text-slate-600">
              Time zone
              <select value={row.timezone} onChange={(e) => update(i, { timezone: e.target.value })} className={`${small} mt-1`}>
                {timezones.map((z) => (
                  <option key={z} value={z}>
                    {z.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-end gap-2 pb-2.5 text-sm text-slate-700">
              <input type="checkbox" checked={row.is_active} onChange={(e) => update(i, { is_active: e.target.checked })} className="size-4 accent-indigo-600" />
              Active
            </label>
          </div>
          {err[`${i}.country_code`] && <p className="text-xs text-red-600">{err[`${i}.country_code`]}</p>}
        </fieldset>
      ))}

      <div className="flex gap-2">
        <select value={adding} onChange={(e) => setAdding(e.target.value)} aria-label="Country to add" className={`${small} flex-1`}>
          <option value="">Add a country…</option>
          {countries
            .filter((c) => !used.has(c.code))
            .map((c) => (
              <option key={c.code} value={c.code}>
                {c.name} ({c.code})
              </option>
            ))}
        </select>
        <button
          type="button"
          disabled={!adding}
          onClick={() => {
            setRows((rs) => [...rs, { country_code: adding, daily_cap: "", hourly_cap: "", timezone: "UTC", is_active: true }]);
            setAdding("");
          }}
          className={`${secondaryButton} h-10`}
        >
          Add
        </button>
      </div>

      <p className="text-xs text-slate-500">A pool is shared by all affiliates sending that country to this advertiser. Removed countries are deleted when you save.</p>
      <button type="submit" disabled={pending} className={`${primaryButton} w-full sm:w-auto`}>
        {pending ? "Saving…" : "Save country caps"}
      </button>
    </form>
  );
}
