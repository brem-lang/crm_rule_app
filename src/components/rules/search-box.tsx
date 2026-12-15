"use client";

import { startNavigationProgress } from "@/components/navigation-progress";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { SearchIcon } from "@/components/ui/icons";
import { hrefFor, type RuleQuery } from "@/lib/rules/query";

export function SearchBox({ query }: { query: RuleQuery }) {
  const router = useRouter();
  const [value, setValue] = useState(query.q);
  const [syncedQ, setSyncedQ] = useState(query.q);

  // Follow URL changes made elsewhere (e.g. "Clear search and filters"),
  // without clobbering what the user is typing.
  if (query.q !== syncedQ) {
    setSyncedQ(query.q);
    if (query.q !== value.trim()) setValue(query.q);
  }
  const [pending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Latest query from the URL, read when the debounced search fires, so a
  // tab or filter change that landed while typing isn't undone.
  const latestQuery = useRef(query);
  useEffect(() => {
    latestQuery.current = query;
  }, [query]);

  useEffect(() => () => clearTimeout(timer.current), []);

  function onChange(next: string) {
    setValue(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      startTransition(() => {
        const href = hrefFor(latestQuery.current, { q: next.trim() });
        startNavigationProgress(href);
        router.replace(href, { scroll: false });
      });
    }, 300);
  }

  return (
    <div className="relative min-w-0 flex-1">
      <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 size-4.5 -translate-y-1/2 text-slate-500" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={100}
        aria-label="Search rules"
        placeholder="Search affiliate, country, advertiser"
        className="h-11 w-full rounded-xl bg-transparent pl-10 pr-2 text-sm text-slate-900 outline-none placeholder:text-slate-500 [&::-webkit-search-cancel-button]:hidden"
      />
      {pending && (
        <span className="absolute right-2 top-1/2 size-3 -translate-y-1/2 animate-spin rounded-full border-2 border-slate-300 border-t-indigo-600" aria-hidden />
      )}
    </div>
  );
}
