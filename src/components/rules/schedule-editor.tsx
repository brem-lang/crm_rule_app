"use client";

import { useRef, useState } from "react";
import { DAYS, emptyMatrix, encodeMatrix, matrixFrom, summarizeMatrix, type Matrix } from "@/lib/rules/schedule";

export type HoursMode = "always" | "daily" | "weekly" | "keep";

const PRESETS: { label: string; matrix: () => Matrix }[] = [
  { label: "Mon–Fri 09–17", matrix: () => matrixFrom([true, true, true, true, true, false, false], 9, 17) },
  { label: "Mon–Fri all day", matrix: () => matrixFrom([true, true, true, true, true, false, false], 0, 24) },
  { label: "Every day 08–20", matrix: () => matrixFrom(Array(7).fill(true), 8, 20) },
  { label: "Clear", matrix: () => emptyMatrix() },
];

/**
 * Working hours: 24/7, a daily window (rules only), or a weekly hour grid
 * (the CRM's heatmap format). Submits hours_mode, start_time, end_time and
 * weekly_matrix (168 x 0/1).
 */
export function ScheduleEditor({
  initialMode,
  initialStart = "09:00",
  initialEnd = "17:00",
  initialMatrix,
  allowDaily,
  canKeep = false,
  errors = {},
}: {
  initialMode: HoursMode;
  initialStart?: string;
  initialEnd?: string;
  initialMatrix: Matrix | null;
  allowDaily: boolean;
  canKeep?: boolean;
  errors?: Record<string, string>;
}) {
  const [mode, setMode] = useState<HoursMode>(initialMode);
  const [matrix, setMatrix] = useState<Matrix>(() => initialMatrix ?? matrixFrom([true, true, true, true, true, false, false], 9, 17));
  const paint = useRef<boolean | null>(null);

  const setCell = (d: number, h: number, value: boolean) =>
    setMatrix((m) => (m[d][h] === value ? m : m.map((row, i) => (i === d ? row.map((c, j) => (j === h ? value : c)) : row))));
  const setDay = (d: number) => setMatrix((m) => m.map((row, i) => (i === d ? row.map(() => !m[d].every(Boolean)) : row)));
  const setHour = (h: number) => {
    const all = matrix.every((row) => row[h]);
    setMatrix((m) => m.map((row) => row.map((c, j) => (j === h ? !all : c))));
  };

  const modes: { value: HoursMode; label: string }[] = [
    { value: "always", label: "24/7" },
    ...(allowDaily ? [{ value: "daily" as const, label: "Daily hours" }] : []),
    { value: "weekly" as const, label: "Weekly" },
    ...(canKeep ? [{ value: "keep" as const, label: "Keep current" }] : []),
  ];

  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 block text-sm font-medium text-slate-700">Working hours</legend>
      <div role="radiogroup" className="grid auto-cols-fr grid-flow-col rounded-xl bg-slate-100 p-1">
        {modes.map((m) => (
          <label
            key={m.value}
            className={`cursor-pointer rounded-lg py-2 text-center text-sm transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-indigo-600 ${
              mode === m.value ? "bg-white font-semibold text-slate-900 shadow-sm" : "text-slate-600"
            }`}
          >
            <input type="radio" name="hours_mode" value={m.value} checked={mode === m.value} onChange={() => setMode(m.value)} className="sr-only" />
            {m.label}
          </label>
        ))}
      </div>

      {mode === "keep" && <p className="mt-2 text-xs text-slate-500">This schedule uses a format the app can&apos;t edit. It stays as it is.</p>}
      {mode === "always" && <p className="mt-2 text-xs text-slate-500">Takes leads at any time.</p>}

      {mode === "daily" && (
        <div className="mt-3 grid grid-cols-2 gap-3">
          <TimeInput name="start_time" label="From" defaultValue={initialStart} error={errors.start_time} />
          <TimeInput name="end_time" label="Until" defaultValue={initialEnd} error={errors.end_time} />
          <p className="col-span-2 text-xs text-slate-500">Every day. A window can cross midnight (e.g. 22:00–06:00).</p>
        </div>
      )}

      {mode === "weekly" && (
        <div className="mt-3">
          <input type="hidden" name="weekly_matrix" value={encodeMatrix(matrix)} />
          <div className="mb-2 flex flex-wrap gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => setMatrix(p.matrix())}
                className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                {p.label}
              </button>
            ))}
          </div>
          <div
            className="select-none overflow-x-auto rounded-xl border border-slate-200 bg-white p-2"
            onPointerUp={() => (paint.current = null)}
            onPointerLeave={() => (paint.current = null)}
          >
            <div className="grid min-w-[320px] grid-cols-[2.25rem_repeat(24,minmax(0,1fr))] gap-px text-[10px] text-slate-400">
              <span />
              {Array.from({ length: 24 }, (_, h) => (
                <button key={h} type="button" onClick={() => setHour(h)} className="text-center hover:text-slate-700" aria-label={`Toggle ${h}:00 on all days`}>
                  {h % 3 === 0 ? h : ""}
                </button>
              ))}
              {matrix.map((row, d) => (
                <div key={d} className="contents">
                  <button type="button" onClick={() => setDay(d)} className="pr-1 text-left text-xs font-medium text-slate-600 hover:text-slate-900" aria-label={`Toggle all of ${DAYS[d]}`}>
                    {DAYS[d]}
                  </button>
                  {row.map((on, h) => (
                    <button
                      key={h}
                      type="button"
                      aria-label={`${DAYS[d]} ${String(h).padStart(2, "0")}:00 ${on ? "open" : "closed"}`}
                      aria-pressed={on}
                      onPointerDown={(e) => {
                        e.preventDefault();
                        (e.target as HTMLElement).releasePointerCapture?.(e.pointerId);
                        paint.current = !on;
                        setCell(d, h, !on);
                      }}
                      onPointerEnter={() => paint.current !== null && setCell(d, h, paint.current)}
                      onKeyDown={(e) => {
                        if (e.key === " " || e.key === "Enter") {
                          e.preventDefault();
                          setCell(d, h, !on);
                        }
                      }}
                      className={`h-5 touch-none rounded-[3px] ${on ? "bg-indigo-500" : "bg-slate-100 hover:bg-slate-200"}`}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            {summarizeMatrix(matrix)} · tap or drag to change hours; tap a day or hour to toggle it all.
          </p>
          {errors.weekly_schedule && <p className="mt-1 text-xs text-red-600">{errors.weekly_schedule}</p>}
        </div>
      )}
    </fieldset>
  );
}

function TimeInput({ name, label, defaultValue, error }: { name: string; label: string; defaultValue: string; error?: string }) {
  return (
    <div>
      <label htmlFor={name} className="mb-1 block text-xs font-medium text-slate-600">
        {label}
      </label>
      <input
        id={name}
        name={name}
        type="time"
        step={60}
        defaultValue={defaultValue}
        aria-invalid={error ? true : undefined}
        className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm shadow-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 aria-[invalid=true]:border-red-400"
      />
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}
