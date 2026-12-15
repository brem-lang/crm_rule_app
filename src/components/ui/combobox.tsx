"use client";

import { useId, useMemo, useRef, useState, type KeyboardEvent } from "react";

export type ComboOption = { value: string; label: string; hint?: string };

const MAX_SHOWN = 200; // keep long lists (time zones) snappy while typing

/**
 * Searchable single-select (ARIA combobox + listbox). Type to filter, arrows
 * to move, Enter to pick, Esc to close. Submits `name` via a hidden input, so
 * it works in plain forms; or use `value` + `onChange` to control it.
 */
export function Combobox({
  id,
  name,
  options,
  defaultValue = "",
  value: controlled,
  onChange,
  placeholder = "Choose…",
  className = "",
  size = "md",
  ...aria
}: {
  id?: string;
  name?: string;
  options: ComboOption[];
  defaultValue?: string;
  value?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  className?: string;
  size?: "md" | "sm";
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
  "aria-label"?: string;
}) {
  const autoId = useId();
  const inputId = id ?? `combo-${autoId}`;
  const listId = `${inputId}-list`;
  const [uncontrolled, setUncontrolled] = useState(defaultValue);
  const value = controlled ?? uncontrolled;
  const selected = options.find((o) => o.value === value) ?? null;

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    // Prefix matches first, then anywhere; exact code matches ("DE") count as prefix.
    const starts: ComboOption[] = [];
    const contains: ComboOption[] = [];
    for (const o of options) {
      const label = o.label.toLowerCase();
      if (label.startsWith(q) || o.value.toLowerCase() === q) starts.push(o);
      else if (label.includes(q) || (o.hint ?? "").toLowerCase().includes(q)) contains.push(o);
    }
    return [...starts, ...contains];
  }, [options, query]);
  const shown = filtered.slice(0, MAX_SHOWN);

  const openList = () => {
    if (open) return;
    setOpen(true);
    setQuery("");
    const i = options.findIndex((o) => o.value === value);
    setActive(Math.max(0, i));
    requestAnimationFrame(() => listRef.current?.querySelector(`[data-index="${Math.max(0, i)}"]`)?.scrollIntoView({ block: "nearest" }));
  };
  const close = () => {
    setOpen(false);
    setQuery("");
  };
  const pick = (o: ComboOption) => {
    if (controlled === undefined) setUncontrolled(o.value);
    onChange?.(o.value);
    close();
  };
  const move = (to: number) => {
    const next = Math.max(0, Math.min(shown.length - 1, to));
    setActive(next);
    listRef.current?.querySelector(`[data-index="${next}"]`)?.scrollIntoView({ block: "nearest" });
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        if (!open) openList();
        else move(active + 1);
        break;
      case "ArrowUp":
        e.preventDefault();
        if (open) move(active - 1);
        break;
      case "Home":
        if (open) {
          e.preventDefault();
          move(0);
        }
        break;
      case "End":
        if (open) {
          e.preventDefault();
          move(shown.length - 1);
        }
        break;
      case "Enter":
        if (open) {
          e.preventDefault(); // don't submit the form while choosing
          if (shown[active]) pick(shown[active]);
        }
        break;
      case "Escape":
        if (open) {
          e.preventDefault();
          close();
        }
        break;
      case "Tab":
        close();
        break;
    }
  };

  const h = size === "sm" ? "h-10" : "h-11";

  return (
    <div className={`relative ${className}`}>
      {name && <input type="hidden" name={name} value={value} />}
      <input
        id={inputId}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && shown[active] ? `${listId}-${active}` : undefined}
        autoComplete="off"
        spellCheck={false}
        value={open ? query : (selected?.label ?? "")}
        placeholder={open && selected ? selected.label : placeholder}
        onChange={(e) => {
          if (!open) setOpen(true);
          setQuery(e.target.value);
          setActive(0);
          listRef.current?.scrollTo({ top: 0 });
        }}
        onFocus={openList}
        onClick={openList}
        onBlur={close}
        onKeyDown={onKeyDown}
        className={`${h} w-full cursor-pointer rounded-xl border border-slate-200 bg-white pl-3 pr-10 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:cursor-text focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 aria-[invalid=true]:border-red-400`}
        {...aria}
      />
      <svg
        aria-hidden
        viewBox="0 0 20 20"
        className={`pointer-events-none absolute right-3 top-1/2 size-4.5 -translate-y-1/2 text-slate-500 transition ${open ? "rotate-180" : ""}`}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="m6 8 4 4 4-4" />
      </svg>

      {open && (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={aria["aria-label"]}
          // Keep focus in the input while clicking an option.
          onMouseDown={(e) => e.preventDefault()}
          className="absolute inset-x-0 top-full z-50 mt-1.5 max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg shadow-slate-900/10"
        >
          {shown.map((o, i) => {
            const isSelected = o.value === value;
            return (
              <li
                key={o.value}
                id={`${listId}-${i}`}
                data-index={i}
                role="option"
                aria-selected={isSelected}
                onClick={() => pick(o)}
                onMouseMove={() => active !== i && setActive(i)}
                className={`flex cursor-pointer items-center gap-2 px-3 py-2 text-sm ${i === active ? "bg-indigo-50 text-indigo-900" : "text-slate-800"}`}
              >
                <span className="min-w-0 flex-1 truncate">{o.label}</span>
                {o.hint && <span className="shrink-0 text-xs text-slate-400">{o.hint}</span>}
                {isSelected && (
                  <svg aria-hidden viewBox="0 0 20 20" className="size-4 shrink-0 text-indigo-600" fill="none" stroke="currentColor" strokeWidth={2}>
                    <path d="m5 10.5 3.5 3.5L15 7" />
                  </svg>
                )}
              </li>
            );
          })}
          {shown.length === 0 && <li className="px-3 py-2 text-sm text-slate-500">No matches</li>}
          {filtered.length > MAX_SHOWN && (
            <li className="px-3 py-2 text-xs text-slate-400">{filtered.length - MAX_SHOWN} more — keep typing to narrow down</li>
          )}
        </ul>
      )}
    </div>
  );
}
