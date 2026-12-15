import type { Metadata } from "next";
import { notFound, unstable_rethrow } from "next/navigation";
import { Suspense } from "react";
import { saveCountryCapsAction } from "@/app/rules/actions";
import { CountryCapsForm } from "@/components/rules/country-caps-form";
import { FormPage, FormSkeleton, Notice, WRITES_OFF } from "@/components/rules/page-shell";
import { APP_NAME } from "@/config/site";
import { requireUser } from "@/lib/auth/session";
import { allCountryCodes, countryName } from "@/lib/rules/countries";
import { writesEnabled } from "@/lib/rules/mutations";
import { getAdvertiserCountryCaps } from "@/lib/rules/repository";
import { timeZones } from "@/lib/rules/timezones";
import { backFor } from "@/lib/rules/back-link";

export const metadata: Metadata = {
  title: `Advertiser country caps · ${APP_NAME}`,
};

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default function Page(props: Props) {
  return (
    <Suspense fallback={<FormPage backHref="/" backLabel="Back" title="Country caps"><FormSkeleton /></FormPage>}>
      <CountryCaps {...props} />
    </Suspense>
  );
}

async function CountryCaps({ params, searchParams }: Props) {
  await requireUser();
  const { id } = await params;
  const back = await backFor(searchParams);
  const page = (children: React.ReactNode, subtitle?: string) => (
    <FormPage backHref={back.href} backLabel={back.label} title="Advertiser country caps" subtitle={subtitle}>
      {children}
    </FormPage>
  );
  if (!writesEnabled()) return page(WRITES_OFF);

  let data;
  try {
    data = await getAdvertiserCountryCaps(id);
  } catch (err) {
    unstable_rethrow(err);
    console.error("[rules] failed to load advertiser country caps");
    return page(<Notice title="Couldn't load country caps from the CRM">Please try again in a moment.</Notice>);
  }
  if (!data) notFound();

  return page(
    <CountryCapsForm
      action={saveCountryCapsAction.bind(null, data.advertiser.id)}
      initial={data.caps.map((c) => ({
        country_code: c.country,
        daily_cap: c.dailyCap === null ? "" : String(c.dailyCap),
        hourly_cap: c.hourlyCap === null ? "" : String(c.hourlyCap),
        timezone: c.timezone,
        is_active: c.active,
      }))}
      countries={allCountryCodes().map((code) => ({ code, name: countryName(code) }))}
      timezones={timeZones()}
    />,
    data.advertiser.name,
  );
}
