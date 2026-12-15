"use client";

import { useEffect } from "react";

/** Registers /sw.js (production only, so dev builds are never served stale). */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {
      // Not fatal: the app works without it.
    });
  }, []);
  return null;
}
