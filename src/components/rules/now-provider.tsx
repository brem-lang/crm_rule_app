"use client";

import { createContext, use, useEffect, useState, type ReactNode } from "react";

const NowContext = createContext<number | null>(null);

/**
 * Shares one "current time" for all cards. Starts from the server's time
 * (so the first client render matches the HTML) and ticks on each minute.
 */
export function NowProvider({ initialNow, children }: { initialNow: number; children: ReactNode }) {
  const [now, setNow] = useState(initialNow);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      timer = setTimeout(() => {
        setNow(Date.now());
        schedule();
      }, 60_000 - (Date.now() % 60_000) + 50);
    };
    schedule();
    return () => clearTimeout(timer);
  }, []);

  return <NowContext value={now}>{children}</NowContext>;
}

export function useNow(): number {
  const now = use(NowContext);
  if (now === null) throw new Error("useNow must be used inside <NowProvider>");
  return now;
}
