import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeftIcon } from "@/components/ui/icons";
import { APP_NAME } from "@/config/site";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: `New rule · ${APP_NAME}`,
};

export default function NewRulePage() {
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-slate-50">
      <main className="mx-auto w-full max-w-xl px-4 py-8 sm:px-6">
        <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900">
          <ArrowLeftIcon className="size-4" /> Distribution Rules
        </Link>
        <h1 className="mt-4 text-xl font-bold tracking-tight text-slate-900">New rule</h1>
        <Suspense fallback={null}>
          <Placeholder />
        </Suspense>
      </main>
    </div>
  );
}

async function Placeholder() {
  await requireUser();
  return (
    <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
      <p className="font-medium text-slate-900">The rule builder is coming next</p>
      <p className="mt-1 text-sm text-slate-500">
        Creating and editing rules will be added once the rule form is designed.
      </p>
    </div>
  );
}
