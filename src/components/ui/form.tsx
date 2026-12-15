"use client";

import { useRouter } from "next/navigation";
import { startTransition, useActionState, useEffect, useRef, type FormEvent, type ReactNode } from "react";
import { IDLE, type ActionState } from "@/lib/rules/action-state";

export const inputClass =
  "h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 aria-[invalid=true]:border-red-400 disabled:bg-slate-50 disabled:text-slate-500";
export const primaryButton =
  "inline-flex h-11 items-center justify-center rounded-xl bg-indigo-600 px-5 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60";
export const secondaryButton =
  "inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60";
export const dangerButton =
  "inline-flex h-11 items-center justify-center rounded-xl bg-red-600 px-5 text-sm font-semibold text-white shadow-md shadow-red-500/20 transition hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-60";

/**
 * useActionState for a form, without React's automatic form reset (so input
 * survives a validation error). Returns the state, a submit handler and pending.
 */
export function useFormAction(action: (prev: ActionState, fd: FormData) => Promise<ActionState>) {
  const [state, formAction, pending] = useActionState(action, IDLE);
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => formAction(fd));
  };
  return { state, onSubmit, pending };
}

export function Field({
  label,
  htmlFor,
  error,
  hint,
  children,
}: {
  label: string;
  htmlFor?: string;
  error?: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-slate-700">
        {label}
      </label>
      {children}
      {error ? (
        <p id={htmlFor ? `${htmlFor}-error` : undefined} className="mt-1.5 text-xs text-red-600">
          {error}
        </p>
      ) : (
        hint && <p className="mt-1.5 text-xs text-slate-500">{hint}</p>
      )}
    </div>
  );
}

/** Props that tie an input to its error message. */
export function errorProps(name: string, state: ActionState) {
  const error = state.fields?.[name];
  return { "aria-invalid": error ? true : undefined, "aria-describedby": error ? `${name}-error` : undefined };
}

/** Success / error banner for an action result; conflicts get a Reload button. */
export function FormMessage({ state, className = "" }: { state: ActionState; className?: string }) {
  const router = useRouter();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state.status === "error") ref.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [state.at, state.status]);
  if (state.status === "idle" || !state.message) return null;
  const error = state.status === "error";
  return (
    <div
      ref={ref}
      role={error ? "alert" : "status"}
      className={`flex items-start justify-between gap-3 rounded-xl px-4 py-3 text-sm ${
        error ? "border border-red-200 bg-red-50 text-red-800" : "border border-emerald-200 bg-emerald-50 text-emerald-800"
      } ${className}`}
    >
      <span>{state.message}</span>
      {state.conflict && (
        <button type="button" onClick={() => window.location.reload()} className="shrink-0 font-semibold underline">
          Reload
        </button>
      )}
      {!state.conflict && error && state.message.includes("reload to check") && (
        <button type="button" onClick={() => router.refresh()} className="shrink-0 font-semibold underline">
          Check
        </button>
      )}
    </div>
  );
}
