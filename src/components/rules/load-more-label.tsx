"use client";

import { useLinkStatus } from "next/link";

/** Text inside the Load more link; shows progress while the next page loads. */
export function LoadMoreLabel({ shown, total }: { shown: number; total: number }) {
  const { pending } = useLinkStatus();
  return (
    <span className="inline-flex items-center justify-center gap-2">
      {pending && <span aria-hidden className="size-3.5 animate-spin rounded-full border-2 border-slate-300 border-t-indigo-600" />}
      {pending ? "Loading…" : `Load more · ${shown} of ${total}`}
    </span>
  );
}
