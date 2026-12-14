"use client";

import { useRouter } from "next/navigation";
import { createContext, use, useEffect, useRef, useState, type ReactNode } from "react";

const NowContext = createContext<number | null>(null);

/**
 * Shares one "current time" for countdowns. Starts from the server's read
 * time (so the first client render matches the HTML) and ticks each minute.
 * When `refreshAt` passes (a working-hours window opened/closed), it reloads
 * the data once so statuses computed by the CRM stay correct.
 */
export function NowProvider({
  initialNow,
  refreshAt = null,
  children,
}: {
  initialNow: number;
  refreshAt?: number | null;
  children: ReactNode;
}) {
  const router = useRouter();
  const [now, setNow] = useState(initialNow);
  const refreshedFor = useRef<number | null>(null);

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

  useEffect(() => {
    if (refreshAt !== null && now >= refreshAt && refreshedFor.current !== refreshAt) {
      refreshedFor.current = refreshAt;
      router.refresh();
    }
  }, [now, refreshAt, router]);

  return <NowContext value={now}>{children}</NowContext>;
}

export function useNow(): number {
  const now = use(NowContext);
  if (now === null) throw new Error("useNow must be used inside <NowProvider>");
  return now;
}
