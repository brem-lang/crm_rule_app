import type { Metadata } from "next";
import { notFound, unstable_rethrow } from "next/navigation";
import { Suspense } from "react";
import { FormPage, FormSkeleton, Notice, WRITES_OFF } from "@/components/rules/page-shell";
import { RuleForm } from "@/components/rules/rule-form";
import { APP_NAME } from "@/config/site";
import { requireUser } from "@/lib/auth/session";
import { countryName } from "@/lib/rules/countries";
import { formInitialFromRule } from "@/lib/rules/form-data";
import { writesEnabled } from "@/lib/rules/mutations";
import { getRule } from "@/lib/rules/repository";
import { timeZones } from "@/lib/rules/timezones";
import { updateRuleAction } from "../../actions";

export const metadata: Metadata = {
  title: `Edit rule · ${APP_NAME}`,
};

type Params = Promise<{ id: string }>;

export default function EditRulePage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<FormPage backHref="/" backLabel="Rule" title="Edit rule"><FormSkeleton /></FormPage>}>
      <EditRule params={params} />
    </Suspense>
  );
}

async function EditRule({ params }: { params: Params }) {
  await requireUser();
  const { id } = await params;
  const back = `/rules/${encodeURIComponent(id)}`;
  if (!writesEnabled()) return <FormPage backHref={back} backLabel="Rule" title="Edit rule">{WRITES_OFF}</FormPage>;

  let found;
  try {
    found = await getRule(id);
  } catch (err) {
    unstable_rethrow(err);
    console.error("[rules] failed to load rule for edit");
    return (
      <FormPage backHref={back} backLabel="Rule" title="Edit rule">
        <Notice title="Couldn't load this rule from the CRM">Please try again in a moment.</Notice>
      </FormPage>
    );
  }
  if (!found) notFound();
  const { rule } = found;
  const zones = timeZones();

  return (
    <FormPage backHref={`/rules/${rule.id}`} backLabel="Rule" title="Edit rule" subtitle={`${rule.affiliate.name} → ${rule.advertiser.name} · ${rule.country}`}>
      <RuleForm
        mode="edit"
        action={updateRuleAction.bind(null, rule.id)}
        options={{ affiliates: [], advertisers: [], countries: [], timezones: zones.includes(rule.timezone) ? zones : [rule.timezone, ...zones] }}
        initial={formInitialFromRule(rule)}
        fixed={{ affiliate: rule.affiliate.name, advertiser: rule.advertiser.name, country: `${countryName(rule.country)} (${rule.country})` }}
        updatedAt={rule.updatedAt}
        cancelHref={`/rules/${rule.id}`}
      />
    </FormPage>
  );
}
