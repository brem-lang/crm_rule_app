"use client";

import { useEffect, useId, useRef, useState } from "react";
import { MoreIcon } from "@/components/ui/icons";

export function RuleMenu({
  ruleId,
  enabled,
  onToggle,
}: {
  ruleId: number;
  enabled: boolean;
  onToggle: (next: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const item =
    "flex w-full items-center justify-between gap-6 rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:text-slate-400 disabled:hover:bg-transparent";

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={`More actions for rule #${ruleId}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((v) => !v)}
        className="flex size-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-indigo-600"
      >
        <MoreIcon className="size-4.5" />
      </button>
      {open && (
        <div
          id={menuId}
          role="menu"
          className="absolute bottom-full right-0 z-20 mb-1 w-48 rounded-xl border border-slate-200 bg-white p-1 shadow-lg shadow-slate-900/10"
        >
          <button type="button" role="menuitem" disabled className={item}>
            Edit rule <span className="text-xs">Soon</span>
          </button>
          <button type="button" role="menuitem" disabled className={item}>
            Duplicate <span className="text-xs">Soon</span>
          </button>
          <button
            type="button"
            role="menuitem"
            className={item}
            onClick={() => {
              setOpen(false);
              onToggle(!enabled);
            }}
          >
            {enabled ? "Turn rule off" : "Turn rule on"}
          </button>
        </div>
      )}
    </div>
  );
}
