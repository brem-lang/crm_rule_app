"use client";

import { startNavigationProgress } from "@/components/navigation-progress";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { FilterIcon, SearchIcon, XIcon } from "@/components/ui/icons";
import { countryName } from "@/lib/rules/countries";
import { searchOptions } from "@/lib/rules/search";
import { FILTER_KEYS, FILTER_LABELS, PRIORITY_TYPES, SINGLE_VALUE, activeFilterCount, hrefFor, type FilterKey, type RuleQuery } from "@/lib/rules/query";
import type { RuleFacets } from "@/lib/rules/repository";

type Facets = Record<FilterKey, string[]>;

/** Sections with more options than this get a search box. */
const SEARCH_FROM = 6;
type Option = { value: string; label: string };

function optionsFor(key: FilterKey, facets: RuleFacets): Option[] {
  switch (key) {
    case "affiliate":
    case "advertiser":
      return facets[key].map((p) => ({ value: p.id, label: p.active ? p.name : `${p.name} (inactive)` }));
    case "country":
      return facets.country
        .map((c) => ({ value: c, label: `${countryName(c)} (${c})` }))
        .sort((a, b) => a.label.localeCompare(b.label));
    case "type":
      return PRIORITY_TYPES.map((t) => ({ value: t, label: t === "primary" ? "Primary" : "Fallback" }));
  }
}

export function FilterDialog({ query, facets }: { query: RuleQuery; facets: RuleFacets }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<Facets>(() => pickFilters(query));
  const [search, setSearch] = useState<Partial<Record<FilterKey, string>>>({});
  const count = activeFilterCount(query);

  function open() {
    setDraft(pickFilters(query));
    setSearch({});
    dialog.current?.showModal();
  }

  function toggle(key: FilterKey, value: string) {
    setDraft((d) => ({
      ...d,
      [key]: d[key].includes(value)
        ? d[key].filter((v) => v !== value)
        : SINGLE_VALUE[key]
          ? [value]
          : [...d[key], value],
    }));
  }

  function apply(next: Facets) {
    dialog.current?.close();
    const href = hrefFor(query, next);
    startNavigationProgress(href);
    router.push(href, { scroll: false });
  }

  return (
    <>
      <button
        type="button"
        onClick={open}
        aria-label={count ? `Filters, ${count} active` : "Filters"}
        className="mr-1.5 flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-indigo-600"
      >
        <FilterIcon className="size-4" />
        {count > 0 && <span>{count}</span>}
      </button>

      <dialog
        ref={dialog}
        aria-labelledby="filters-title"
        onClick={(e) => e.target === dialog.current && dialog.current?.close()}
        className="mb-0 mt-auto max-h-[85dvh] w-full max-w-none rounded-t-3xl bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-900/40 sm:m-auto sm:max-w-lg sm:rounded-3xl"
      >
        <div className="flex max-h-[85dvh] flex-col">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 id="filters-title" className="text-base font-semibold">Filters</h2>
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              aria-label="Close filters"
              className="flex size-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
            >
              <XIcon className="size-4.5" />
            </button>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
            {FILTER_KEYS.map((key) => (
              <fieldset key={key}>
                <legend className="mb-2 text-sm font-medium text-slate-700">
                  {FILTER_LABELS[key]}
                  {SINGLE_VALUE[key] && <span className="ml-1.5 font-normal text-slate-400">· choose one</span>}
                </legend>
                {optionsFor(key, facets).length > SEARCH_FROM && (
                  <div className="relative mb-2">
                    <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="search"
                      value={search[key] ?? ""}
                      onChange={(e) => setSearch((s) => ({ ...s, [key]: e.target.value }))}
                      placeholder={key === "country" ? "Search name or code (e.g. ES)" : `Search ${FILTER_LABELS[key].toLowerCase()}`}
                      aria-label={`Search ${FILTER_LABELS[key].toLowerCase()} options`}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  {matching(key, optionsFor(key, facets), search[key], draft[key]).map(({ value, label }) => {
                    const checked = draft[key].includes(value);
                    return (
                      <label
                        key={value}
                        className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-indigo-600 ${
                          checked
                            ? "border-indigo-300 bg-indigo-50 font-medium text-indigo-700"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        <input
                          type="checkbox"
                          className="sr-only"
                          checked={checked}
                          onChange={() => toggle(key, value)}
                        />
                        {label}
                      </label>
                    );
                  })}
                  {matching(key, optionsFor(key, facets), search[key], draft[key]).length === 0 && (
                    <p className="text-sm text-slate-500">No matches</p>
                  )}
                </div>
              </fieldset>
            ))}
          </div>

          <div className="flex gap-3 border-t border-slate-100 px-5 py-4">
            <button
              type="button"
              onClick={() => apply({ affiliate: [], advertiser: [], country: [], type: [] })}
              className="h-11 flex-1 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Clear all
            </button>
            <button
              type="button"
              onClick={() => apply(draft)}
              className="h-11 flex-1 rounded-xl bg-indigo-600 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 hover:bg-indigo-500"
            >
              Show results
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}

/** Options matching the search; ticked ones always stay visible. */
function matching(key: FilterKey, options: Option[], q: string | undefined, ticked: string[]): Option[] {
  if (!q?.trim()) return options;
  const found = new Set(searchOptions(options, q, { countryCodes: key === "country" }).map((o) => o.value));
  return options.filter((o) => found.has(o.value) || ticked.includes(o.value));
}

function pickFilters(query: RuleQuery): Facets {
  return { affiliate: query.affiliate, advertiser: query.advertiser, country: query.country, type: query.type };
}
