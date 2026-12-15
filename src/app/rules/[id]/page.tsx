import type { Metadata } from "next";
import Link from "next/link";
import { notFound, unstable_rethrow } from "next/navigation";
import { Suspense } from "react";
import { BackToList } from "@/components/rules/list-url";
import { NowProvider } from "@/components/rules/now-provider";
import { RuleDetail } from "@/components/rules/rule-detail";
import { ArrowLeftIcon } from "@/components/ui/icons";
import { APP_NAME } from "@/config/site";
import { requireUser } from "@/lib/auth/session";
import { writesEnabled } from "@/lib/rules/mutations";
import { nextWindowChange } from "@/lib/rules/status";
import { RulesApiError, getRule, getRuleRotation } from "@/lib/rules/repository";

export const metadata: Metadata = {
  title: `Rule · ${APP_NAME}`,
};

type Params = Promise<{ id: string }>;

export default function RulePage({ params }: { params: Params }) {
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-slate-50">
      <main className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
        <BackToList className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900">
          <ArrowLeftIcon className="size-4" /> Distribution Rules
        </BackToList>
        <div className="mt-4">
          <Suspense fallback={<DetailSkeleton />}>
            <Rule params={params} />
          </Suspense>
        </div>
      </main>
    </div>
  );
}

async function Rule({ params }: { params: Params }) {
  await requireUser();
  const { id } = await params;

  let found;
  const rotationPromise = getRuleRotation(id).then(
    (group) => group,
    (err: unknown) => {
      unstable_rethrow(err);
      console.error(`[rules] failed to load rotation: ${err instanceof RulesApiError ? err.message : "unexpected error"}`);
      return "error" as const;
    },
  );
  try {
    found = await getRule(id);
  } catch (err) {
    unstable_rethrow(err);
    console.error(`[rules] failed to load rule: ${err instanceof RulesApiError ? err.message : "unexpected error"}`);
    return (
      <div role="alert" className="rounded-2xl border border-red-200 bg-white px-6 py-12 text-center">
        <p className="font-medium text-slate-900">Couldn&apos;t load this rule from the CRM</p>
        <p className="mt-1 text-sm text-slate-500">Please try again in a moment.</p>
        <Link href={`/rules/${encodeURIComponent(id)}`} className="mt-4 inline-block text-sm font-semibold text-indigo-600 hover:text-indigo-500">
          Try again
        </Link>
      </div>
    );
  }
  if (!found) notFound();
  const rotation = found.rule.rotation ? await rotationPromise : null;

  return (
    <NowProvider initialNow={found.asOf} refreshAt={nextWindowChange([found.rule], found.asOf)}>
      <RuleDetail rule={found.rule} rotation={rotation} canEdit={writesEnabled()} />
    </NowProvider>
  );
}

function DetailSkeleton() {
  return (
    <div className="space-y-4" aria-hidden>
      <div className="h-40 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        ))}
      </div>
    </div>
  );
}
