"use client";

import { useState } from "react";
import { searchOptions } from "@/lib/rules/search";

export type PickOption = { value: string; label: string; hint?: string };

/** Searchable checkbox list; submits every ticked value under `name`. */
export function MultiPicker({
  name,
  label,
  options,
  selected,
  onChange,
  error,
  countryCodes = false,
}: {
  name: string;
  label: string;
  options: PickOption[];
  selected: string[];
  onChange: (values: string[]) => void;
  error?: string;
  /** Country list: a 2-letter code ("ES") shows only that country. */
  countryCodes?: boolean;
}) {
  const [filter, setFilter] = useState("");
  const shown = searchOptions(options, filter, { countryCodes });
  const set = new Set(selected);
  const toggle = (v: string) => onChange(set.has(v) ? selected.filter((x) => x !== v) : [...selected, v]);

  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 flex w-full items-center justify-between text-sm font-medium text-slate-700">
        <span>{label}</span>
        <span className="text-xs font-normal text-slate-500">{selected.length} chosen</span>
      </legend>
      {selected.map((v) => (
        <input key={v} type="hidden" name={name} value={v} />
      ))}
      <div className={`overflow-hidden rounded-xl border bg-white shadow-sm ${error ? "border-red-400" : "border-slate-200"}`}>
        {options.length > 8 && (
          <input
            type="search"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder={countryCodes ? "Search name or code (e.g. ES)" : `Search ${label.toLowerCase()}`}
            aria-label={`Search ${label.toLowerCase()}`}
            className="h-10 w-full border-b border-slate-100 px-3 text-sm outline-none placeholder:text-slate-400"
          />
        )}
        <ul className="max-h-52 overflow-y-auto py-1">
          {shown.map((o) => (
            <li key={o.value}>
              <label className="flex cursor-pointer items-center gap-2.5 px-3 py-1.5 text-sm hover:bg-slate-50">
                <input type="checkbox" checked={set.has(o.value)} onChange={() => toggle(o.value)} className="size-4 accent-indigo-600" />
                <span className="min-w-0 flex-1 truncate text-slate-800">{o.label}</span>
                {o.hint && <span className="text-xs text-slate-400">{o.hint}</span>}
              </label>
            </li>
          ))}
          {shown.length === 0 && <li className="px-3 py-2 text-sm text-slate-500">No matches</li>}
        </ul>
      </div>
      {error && <p className="mt-1.5 text-xs text-red-600">{error}</p>}
    </fieldset>
  );
}
