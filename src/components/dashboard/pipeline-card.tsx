import { getTranslations } from "next-intl/server";

import { DOT_CLASS } from "@/components/applications/shared";
import { DashboardCard } from "@/components/dashboard/dashboard-card";
import type { ApplicationStatus } from "@/lib/constants";
import { cn } from "@/lib/utils";

/**
 * Where every application stands now (screen 07): the six statuses as one
 * stacked bar, with a legend that gives each count.
 */
export async function PipelineCard({
  pipeline,
}: {
  pipeline: { status: ApplicationStatus; count: number }[];
}) {
  const [t, tStatus] = await Promise.all([
    getTranslations("dashboard.pipeline"),
    getTranslations("enums.applicationStatus"),
  ]);
  const total = pipeline.reduce((sum, row) => sum + row.count, 0);

  return (
    <DashboardCard
      id="pipeline-title"
      title={t("title")}
      aside={t("total", { count: total })}
      footer={{ href: "/applications", label: t("open") }}
    >
      <div className="flex flex-1 flex-col justify-center gap-5 px-5 py-5">
        <div
          className="flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-muted"
          aria-hidden
        >
          {pipeline
            .filter((row) => row.count > 0)
            .map((row) => (
              <span
                key={row.status}
                className={cn("h-full", DOT_CLASS[row.status])}
                style={{ width: `${(row.count / Math.max(1, total)) * 100}%` }}
              />
            ))}
        </div>
        <ul
          className="grid grid-cols-2 gap-x-6 gap-y-3"
          aria-label={t("label")}
        >
          {pipeline.map((row) => (
            <li
              key={row.status}
              className="flex min-w-0 items-center gap-2 text-sm"
            >
              <span
                className={cn(
                  "size-2 shrink-0 rounded-full",
                  DOT_CLASS[row.status],
                )}
                aria-hidden
              />
              <span className="truncate text-muted-foreground">
                {tStatus(row.status)}
              </span>
              <span className="ml-auto font-mono tabular-nums">
                {row.count}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </DashboardCard>
  );
}
