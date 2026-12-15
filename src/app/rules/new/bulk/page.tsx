import type { Metadata } from "next";
import { unstable_rethrow } from "next/navigation";
import { Suspense } from "react";
import { BulkCreateForm } from "@/components/rules/bulk-create-form";
import { FormPage, FormSkeleton, Notice, WRITES_OFF } from "@/components/rules/page-shell";
import { APP_NAME } from "@/config/site";
import { requireUser } from "@/lib/auth/session";
import { loadRuleFormOptions } from "@/lib/rules/form-data";
import { writesEnabled } from "@/lib/rules/mutations";

export const metadata: Metadata = {
  title: `Add rules · ${APP_NAME}`,
};

export default function BulkNewPage() {
  return (
    <FormPage backHref="/rules/new" backLabel="New rule" title="Add rules" subtitle="Creates a rule for every affiliate × country × advertiser you pick.">
      <Suspense fallback={<FormSkeleton />}>
        <BulkNew />
      </Suspense>
    </FormPage>
  );
}

async function BulkNew() {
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
  const { affiliates, advertisers, countries } = options;
  return <BulkCreateForm options={{ affiliates, advertisers, countries }} />;
}
