import "server-only";
import type { RuleFormInitial, RuleFormOptions } from "@/components/rules/rule-form";
import { allCountryCodes, countryName } from "./countries";
import { currentHours } from "./mutations";
import { getRuleOptions } from "./repository";
import { timeZones } from "./timezones";
import type { RuleView } from "./types";

export async function loadRuleFormOptions(): Promise<RuleFormOptions> {
  const { affiliates, advertisers } = await getRuleOptions();
  return {
    affiliates,
    advertisers,
    countries: allCountryCodes().map((code) => ({ code, name: countryName(code) })),
    timezones: timeZones(),
  };
}

export function formInitialFromRule(rule: RuleView): RuleFormInitial {
  const hours = currentHours(rule);
  return {
    priorityType: rule.priorityType,
    priority: rule.priority,
    weight: rule.weight,
    enabled: rule.enabled,
    offer: rule.offer ?? "",
    dailyCap: rule.caps.dailyCap,
    hourlyCap: rule.caps.hourlyCap,
    timezone: rule.timezone,
    hoursMode: hours.mode,
    start: hours.mode === "daily" ? hours.start : undefined,
    end: hours.mode === "daily" ? hours.end : undefined,
    matrix: hours.mode === "weekly" ? hours.matrix : null,
  };
}
