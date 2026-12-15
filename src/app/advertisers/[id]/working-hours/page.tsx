import type { Metadata } from "next";
import { notFound, unstable_rethrow } from "next/navigation";
import { Suspense } from "react";
import { resumeAdvertiserAction, saveWorkingHoursAction } from "@/app/rules/actions";
import { ConfirmButton } from "@/components/rules/confirm-button";
import { FormPage, FormSkeleton, Notice, WRITES_OFF } from "@/components/rules/page-shell";
import { WorkingHoursForm } from "@/components/rules/working-hours-form";
import { APP_NAME } from "@/config/site";
import { requireUser } from "@/lib/auth/session";
import { writesEnabled } from "@/lib/rules/mutations";
import { backFor } from "@/lib/rules/back-link";
import { getAdvertiserWorkingHours } from "@/lib/rules/repository";
import { parseWeeklySchedule } from "@/lib/rules/schedule";
import { timeZones } from "@/lib/rules/timezones";

export const metadata: Metadata = {
  title: `Advertiser working hours · ${APP_NAME}`,
};

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default function Page(props: Props) {
  return (
    <Suspense fallback={<FormPage backHref="/" backLabel="Back" title="Working hours"><FormSkeleton /></FormPage>}>
      <WorkingHours {...props} />
    </Suspense>
  );
}

async function WorkingHours({ params, searchParams }: Props) {
  await requireUser();
  const { id } = await params;
  const back = await backFor(searchParams);
  const page = (children: React.ReactNode, subtitle?: string) => (
    <FormPage backHref={back.href} backLabel={back.label} title="Advertiser working hours" subtitle={subtitle}>
      {children}
    </FormPage>
  );
  if (!writesEnabled()) return page(WRITES_OFF);

  let hours;
  try {
    hours = await getAdvertiserWorkingHours(id);
  } catch (err) {
    unstable_rethrow(err);
    console.error("[rules] failed to load advertiser working hours");
    return page(<Notice title="Couldn't load working hours from the CRM">Please try again in a moment.</Notice>);
  }
  if (!hours) notFound();
  const weekly = parseWeeklySchedule(hours.weekly);
  const zones = timeZones();
  const timezone = weekly?.timezone ?? hours.timezone;

  return page(
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm shadow-sm shadow-slate-900/[0.03]">
        <p className="text-slate-600">
          Now: <span className="font-semibold text-slate-900">{hours.summary ?? "No settings (24/7)"}</span>
        </p>
        {hours.paused && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-amber-50 px-3 py-2 text-amber-900">
            <span>Distribution is paused for this advertiser.</span>
            <ConfirmButton
              label="Resume"
              className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold shadow-sm ring-1 ring-amber-300 hover:bg-amber-100"
              title={`Resume ${hours.advertiser.name}?`}
              body={<p>Turns distribution back on. All of this advertiser&apos;s rules can receive leads again.</p>}
              confirmLabel="Resume"
              run={resumeAdvertiserAction.bind(null, hours.advertiser.id)}
            />
          </div>
        )}
        {hours.weekly !== null && !weekly && (
          <p className="mt-2 text-xs text-amber-700">The current schedule uses a format this app can&apos;t show. Saving here replaces it.</p>
        )}
      </div>
      <WorkingHoursForm
        action={saveWorkingHoursAction.bind(null, hours.advertiser.id)}
        initialMatrix={weekly?.matrix ?? null}
        timezone={zones.includes(timezone) ? timezone : "UTC"}
        timezones={zones}
      />
      <p className="text-xs text-slate-500">Applies to every rule of this advertiser, together with each rule&apos;s own hours.</p>
    </div>,
    hours.advertiser.name,
  );
}
