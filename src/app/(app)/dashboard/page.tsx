import { Plus } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { CreateFromDashboard } from "@/components/dashboard/create-from-dashboard";
import { FunnelCard } from "@/components/dashboard/funnel-card";
import { MetricRow } from "@/components/dashboard/metric-row";
import { NextInterviews } from "@/components/dashboard/next-interviews";
import { PipelineCard } from "@/components/dashboard/pipeline-card";
import { TodayCard } from "@/components/dashboard/today-card";
import { EmptyState } from "@/components/shared/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import {
  type Clock,
  conversion,
  metricTrends,
  nextInterviews,
  partOfDay,
  pipelineCounts,
  todayItems,
} from "@/lib/dashboard";
import { getShellUser } from "@/server/account/queries";
import { listCompanies } from "@/server/companies/queries";
import { loadDashboard } from "@/server/dashboard/queries";

/** Interviews listed after today's. */
const NEXT = 3;

/**
 * Dashboard (screen 07): today at a glance. What asks for the user today and
 * the next few interviews, then how the search converts and evolves.
 */
export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  const [t, tNav, format, user, data, companies] = await Promise.all([
    getTranslations("dashboard"),
    getTranslations("nav"),
    getFormatter(),
    getShellUser(),
    loadDashboard(),
    listCompanies(),
  ]);
  const apps = data.applications;
  const clock: Clock = {
    now: new Date(),
    timeZone: data.timeZone,
    weekStartsOn: data.weekStartsOn,
  };

  const today = todayItems(apps, clock);
  const part = partOfDay(clock);
  const firstName = user.name?.trim().split(/\s+/)[0];

  return (
    <>
      <h1 className="sr-only">{tNav("items.dashboard")}</h1>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="grid gap-1">
          <p className="font-mono text-2xs tracking-wide text-muted-foreground uppercase">
            {format.dateTime(clock.now, {
              weekday: "long",
              day: "numeric",
              month: "long",
              timeZone: clock.timeZone,
            })}
          </p>
          <p className="text-2xl font-semibold tracking-tight">
            {firstName
              ? t(`greeting.${part}`, { name: firstName })
              : t(`greetingAnonymous.${part}`)}
          </p>
          {apps.length > 0 && (
            <p className="text-sm text-muted-foreground">
              {t("summary", { count: today.length })}
            </p>
          )}
        </div>
        <CreateFromDashboard
          companies={companies
            .map(({ id, name, logo }) => ({ id, name, logo }))
            .sort((a, b) => a.name.localeCompare(b.name))}
        />
      </header>

      {apps.length === 0 ? (
        <EmptyState
          icon={Plus}
          title={t("emptyTitle")}
          description={t("emptyBody")}
        />
      ) : (
        <div className="grid gap-6">
          <div className="grid items-stretch gap-6 lg:grid-cols-2">
            <TodayCard items={today} clock={clock} />
            <NextInterviews
              items={nextInterviews(apps, clock, NEXT)}
              clock={clock}
            />
          </div>
          <MetricRow trends={metricTrends(apps, clock)} />
          <div className="grid items-stretch gap-6 lg:grid-cols-2">
            <FunnelCard
              counts={conversion(apps, clock.now, clock.timeZone).counts}
            />
            <PipelineCard pipeline={pipelineCounts(apps)} />
          </div>
        </div>
      )}
    </>
  );
}

function DashboardSkeleton() {
  return (
    <>
      <div className="mb-6 flex items-end justify-between gap-4">
        <div className="grid gap-2">
          <Skeleton className="h-3 w-32 rounded-lg" />
          <Skeleton className="h-7 w-64 rounded-lg" />
          <Skeleton className="h-4 w-80 rounded-lg" />
        </div>
        <Skeleton className="h-8 w-36 rounded-lg" />
      </div>
      <div className="grid gap-6">
        <div className="grid gap-6 lg:grid-cols-2">
          <Skeleton className="h-72 rounded-xl" />
          <Skeleton className="h-72 rounded-xl" />
        </div>
        <Skeleton className="h-32 rounded-xl" />
        <div className="grid gap-6 lg:grid-cols-2">
          <Skeleton className="h-60 rounded-xl" />
          <Skeleton className="h-60 rounded-xl" />
        </div>
      </div>
    </>
  );
}
