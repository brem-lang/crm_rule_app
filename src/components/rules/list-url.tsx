"use client";

import Link from "next/link";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";

// Remembers the list's current URL (search, filters, tab, paging) for this
// browser tab, so "back" from a rule returns to the same view.
const KEY = "rules:list-url";

/** Only same-app list paths are accepted (no "//host" open redirects). */
function safeListUrl(value: string | null): string | null {
  return value && value.startsWith("/") && !value.startsWith("//") && (value === "/" || value.startsWith("/?")) ? value : null;
}

export function RememberListUrl({ url }: { url: string }) {
  useEffect(() => {
    try {
      sessionStorage.setItem(KEY, url);
    } catch {
      // storage unavailable (private mode etc.): back falls back to "/"
    }
  }, [url]);
  return null;
}

const subscribe = () => () => {};
function readStored(): string | null {
  try {
    return safeListUrl(sessionStorage.getItem(KEY));
  } catch {
    return null;
  }
}

export function BackToList({ className, children }: { className?: string; children: ReactNode }) {
  const stored = useSyncExternalStore(subscribe, readStored, () => null);
  return (
    <Link href={stored ?? "/"} className={className}>
      {children}
    </Link>
  );
}
