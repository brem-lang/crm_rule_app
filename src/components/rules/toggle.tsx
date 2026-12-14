/** Read-only on/off indicator styled as a switch (editing comes later). */
export function StateSwitch({ on, label }: { on: boolean; label: string }) {
  return (
    <span
      role="img"
      aria-label={label}
      title={on ? "Rule is on" : "Rule is off"}
      className={`relative inline-flex h-6 w-10 shrink-0 items-center rounded-full ${on ? "bg-indigo-600" : "bg-slate-300"}`}
    >
      <span
        className={`inline-block size-4.5 rounded-full bg-white shadow-sm ${on ? "translate-x-[19px]" : "translate-x-[3px]"}`}
      />
    </span>
  );
}
