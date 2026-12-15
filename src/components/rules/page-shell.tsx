import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeftIcon } from "@/components/ui/icons";

/** Narrow page with a back link and title, for forms. */
export function FormPage({ backHref, backLabel, title, subtitle, children }: { backHref: string; backLabel: string; title: string; subtitle?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-slate-50">
      <main className="mx-auto w-full max-w-xl px-4 py-6 sm:px-6 sm:py-8">
        <Link href={backHref} className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900">
          <ArrowLeftIcon className="size-4" /> {backLabel}
        </Link>
        <h1 className="mt-4 text-xl font-bold tracking-tight text-slate-900">{title}</h1>
        {subtitle && <div className="mt-1 text-sm text-slate-500">{subtitle}</div>}
        <div className="mt-5">{children}</div>
      </main>
    </div>
  );
}

export function Notice({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div role="alert" className="rounded-2xl border border-slate-200 bg-white px-6 py-10 text-center">
      <p className="font-medium text-slate-900">{title}</p>
      {children && <div className="mt-1 text-sm text-slate-500">{children}</div>}
    </div>
  );
}

export function FormSkeleton() {
  return (
    <div className="space-y-5" aria-hidden>
      {[1, 2, 3].map((i) => (
        <div key={i} className="h-48 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      ))}
    </div>
  );
}

export const WRITES_OFF = (
  <Notice title="Editing is turned off">
    Set <code className="font-mono">RULES_WRITE_ENABLED=true</code> on the server to allow changes.
  </Notice>
);
