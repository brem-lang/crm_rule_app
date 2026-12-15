"use client";

import { createContext, use, useState, type ReactNode } from "react";
import { bulkDeleteAction, bulkEditAction } from "@/app/rules/actions";
import { Dialog } from "@/components/ui/dialog";
import { Field, FormMessage, inputClass, primaryButton, secondaryButton, useFormAction } from "@/components/ui/form";
import type { ActionState } from "@/lib/rules/action-state";
import { MAX_BULK } from "@/lib/rules/validation";
import { ConfirmButton } from "./confirm-button";

type Selection = {
  selecting: boolean;
  selected: Set<string>;
  toggle: (id: string) => void;
};

const SelectionContext = createContext<Selection | null>(null);

/** null outside a SelectionProvider (e.g. writes turned off). */
export function useSelection(): Selection | null {
  return use(SelectionContext);
}

/** Select mode for the list: tick cards, then bulk edit or delete them. */
export function SelectionProvider({ ids, children }: { ids: string[]; children: ReactNode }) {
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const visible = new Set(ids);
  // Only ids still on screen (a refresh may have removed some).
  const current = new Set([...selected].filter((id) => visible.has(id)));

  const toggle = (id: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const stop = () => {
    setSelecting(false);
    setSelected(new Set());
  };

  return (
    <SelectionContext value={{ selecting, selected: current, toggle }}>
      <div className="mb-3 flex items-center justify-end gap-2">
        {selecting ? (
          <>
            <button
              type="button"
              onClick={() => setSelected(current.size === ids.length ? new Set() : new Set(ids.slice(0, MAX_BULK)))}
              className="text-sm font-medium text-indigo-600 hover:text-indigo-500"
            >
              {current.size === ids.length ? "Select none" : `Select all ${Math.min(ids.length, MAX_BULK)} shown`}
            </button>
            <button type="button" onClick={stop} className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100">
              Done
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setSelecting(true)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50"
          >
            Select
          </button>
        )}
      </div>
      {children}
      {selecting && current.size > 0 && <SelectionBar ids={[...current]} onDone={stop} />}
    </SelectionContext>
  );
}

function SelectionBar({ ids, onDone }: { ids: string[]; onDone: () => void }) {
  const [editing, setEditing] = useState(false);
  const n = ids.length;
  const runDelete = async (): Promise<ActionState> => {
    const fd = new FormData();
    ids.forEach((id) => fd.append("ids", id));
    const result = await bulkDeleteAction({ status: "idle" }, fd);
    if (result.status === "success") onDone();
    return result;
  };

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-4 py-3 shadow-[0_-8px_24px_rgba(15,23,42,0.08)] backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-2">
        <p className="mr-auto text-sm font-medium text-slate-900">
          {n} selected{n > MAX_BULK && <span className="text-red-600"> (max {MAX_BULK})</span>}
        </p>
        <button type="button" onClick={() => setEditing(true)} disabled={n > MAX_BULK} className={`${secondaryButton} h-10 px-4`}>
          Edit
        </button>
        <ConfirmButton
          label="Delete"
          className={`${secondaryButton} h-10 border-red-200 px-4 text-red-700 hover:bg-red-50`}
          title={`Delete ${n} rule${n === 1 ? "" : "s"}?`}
          body={<p>This removes them from the CRM. Leads will stop routing through them. This can&apos;t be undone.</p>}
          confirmLabel={`Delete ${n}`}
          danger
          run={runDelete}
        />
      </div>
      <BulkEditDialog ids={ids} open={editing} onClose={() => setEditing(false)} onDone={onDone} />
    </div>
  );
}

function BulkEditDialog({ ids, open, onClose, onDone }: { ids: string[]; open: boolean; onClose: () => void; onDone: () => void }) {
  const { state, onSubmit, pending } = useFormAction(async (prev, fd) => {
    const result = await bulkEditAction(prev, fd);
    if (result.status === "success") {
      onClose();
      onDone();
    }
    return result;
  });
  const [hourlyMode, setHourlyMode] = useState("keep");
  const err = state.fields ?? {};
  const select = (name: string, label: string, options: [string, string][]) => (
    <Field label={label} htmlFor={`bulk-${name}`}>
      <select id={`bulk-${name}`} name={name} defaultValue="keep" className={inputClass}>
        <option value="keep">No change</option>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </Field>
  );

  return (
    <Dialog open={open} onClose={() => !pending && onClose()} title={`Edit ${ids.length} rule${ids.length === 1 ? "" : "s"}`}>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {ids.map((id) => (
          <input key={id} type="hidden" name="ids" value={id} />
        ))}
        <p className="text-sm text-slate-500">Only the settings you change are applied. Blank = no change.</p>
        <FormMessage state={state} />
        <div className="grid grid-cols-2 gap-3">
          {select("is_active", "On / off", [
            ["on", "Turn on"],
            ["off", "Turn off"],
          ])}
          {select("priority_type", "Type", [
            ["primary", "Primary"],
            ["fallback", "Fallback"],
          ])}
          <Field label="Priority" htmlFor="bulk-priority" error={err.priority}>
            <input id="bulk-priority" name="priority" type="number" inputMode="numeric" min={1} max={10} placeholder="1–10" className={inputClass} />
          </Field>
          <Field label="Weight" htmlFor="bulk-weight" error={err.weight}>
            <input id="bulk-weight" name="weight" type="number" inputMode="numeric" min={1} max={100} placeholder="1–100" className={inputClass} />
          </Field>
          <Field label="Daily cap" htmlFor="bulk-daily" error={err.daily_cap}>
            <input id="bulk-daily" name="daily_cap" type="number" inputMode="numeric" min={0} placeholder="No change" className={inputClass} />
          </Field>
          <Field label="Hourly cap" htmlFor="bulk-hourly-mode">
            <select id="bulk-hourly-mode" name="hourly_mode" value={hourlyMode} onChange={(e) => setHourlyMode(e.target.value)} className={inputClass}>
              <option value="keep">No change</option>
              <option value="none">No limit</option>
              <option value="set">Set to…</option>
            </select>
          </Field>
          {hourlyMode === "set" && (
            <Field label="Hourly cap value" htmlFor="bulk-hourly" error={err.hourly_cap}>
              <input id="bulk-hourly" name="hourly_cap" type="number" inputMode="numeric" min={0} className={inputClass} />
            </Field>
          )}
        </div>
        <div className="flex gap-3 pt-2">
          <button type="button" onClick={onClose} disabled={pending} className={`${secondaryButton} flex-1`}>
            Cancel
          </button>
          <button type="submit" disabled={pending} className={`${primaryButton} flex-1`}>
            {pending ? "Saving…" : `Apply to ${ids.length}`}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
