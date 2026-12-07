import { Lock, Plus, Sparkles } from "lucide-react";
import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { CreateFromDashboard } from "@/components/dashboard/create-from-dashboard";
import { PipelinePanel } from "@/components/dashboard/pipeline-panel";
import { UpNext } from "@/components/dashboard/up-next";
import { WeekBoard } from "@/components/dashboard/week-board";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  attentionItems,
  type Clock,
  partOfDay,
  pipelineCounts,
  recentApplications,
  responseRate,
  upcomingInterviews,
  weekEvents,
  weekMetrics,
} from "@/lib/dashboard";
import { getShellUser } from "@/server/account/queries";
import { listCompanies } from "@/server/companies/queries";
import { loadDashboard } from "@/server/dashboard/queries";

const RECENT = 4;

/**
 * Dashboard (screen 07): the week ahead and the state of the search. A
 * greeting that sums the week up, the week board (metrics that filter the
 * seven days), then what's next and how the pipeline looks.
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

  const week = weekEvents(apps, clock);
  const metrics = weekMetrics(week);
  const next = upcomingInterviews(apps, clock.now)[0];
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
              {t("summary", {
                interviews: metrics.interview.week,
                followUps: metrics.followUp.week,
              })}
              {next &&
                ` ${t("summaryNext", {
                  company: next.app.company.name,
                  when: format.relativeTime(
                    new Date(next.interview.scheduledAt),
                    clock.now,
                  ),
                })}`}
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
          <WeekBoard
            week={week}
            metrics={metrics}
            timeZone={clock.timeZone}
            footer={
              <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-t px-5 py-3">
                <Sparkles
                  className="size-4 shrink-0 text-muted-foreground"
                  aria-hidden
                />
                <p className="min-w-0 flex-1 basis-64 text-sm">
                  <span className="font-medium">{t("summaryCard.title")}</span>
                  <span className="text-muted-foreground">
                    {" · "}
                    {t("summaryCard.body")}
                  </span>
                </p>
                <Button asChild variant="outline" size="sm">
                  <Link href="/weekly-summary">
                    {!user.isPro && (
                      <Lock className="text-locked" aria-hidden />
                    )}
                    {user.isPro ? t("summaryCard.open") : t("summaryCard.cta")}
                  </Link>
                </Button>
              </div>
            }
          />
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <UpNext
              next={next}
              attention={attentionItems(apps, clock)}
              clock={clock}
            />
            <PipelinePanel
              pipeline={pipelineCounts(apps)}
              rate={responseRate(apps)}
              recent={recentApplications(apps, RECENT)}
              now={clock.now}
            />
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
        <Skeleton className="h-96 rounded-xl" />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <Skeleton className="h-80 rounded-xl" />
          <Skeleton className="h-80 rounded-xl" />
        </div>
      </div>
    </>
  );
}
