"use server";

import { refresh } from "next/cache";
import { redirect, unstable_rethrow } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import type { ActionState } from "@/lib/rules/action-state";
import { RulesApiError } from "@/lib/rules/api";
import * as m from "@/lib/rules/mutations";
import { isUuid } from "@/lib/rules/query";
import { getAdvertiserWorkingHours, getRule } from "@/lib/rules/repository";
import {
  parseBulkCreate,
  parseBulkEdit,
  parseCountryCaps,
  parseIds,
  parseRuleForm,
  parseWorkingHours,
  type FieldErrors,
} from "@/lib/rules/validation";

// Every action: session check -> write switch -> validate -> CRM -> audit log.
// Actions are reachable by direct POST, so none of this relies on the UI.

const done = (message: string): ActionState => ({ status: "success", message, at: Date.now() });
const invalid = (fields: FieldErrors): ActionState => ({
  status: "error",
  message: fields._form ?? "Please fix the highlighted fields.",
  fields,
  at: Date.now(),
});

function audit(user: string, action: string, target: string, result: string) {
  const clean = (s: string) => s.replace(/[^\w@.:,\-|]/g, "?").slice(0, 120);
  console.info(`[audit] user=${clean(user)} action=${action} target=${clean(target)} result=${result}`);
}

function errorState(err: unknown, write: boolean): ActionState {
  const at = Date.now();
  if (err instanceof RulesApiError) {
    const crm = err.detail.message;
    switch (err.status) {
      case 422:
        return { status: "error", message: crm ?? "The CRM rejected some fields.", fields: err.detail.fields, at };
      case 409:
        return {
          status: "error",
          conflict: true,
          message: crm ?? "This changed in the CRM since you opened it, or already exists. Reload to see the latest.",
          at,
        };
      case 404:
        return { status: "error", message: "Not found in the CRM. It may have been deleted.", at };
      case 429:
        return { status: "error", message: "Too many requests to the CRM. Wait a minute and try again.", at };
      case 401:
        return { status: "error", message: "The CRM rejected the app's API key. Ask an admin to check it.", at };
      case 400:
        return { status: "error", message: crm ?? "The CRM rejected the request.", at };
      case null:
        if (write) {
          return {
            status: "error",
            message: "Couldn't confirm the change with the CRM. It may or may not have been saved; reload to check before retrying.",
            at,
          };
        }
    }
  }
  return { status: "error", message: "Something went wrong talking to the CRM. Please try again.", at };
}

/** Session + write switch + audit + error mapping around one write. */
async function guarded(action: string, target: string, run: () => Promise<ActionState>): Promise<ActionState> {
  const result = await guardedRun(action, target, run);
  // On create, 409 means "already exists": reloading wouldn't help.
  return action.includes("create") && result.conflict ? { ...result, conflict: false } : result;
}

async function guardedRun(action: string, target: string, run: () => Promise<ActionState>): Promise<ActionState> {
  const { username } = await requireUser();
  if (!m.writesEnabled()) return { status: "error", message: "Editing is turned off for this app.", at: Date.now() };
  try {
    const result = await run();
    audit(username, action, target, result.status === "success" ? "ok" : "invalid");
    return result;
  } catch (err) {
    unstable_rethrow(err);
    const status = err instanceof RulesApiError ? `HTTP ${err.status ?? "none"}` : "error";
    audit(username, action, target, status);
    if (!(err instanceof RulesApiError)) console.error(`[rules] ${action} failed: ${err instanceof Error ? err.message : "unknown"}`);
    return errorState(err, true);
  }
}

const expected = (fd: FormData) => {
  const v = fd.get("expected_updated_at");
  return typeof v === "string" && v.length <= 64 && !Number.isNaN(Date.parse(v)) ? v : null;
};

// ---- Single rules ----

export async function createRuleAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  let newId = "";
  const result = await guarded("rule.create", "new", async () => {
    const { data, errors } = parseRuleForm(fd, "create");
    if (Object.keys(errors).length) return invalid(errors);
    newId = await m.createRule(data);
    return done("Rule created.");
  });
  if (result.status === "success" && newId) redirect(`/rules/${newId}`);
  return result;
}

export async function updateRuleAction(id: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  if (!isUuid(id)) return invalid({ _form: "Invalid rule." });
  const result = await guarded("rule.update", id, async () => {
    const { data, errors } = parseRuleForm(fd, "edit");
    if (Object.keys(errors).length) return invalid(errors);
    const found = await getRule(id);
    if (!found) return { status: "error", message: "This rule no longer exists in the CRM.", at: Date.now() };
    const changes = m.ruleChanges(found.rule, data);
    if (!Object.keys(changes).length) return done("Nothing to save: no changes.");
    await m.updateRule(id, changes, expected(fd));
    return done("Saved.");
  });
  if (result.status === "success" && result.message === "Saved.") redirect(`/rules/${id}`);
  return result;
}

