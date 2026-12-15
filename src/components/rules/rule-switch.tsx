"use client";

import { useOptimistic, useState, useTransition } from "react";
import { setRuleActiveAction } from "@/app/rules/actions";

/** Turns a rule on/off in the CRM. Flips at once; flips back if the CRM refuses. */
export function RuleSwitch({ id, on, name }: { id: string; on: boolean; name: string }) {
  const [shown, setShown] = useOptimistic(on);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <span className="relative z-20 inline-flex">
      <button
        type="button"
        role="switch"
        aria-checked={shown}
        aria-label={`${name}: rule ${shown ? "on" : "off"}`}
        title={shown ? "Turn rule off" : "Turn rule on"}
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError(null);
            setShown(!on);
            const result = await setRuleActiveAction(id, !on);
            if (result.status === "error") setError(result.message ?? "Couldn't change the rule.");
          })
        }
        className={`relative inline-flex h-6 w-10 shrink-0 items-center rounded-full transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-wait ${
          shown ? "bg-indigo-600" : "bg-slate-300"
        } ${pending ? "opacity-70" : ""}`}
      >
        <span className={`inline-block size-4.5 rounded-full bg-white shadow-sm transition ${shown ? "translate-x-[19px]" : "translate-x-[3px]"}`} />
      </button>
      {error && (
        <span role="alert" className="absolute right-0 top-full z-30 mt-2 w-60 rounded-lg bg-red-600 px-3 py-2 text-xs text-white shadow-lg">
          {error}
          <button type="button" onClick={() => setError(null)} className="ml-2 font-semibold underline">
            OK
          </button>
        </span>
      )}
    </span>
  );
}
