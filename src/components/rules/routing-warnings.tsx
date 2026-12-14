import type { RoutingWarning } from "@/lib/rules/types";

/** CRM routing warnings for the affiliate + country groups on screen. */
export function RoutingWarnings({ warnings }: { warnings: RoutingWarning[] }) {
  if (warnings.length === 0) return null;
  return (
    <section aria-label="Routing warnings" className="mb-3 space-y-2 lg:mb-4">
      {warnings.map((w) => {
        const rejected = w.severity === "rejected";
        return (
          <div
            key={w.key}
            role="status"
            className={`rounded-2xl border px-4 py-3 text-sm ${rejected ? "border-red-200 bg-red-50 text-red-900" : "border-amber-200 bg-amber-50 text-amber-900"}`}
          >
            <p className="font-semibold">
              {w.affiliate} · {w.country}:{" "}
              {rejected
                ? "no active rule can take leads, so they will be rejected"
                : `no primary rule can take leads, so they go to fallback${w.fallbackAdvertisers.length ? ` (${w.fallbackAdvertisers.join(", ")})` : ""}`}
            </p>
            {w.reasons.length > 0 && (
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-xs opacity-90">
                {w.reasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </section>
  );
}
