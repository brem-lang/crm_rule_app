import Link from "next/link";
import { XIcon } from "@/components/ui/icons";
import type { RuleFacets, RuleListResult } from "@/lib/rules/repository";
import { nextWindowChange } from "@/lib/rules/status";
import { FILTER_KEYS, FILTER_LABELS, PAGE_SIZE, hrefFor, type FilterKey, type RuleQuery, type RuleTab } from "@/lib/rules/query";
import { FilterDialog } from "./filter-dialog";
import { RememberListUrl } from "./list-url";
import { LoadMoreLabel } from "./load-more-label";
import { NowProvider } from "./now-provider";
import { RuleCard } from "./rule-card";
import { RoutingWarnings } from "./routing-warnings";
import { SelectionProvider } from "./selection";
import { SearchBox } from "./search-box";

const TAB_LABELS: Record<RuleTab, string> = { all: "All", active: "Active", inactive: "Inactive" };

/** Human-readable value(s) for a filter chip (ids -> names). */
function chipValue(key: FilterKey, values: string[], facets: RuleFacets): string {
  if (key === "affiliate" || key === "advertiser") {
    return values.map((id) => facets[key].find((p) => p.id === id)?.name ?? "Unknown").join(", ");
  }
  if (key === "type") return values.map((t) => (t === "primary" ? "Primary" : "Fallback")).join(", ");
  return values.join(", ");
}

export function RuleList({
  query,
  result,
  facets,
  now,
  canEdit,
  notice,
}: {
  query: RuleQuery;
  result: RuleListResult;
  facets: RuleFacets;
  now: number;
  canEdit: boolean;
  notice?: string | null;
}) {
  const chips = FILTER_KEYS.filter((k) => query[k].length > 0);
  const shown = result.items.length;

  return (
    <>
      <RememberListUrl url={hrefFor(query, { limit: query.limit })} />
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl space-y-3 px-4 pb-4 sm:px-6">
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <div className="flex items-center rounded-xl bg-slate-100 md:flex-1">
              <SearchBox query={query} />
              <FilterDialog query={query} facets={facets} />
            </div>

            <nav aria-label="Rule status" className="grid grid-cols-3 rounded-xl bg-slate-100 p-1 md:w-96">
              {(Object.keys(TAB_LABELS) as RuleTab[]).map((tab) => {
                const active = query.tab === tab;
                return (
                  <Link
                    key={tab}
                    href={hrefFor(query, { tab })}
                    scroll={false}
                    aria-current={active ? "page" : undefined}
                    className={`rounded-lg py-2 text-center text-sm transition ${
                      active ? "bg-white font-semibold text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {TAB_LABELS[tab]} {result.counts[tab]}
                  </Link>
                );
              })}
            </nav>
          </div>

          {chips.length > 0 && (
            <ul className="flex flex-wrap gap-2" aria-label="Active filters">
              {chips.map((key) => (
                <li key={key}>
                  <Link
                    href={hrefFor(query, { [key]: [] })}
                    scroll={false}
                    aria-label={`Remove ${FILTER_LABELS[key].toLowerCase()} filter`}
                    className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100"
                  >
                    {FILTER_LABELS[key]}: {chipValue(key, query[key], facets)}
                    <XIcon className="size-3" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <section aria-label="Rules" className="mx-auto max-w-6xl px-4 py-4 sm:px-6 sm:py-6">
        {notice && (
          <p role="status" className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {notice}
          </p>
        )}
        <RoutingWarnings warnings={result.warnings} />
        {shown === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
            <p className="font-medium text-slate-900">No rules match</p>
            <p className="mt-1 text-sm text-slate-500">Try a different search or remove a filter.</p>
            <Link href="/" className="mt-4 inline-block text-sm font-semibold text-indigo-600 hover:text-indigo-500">
              Clear search and filters
            </Link>
          </div>
        ) : (
          <NowProvider initialNow={now} refreshAt={nextWindowChange(result.items, now)}>
            {canEdit ? (
              <SelectionProvider ids={result.items.map((r) => r.id)}>
                <RuleGrid rules={result.items} canEdit />
              </SelectionProvider>
            ) : (
              <RuleGrid rules={result.items} canEdit={false} />
            )}
          </NowProvider>
        )}

        {shown > 0 && (
          <div className="mt-3 lg:mt-4">
            {shown < result.total ? (
              <Link
                href={hrefFor(query, { limit: query.limit + PAGE_SIZE })}
                scroll={false}
                className="block rounded-xl border border-slate-200 bg-white py-3 text-center text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 md:mx-auto md:max-w-sm"
              >
                <LoadMoreLabel shown={shown} total={result.total} />
              </Link>
            ) : (
              <p className="py-3 text-center text-sm text-slate-500">
                Showing all {result.total} {result.total === 1 ? "rule" : "rules"}
              </p>
            )}
          </div>
        )}
      </section>
    </>
  );
}

function RuleGrid({ rules, canEdit }: { rules: RuleListResult["items"]; canEdit: boolean }) {
  return (
    <div className="grid grid-cols-1 gap-3 pb-20 md:grid-cols-2 lg:grid-cols-3 lg:gap-4">
      {rules.map((rule) => (
        <RuleCard key={rule.id} rule={rule} canEdit={canEdit} />
      ))}
    </div>
  );
}
