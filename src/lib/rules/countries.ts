const names = new Intl.DisplayNames(["en"], { type: "region" });

/** "DE" -> "Germany" (falls back to the code). */
export function countryName(code: string): string {
  try {
    return names.of(code) ?? code;
  } catch {
    return code;
  }
}
