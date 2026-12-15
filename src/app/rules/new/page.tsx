import type { Metadata } from "next";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { Suspense } from "react";
import { FormPage, FormSkeleton, Notice, WRITES_OFF } from "@/components/rules/page-shell";
import { NEW_RULE, RuleForm } from "@/components/rules/rule-form";
import { APP_NAME } from "@/config/site";
import { requireUser } from "@/lib/auth/session";
import { loadRuleFormOptions } from "@/lib/rules/form-data";
import { writesEnabled } from "@/lib/rules/mutations";
import { createRuleAction } from "../actions";

export const metadata: Metadata = {
  title: `New rule · ${APP_NAME}`,
};

export default function NewRulePage() {
  return (
    <FormPage
      backHref="/"
      backLabel="Distribution Rules"
      title="New rule"
      subtitle={
        <>
          One affiliate, advertiser and country.{" "}
          <Link href="/rules/new/bulk" className="font-semibold text-indigo-600 hover:text-indigo-500">
            Add many at once →
          </Link>
        </>
      }
    >
      <Suspense fallback={<FormSkeleton />}>
        <NewRule />
      </Suspense>
    </FormPage>
  );
}

async function NewRule() {
  await requireUser();
  if (!writesEnabled()) return WRITES_OFF;
  let options;
  try {
    options = await loadRuleFormOptions();
  } catch (err) {
    unstable_rethrow(err);
    console.error("[rules] failed to load form options");
    return <Notice title="Couldn't load affiliates and advertisers from the CRM">Please try again in a moment.</Notice>;
  }
  return <RuleForm mode="create" action={createRuleAction} options={options} initial={NEW_RULE} cancelHref="/" />;
}
