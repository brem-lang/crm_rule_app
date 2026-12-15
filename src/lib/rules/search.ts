import { isCountryCode } from "./countries";

export type Searchable = { value: string; label: string; hint?: string };

/** "Spain (ES)" -> "spain": the name only, so "(es" never matches by accident. */
const nameOf = (label: string) => label.replace(/\s*\([A-Z]{2}\)$/, "").toLowerCase();

/**
 * Filter picker options by what the user typed. Names that start with the
 * text come first, then names that contain it.
 *
 * With `countryCodes`, two letters that form a real country code ("es", "GB")
 * match that country only, never names containing those letters. If that
 * country isn't among the options, nothing matches.
 */
export function searchOptions<T extends Searchable>(options: T[], query: string, { countryCodes = false } = {}): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return options;

  if (countryCodes && /^[a-z]{2}$/.test(q) && isCountryCode(q.toUpperCase())) {
    return options.filter((o) => o.value.toLowerCase() === q);
  }

  const starts: T[] = [];
  const contains: T[] = [];
  for (const o of options) {
    const name = countryCodes ? nameOf(o.label) : o.label.toLowerCase();
    if (name.startsWith(q)) starts.push(o);
    else if (name.includes(q) || (o.hint ?? "").toLowerCase().includes(q)) contains.push(o);
  }
  return [...starts, ...contains];
}
