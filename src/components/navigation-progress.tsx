"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

// A thin bar at the top while the app moves to another page or list view.
// It starts on a click on an in-app link (or startNavigationProgress() before
// router.push/replace) and stops as soon as the URL changes.

const starters = new Set<() => void>();

/** True if `href` is another page or list view than the current one. */
function isNewUrl(href: string): boolean {
  const to = new URL(href, window.location.href);
  return to.origin === window.location.origin && (to.pathname !== window.location.pathname || to.search !== window.location.search);
}

/** Call right before router.push / router.replace with the same href. */
export function startNavigationProgress(href: string) {
  if (isNewUrl(href)) starters.forEach((start) => start());
}

export function NavigationProgress() {
  return (
    <Suspense fallback={null}>
      <Bar />
    </Suspense>
  );
}

const MAX_MS = 20_000; // give up if a navigation never lands

function Bar() {
  const url = `${usePathname()}?${useSearchParams()}`;
  // The URL we were on when loading started; loading ends when it changes.
  const [startedOn, setStartedOn] = useState<string | null>(null);
  const loading = startedOn === url;

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const start = () => {
      setStartedOn(`${window.location.pathname}?${new URLSearchParams(window.location.search)}`);
      clearTimeout(timer);
      timer = setTimeout(() => setStartedOn(null), MAX_MS);
    };
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]");
      if (!(a instanceof HTMLAnchorElement) || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      if (isNewUrl(a.href)) start();
    };
    starters.add(start);
    document.addEventListener("click", onClick, true);
    return () => {
      starters.delete(start);
      document.removeEventListener("click", onClick, true);
      clearTimeout(timer);
    };
  }, []);

  if (!loading) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px]" role="progressbar" aria-label="Loading page" aria-busy="true">
      <div className="nav-progress h-full rounded-r-full bg-indigo-600 shadow-[0_0_8px_rgba(79,70,229,0.6)]" />
    </div>
  );
}
