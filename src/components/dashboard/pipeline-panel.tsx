import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";

import { DOT_CLASS } from "@/components/applications/shared";
import { CompanyLogo } from "@/components/companies/company-logo";
import { StatusBadge } from "@/components/shared/status-badge";
import type { ApplicationStatus } from "@/lib/constants";
import type { DashboardApplication } from "@/lib/dashboard";
import { cn } from "@/lib/utils";

// The funnel proper; on hold and rejected are summed up below it.
const STAGES: readonly ApplicationStatus[] = [
  "saved",
  "applied",
  "interview",
  "offer",
];

/**
 * Pipeline (screen 07): the funnel as horizontal bars, two ratios and the
 * applications that moved last.
 */
export async function PipelinePanel({
  pipeline,
  rate,
  recent,
  now,
}: {
  pipeline: { status: ApplicationStatus; count: number }[];
  rate: number | null;
  recent: DashboardApplication[];
  now: Date;
}) {
  const [t, tStatus, format] = await Promise.all([
    getTranslations("dashboard.pipeline"),
    getTranslations("enums.applicationStatus"),
    getFormatter(),
  ]);
  const count = (status: ApplicationStatus) =>
    pipeline.find((row) => row.status === status)?.count ?? 0;
  const total = pipeline.reduce((sum, row) => sum + row.count, 0);
  const max = Math.max(1, ...STAGES.map(count));
  const active = STAGES.reduce((sum, status) => sum + count(status), 0);

  return (
    <section
      aria-labelledby="pipeline-title"
      className="grid content-start overflow-hidden rounded-xl border surface"
    >
      <div className="grid gap-4 p-5">
        <div className="flex items-baseline justify-between gap-2">
          <h2 id="pipeline-title" className="text-sm font-medium">
            {t("title")}
          </h2>
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            {t("total", { count: total })}
          </span>
        </div>

        <ul className="grid gap-2.5" aria-label={t("label")}>
          {STAGES.map((status) => (
            <li
              key={status}
              className="grid grid-cols-[6.5rem_minmax(0,1fr)_2rem] items-center gap-3"
            >
              <span className="truncate text-xs text-muted-foreground">
                {tStatus(status)}
              </span>
              <span className="h-5 overflow-hidden rounded-sm bg-muted">
                <span
                  className={cn("block h-full rounded-sm", DOT_CLASS[status])}
                  style={{ width: `${(count(status) / max) * 100}%` }}
                />
              </span>
              <span className="text-right font-mono text-sm font-medium tabular-nums">
                {count(status)}
              </span>
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted-foreground">
          {t("closed", {
            onHold: count("on_hold"),
            rejected: count("rejected"),
          })}
        </p>

        <dl className="grid grid-cols-2 divide-x rounded-lg border">
          <div className="grid gap-0.5 px-4 py-3">
            <dt className="text-xs text-muted-foreground">{t("active")}</dt>
            <dd className="font-mono text-2xl font-medium tabular-nums">
              {active}
            </dd>
          </div>
          <div className="grid gap-0.5 px-4 py-3">
            <dt className="text-xs text-muted-foreground">
              {t("responseRate")}
            </dt>
            <dd className="font-mono text-2xl font-medium tabular-nums">
              {rate === null
                ? "—"
                : format.number(rate, {
                    style: "percent",
                    maximumFractionDigits: 0,
                  })}
            </dd>
          </div>
        </dl>
      </div>

      <div className="grid gap-1 border-t p-5 pt-4">
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <h2 className="text-sm font-medium">{t("recent")}</h2>
          <Link
            href="/applications?view=table"
            className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            {t("viewAll")}
          </Link>
        </div>
        <ul className="-mx-2 grid">
          {recent.map((app) => (
            <li key={app.id}>
              <Link
                href={`/applications/${app.id}`}
                className="flex items-center gap-3 rounded-lg px-2 py-2 outline-none hover:bg-foreground/[0.04] focus-visible:ring-2 focus-visible:ring-ring"
              >
                <CompanyLogo name={app.company.name} logo={app.company.logo} />
                <span className="grid min-w-0 flex-1">
                  <span className="truncate text-sm font-medium">
                    {app.company.name}
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    {app.roleTitle}
                  </span>
                </span>
                <span className="grid shrink-0 justify-items-end gap-0.5">
                  <StatusBadge status={app.status} />
                  {app.statusChangedAt && (
                    <span className="text-2xs text-muted-foreground">
                      {format.relativeTime(new Date(app.statusChangedAt), now)}
                    </span>
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
