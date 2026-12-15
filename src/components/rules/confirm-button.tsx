"use client";

import { useState, useTransition, type ReactNode } from "react";
import { Dialog } from "@/components/ui/dialog";
import { FormMessage, dangerButton, primaryButton, secondaryButton } from "@/components/ui/form";
import { IDLE, type ActionState } from "@/lib/rules/action-state";

/** A button that asks for confirmation, then runs a server action. */
export function ConfirmButton({
  label,
  title,
  body,
  confirmLabel,
  danger = false,
  run,
  className,
}: {
  label: ReactNode;
  title: string;
  body: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  run: () => Promise<ActionState>;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<ActionState>(IDLE);
  const [pending, start] = useTransition();

  const confirm = () =>
    start(async () => {
      const result = await run();
      setState(result);
      if (result.status === "success") setOpen(false);
    });

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setState(IDLE);
          setOpen(true);
        }}
        className={className ?? secondaryButton}
      >
        {label}
      </button>
      {state.status === "success" && !open && <FormMessage state={state} className="mt-2" />}
      <Dialog
        open={open}
        onClose={() => !pending && setOpen(false)}
        title={title}
        footer={
          <>
            <button type="button" onClick={() => setOpen(false)} disabled={pending} className={`${secondaryButton} flex-1`}>
              Cancel
            </button>
            <button type="button" onClick={confirm} disabled={pending} className={`${danger ? dangerButton : primaryButton} flex-1`}>
              {pending ? "Working…" : confirmLabel}
            </button>
          </>
        }
      >
        <div className="space-y-3 text-sm text-slate-600">
          {body}
          <FormMessage state={state} />
        </div>
      </Dialog>
    </>
  );
}
