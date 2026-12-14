"use server";

import { refresh } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import { resumeAdvertiser, setRuleEnabled } from "@/lib/rules/repository";

export type ActionResult = { ok: true } | { ok: false; error: string };

const ADVERTISER_ID = /^[a-z0-9-]{1,64}$/;

// Server actions are public POST endpoints: every one re-checks the session
// and validates its arguments, regardless of which page calls it.

export async function setRuleEnabledAction(ruleId: unknown, enabled: unknown): Promise<ActionResult> {
  await requireUser();
  if (typeof ruleId !== "number" || !Number.isSafeInteger(ruleId) || ruleId <= 0 || typeof enabled !== "boolean") {
    return { ok: false, error: "Invalid request." };
  }
  if (!(await setRuleEnabled(ruleId, enabled))) {
    return { ok: false, error: "Rule not found." };
  }
  refresh();
  return { ok: true };
}

export async function resumeAdvertiserAction(advertiserId: unknown): Promise<ActionResult> {
  await requireUser();
  if (typeof advertiserId !== "string" || !ADVERTISER_ID.test(advertiserId)) {
    return { ok: false, error: "Invalid request." };
  }
  if (!(await resumeAdvertiser(advertiserId))) {
    return { ok: false, error: "Advertiser not found." };
  }
  refresh();
  return { ok: true };
}
