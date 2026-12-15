"use client";

import { Combobox } from "@/components/ui/combobox";
import { Field, FormMessage, primaryButton, useFormAction } from "@/components/ui/form";
import type { ActionState } from "@/lib/rules/action-state";
import type { Matrix } from "@/lib/rules/schedule";
import { timezoneOptions } from "./rule-form";
import { ScheduleEditor } from "./schedule-editor";

export function WorkingHoursForm({
  action,
  initialMatrix,
  timezone,
  timezones,
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  initialMatrix: Matrix | null;
  timezone: string;
  timezones: string[];
}) {
  const { state, onSubmit, pending } = useFormAction(action);
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-900/[0.03]">
      <FormMessage state={state} />
      <Field label="Time zone" htmlFor="timezone" error={state.fields?.timezone}>
        <Combobox id="timezone" name="timezone" defaultValue={timezone} options={timezoneOptions(timezones)} placeholder="Search time zones" />
      </Field>
      <ScheduleEditor initialMode={initialMatrix ? "weekly" : "always"} initialMatrix={initialMatrix} allowDaily={false} errors={state.fields} />
      <button type="submit" disabled={pending} className={`${primaryButton} w-full sm:w-auto`}>
        {pending ? "Saving…" : "Save working hours"}
      </button>
    </form>
  );
}
