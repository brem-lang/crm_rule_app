let zones: string[] | null = null;

/** IANA time zones the runtime knows, with UTC first. */
export function timeZones(): string[] {
  if (!zones) {
    const list = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
    zones = ["UTC", ...list.filter((z) => z !== "UTC")];
  }
  return zones;
}

export function isTimeZone(value: string): boolean {
  if (value === "UTC" || timeZones().includes(value)) return true;
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return value.includes("/");
  } catch {
    return false;
  }
}
