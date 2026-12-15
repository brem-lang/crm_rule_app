import { isUuid } from "./query";

/** Back link for advertiser pages: to the rule they were opened from, else the list. */
export async function backFor(searchParams: Promise<Record<string, string | string[] | undefined>>): Promise<{ href: string; label: string }> {
  const rule = (await searchParams).rule;
  return typeof rule === "string" && isUuid(rule) ? { href: `/rules/${rule.toLowerCase()}`, label: "Rule" } : { href: "/", label: "Distribution Rules" };
}
