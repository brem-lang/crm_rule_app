import type { Metadata } from "next";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { Suspense } from "react";
import { AccountMenu } from "@/components/account-menu";
import { RuleList } from "@/components/rules/rule-list";
import { PlusIcon } from "@/components/ui/icons";
import { APP_NAME } from "@/config/site";
import { requireUser } from "@/lib/auth/session";
import { writesEnabled } from "@/lib/rules/mutations";
import { parseRuleQuery } from "@/lib/rules/query";
import { RulesApiError, getRuleFacets, listRules, type RuleFacets } from "@/lib/rules/repository";

export const metadata: Metadata = {
  title: `Distribution Rules · ${APP_NAME}`,
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function HomePage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-slate-50">
      <header className="bg-white">
        <div className="mx-auto flex max-w-6xl items-start justify-between gap-4 px-4 pb-4 pt-8 sm:px-6">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">Distribution Rules</h1>
            <p className="text-sm text-slate-500">Routing per affiliate &amp; country</p>
          </div>
          <div className="flex items-center gap-2">
            <Suspense fallback={<div className="size-10 rounded-xl bg-slate-100" />}>
              <Account />
            </Suspense>
            <Link
              href="/rules/new"
              aria-label="New rule"
              className="flex size-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-md shadow-indigo-500/30 transition hover:bg-indigo-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            >
              <PlusIcon className="size-5" />
            </Link>
          </div>
        </div>
      </header>

      <Suspense fallback={<RulesSkeleton />}>
        <Rules searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Account() {
  const user = await requireUser();
  return <AccountMenu username={user.username} />;
}

const NO_FACETS: RuleFacets = { affiliate: [], advertiser: [], country: [] };

async function Rules({ searchParams }: { searchParams: SearchParams }) {
  await requireUser();
  const params = await searchParams;
  const query = parseRuleQuery(params);
  const notice = params.deleted === "1" ? "Rule deleted." : null;

  const [resultOutcome, facetsOutcome] = await Promise.allSettled([listRules(query), getRuleFacets()]);
  // Hand Next.js its internal errors (redirects, cancelled prerenders) back.
  for (const outcome of [resultOutcome, facetsOutcome]) {
    if (outcome.status === "rejected") unstable_rethrow(outcome.reason);
  }
  if (facetsOutcome.status === "rejected") logApiError("filter options", facetsOutcome.reason);
  if (resultOutcome.status === "rejected") {
    logApiError("rules", resultOutcome.reason);
    return <RulesError />;
  }
  const result = resultOutcome.value;
  const facets = facetsOutcome.status === "fulfilled" ? facetsOutcome.value : NO_FACETS;
  return <RuleList query={query} result={result} facets={facets} now={result.asOf} canEdit={writesEnabled()} notice={notice} />;
}

function logApiError(what: string, err: unknown) {
  // RulesApiError messages never contain the API key or full URL.
  const detail = err instanceof RulesApiError ? err.message : "unexpected error";
  console.error(`[rules] failed to load ${what}: ${detail}`);
}

function RulesError() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
      <div role="alert" className="rounded-2xl border border-red-200 bg-white px-6 py-12 text-center">
        <p className="font-medium text-slate-900">Couldn&apos;t load rules from the CRM</p>
        <p className="mt-1 text-sm text-slate-500">The rules service didn&apos;t respond. Please try again in a moment.</p>
        <Link href="/" className="mt-4 inline-block text-sm font-semibold text-indigo-600 hover:text-indigo-500">
          Try again
        </Link>
      </div>
    </div>
  );
}

function RulesSkeleton() {
  return (
    <>
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl space-y-3 px-4 pb-4 sm:px-6">
          <div className="h-11 animate-pulse rounded-xl bg-slate-100" />
          <div className="h-10 animate-pulse rounded-xl bg-slate-100 md:hidden" />
        </div>
      </div>
      <div className="mx-auto grid w-full max-w-6xl gap-3 px-4 py-4 sm:px-6 md:grid-cols-2 lg:grid-cols-3" aria-hidden>
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        ))}
      </div>
    </>
  );
}
