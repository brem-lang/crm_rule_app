const names = new Intl.DisplayNames(["en"], { type: "region" });

/** "DE" -> "Germany" (falls back to the code). */
export function countryName(code: string): string {
  try {
    return names.of(code) ?? code;
  } catch {
    return code;
  }
}

// Codes Intl knows but that aren't countries (reserved / user-assigned).
const NOT_COUNTRIES = new Set(["AA", "EU", "EZ", "UN", "ZZ", "QO"]);

let allCountries: string[] | null = null;

/** Every ISO 3166-1 alpha-2 code Intl can name, sorted by English name. */
export function allCountryCodes(): string[] {
  if (allCountries) return allCountries;
  const codes: string[] = [];
  for (let a = 65; a <= 90; a++) {
    for (let b = 65; b <= 90; b++) {
      const code = String.fromCharCode(a, b);
      if (NOT_COUNTRIES.has(code) || /^(Q[M-Z]|X[A-JL-Z])$/.test(code)) continue;
      const name = countryName(code);
      if (name !== code) codes.push(code);
    }
  }
  allCountries = codes.sort((x, y) => countryName(x).localeCompare(countryName(y)));
  return allCountries;
}

export function isCountryCode(code: string): boolean {
  return allCountryCodes().includes(code);
}