export async function setRuleActiveAction(id: string, active: boolean): Promise<ActionState> {
  if (!isUuid(id) || typeof active !== "boolean") return invalid({ _form: "Invalid request." });
  const result = await guarded(active ? "rule.on" : "rule.off", id, async () => {
    await m.setRuleActive(id, active);
    return done(active ? "Rule turned on." : "Rule turned off.");
  });
  if (result.status === "success") refresh();
  return result;
}

export async function deleteRuleAction(id: string, expectedUpdatedAt: string | null): Promise<ActionState> {
  if (!isUuid(id)) return invalid({ _form: "Invalid rule." });
  const fd = new FormData();
  if (expectedUpdatedAt) fd.set("expected_updated_at", expectedUpdatedAt);
  const result = await guarded("rule.delete", id, async () => {
    await m.deleteRule(id, expected(fd));
    return done("Rule deleted.");
  });
  if (result.status === "success") redirect("/?deleted=1");
  return result;
}

// ---- Bulk ----

export async function bulkCreateAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return guarded("rule.bulk_create", "bulk", async () => {
    const { data, errors } = parseBulkCreate(fd);
    if (Object.keys(errors).length) return invalid(errors);
    const r = await m.bulkCreate(data);
    return done(r.message ?? `${r.created} rules created, ${r.skipped} skipped (already exist).`);
  });
}

export async function bulkEditAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const result = await guarded("rule.bulk_update", "bulk", async () => {
    const { ids, updates, errors } = parseBulkEdit(fd);
    if (Object.keys(errors).length) return invalid(errors);
    const r = await m.bulkUpdate(ids, updates);
    return done(`${r.updated} rule${r.updated === 1 ? "" : "s"} updated${r.notFound ? `, ${r.notFound} not found` : ""}.`);
  });
  if (result.status === "success") refresh();
  return result;
}

export async function bulkDeleteAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const result = await guarded("rule.bulk_delete", "bulk", async () => {
    const { ids, errors } = parseIds(fd);
    if (Object.keys(errors).length) return invalid(errors);
    const r = await m.bulkDelete(ids);
    return done(`${r.deleted} rule${r.deleted === 1 ? "" : "s"} deleted${r.notFound ? `, ${r.notFound} not found` : ""}.`);
  });
  if (result.status === "success") refresh();
  return result;
}

// ---- Rotation & advertiser ----

export async function resetRotationAction(ruleId: string): Promise<ActionState> {
  if (!isUuid(ruleId)) return invalid({ _form: "Invalid rule." });
  const result = await guarded("rotation.reset", ruleId, async () => {
    await m.resetRotation(ruleId);
    return done("Rotation reset.");
  });
  if (result.status === "success") refresh();
  return result;
}

export async function resumeAdvertiserAction(advertiserId: string): Promise<ActionState> {
  if (!isUuid(advertiserId)) return invalid({ _form: "Invalid advertiser." });
  const result = await guarded("advertiser.resume", advertiserId, async () => {
    await m.setAdvertiserDistribution(advertiserId, true);
    return done("Advertiser resumed.");
  });
  if (result.status === "success") refresh();
  return result;
}

export async function saveCountryCapsAction(advertiserId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  if (!isUuid(advertiserId)) return invalid({ _form: "Invalid advertiser." });
  const result = await guarded("advertiser.country_caps", advertiserId, async () => {
    const { caps, errors } = parseCountryCaps(fd);
    if (Object.keys(errors).length) return invalid(errors);
    await m.saveCountryCaps(advertiserId, caps);
    return done("Country caps saved.");
  });
  if (result.status === "success") refresh();
  return result;
}

export async function saveWorkingHoursAction(advertiserId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  if (!isUuid(advertiserId)) return invalid({ _form: "Invalid advertiser." });
  const result = await guarded("advertiser.working_hours", advertiserId, async () => {
    const { matrix, timezone, errors } = parseWorkingHours(fd);
    if (Object.keys(errors).length) return invalid(errors);
    const current = await getAdvertiserWorkingHours(advertiserId);
    if (!current) return { status: "error", message: "Advertiser not found in the CRM.", at: Date.now() };
    await m.saveWorkingHours(advertiserId, matrix, timezone, current.weekly);
    return done("Working hours saved.");
  });
  if (result.status === "success") refresh();
  return result;
}
