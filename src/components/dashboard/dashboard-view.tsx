import {
  BellRing,
  CalendarClock,
  ChevronRight,
  Lock,
  Video,
} from "lucide-react";
import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { DOT_CLASS } from "@/components/applications/shared";
import { CompanyLogo } from "@/components/companies/company-logo";
import { SideSection } from "@/components/shared/detail-blocks";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import {
  type Clock,
  type Count,
  type DashboardApplication,
  type DashboardInterview,
  dashboardMetrics,
  pipelineCounts,
  recentApplications,
  responseRate,
  upcomingEvents,
  upcomingInterviews,
} from "@/lib/dashboard";
import { addDays, dayIn } from "@/lib/dates";
import { cn } from "@/lib/utils";

const RECENT = 6;
const UPCOMING = 8;

/**
 * Dashboard (screen 07). Two containers like the detail screens: the main
 * one (metrics strip, next interview, pipeline, recent applications) and the
 * sticky side one (next 7 days, weekly summary). Dates are worked out and
 * shown in the user's time zone.
 */
export async function DashboardView({
  apps,
  clock,
  isPro,
}: {
  apps: DashboardApplication[];
  clock: Clock;
  isPro: boolean;
}) {
  const [t, tType, tFormat, tMode, format] = await Promise.all([
    getTranslations("dashboard"),
    getTranslations("enums.interviewType"),
    getTranslations("enums.interviewFormat"),
    getTranslations("enums.workMode"),
    getFormatter(),
  ]);
  const { now, timeZone } = clock;
  const metrics = dashboardMetrics(apps, clock);
  const next = upcomingInterviews(apps, now)[0];
  const pipeline = pipelineCounts(apps);
  const rate = responseRate(apps);
  const active = apps.filter((app) =>
    ["saved", "applied", "interview", "offer"].includes(app.status),
  ).length;
  const events = upcomingEvents(apps, clock);

  const today = dayIn(now, timeZone);
  const dayLabel = (day: string) =>
    day === today
      ? t("dayToday")
      : day === addDays(today, 1)
        ? t("dayTomorrow")
        : format.dateTime(new Date(`${day}T12:00:00Z`), {
            weekday: "short",
            day: "numeric",
            month: "short",
            timeZone: "UTC",
          });
  const time = (iso: string) =>
    format.dateTime(new Date(iso), {
      hour: "2-digit",
      minute: "2-digit",
      timeZone,
    });
  const typeOf = (type: DashboardInterview["type"]) =>
    type ? tType(type) : t("interview");

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <section
        aria-label={t("overview")}
        className="overflow-hidden rounded-xl border surface"
      >
        {/* Rules between cells come from the 1px gaps over the border color. */}
        <dl className="grid grid-cols-2 gap-px border-b bg-border sm:grid-cols-3 xl:grid-cols-5">
          <Metric label={t("metrics.interviews")} count={metrics.interviews} />
          <Metric label={t("metrics.followUps")} count={metrics.followUps} />
          <Metric label={t("metrics.deadlines")} count={metrics.deadlines} />
          <Metric label={t("metrics.applied")} count={metrics.applied} />
          <Metric
            className="col-span-2 xl:col-span-1"
            label={t("metrics.prepTasks")}
            count={metrics.prepTasks}
            note={
              metrics.prepTasks.next
                ? t("prepNext", {
                    company: metrics.prepTasks.next.app.company.name,
                  })
                : t("prepNone")
            }
          />
        </dl>

        {next && (
          <div className="flex flex-wrap items-center gap-4 border-b bg-foreground/[0.03] p-4">
            <CompanyLogo
              name={next.app.company.name}
              logo={next.app.company.logo}
            />
            <div className="grid min-w-60 flex-1 gap-0.5">
              <p className="font-mono text-2xs tracking-wide text-muted-foreground uppercase">
                {t("nextInterview")}
              </p>
              <h2 className="truncate text-sm font-medium">
                {t("nextInterviewTitle", {
                  type: typeOf(next.interview.type),
                  company: next.app.company.name,
                })}
              </h2>
              <p className="truncate text-sm text-muted-foreground">
                {format.dateTime(new Date(next.interview.scheduledAt), {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  hour: "2-digit",
                  minute: "2-digit",
                  timeZone,
                })}
                {" · "}
                {format.relativeTime(new Date(next.interview.scheduledAt), now)}
                {next.interview.format &&
                  ` · ${tFormat(next.interview.format)}`}
                {next.interview.interviewer &&
                  ` · ${t("interviewWith", { name: next.interview.interviewer })}`}
              </p>
            </div>
            <div className="flex items-center gap-4">
              {next.interview.prep.total > 0 && (
                <p className="text-xs text-muted-foreground">
                  {next.interview.prep.pending > 0
                    ? t("prepLeft", next.interview.prep)
                    : t("prepDone")}
                </p>
              )}
              <Button asChild size="sm">
                <Link href={`/applications/${next.app.id}/interviews`}>
                  {t("prepare")}
                </Link>
              </Button>
            </div>
          </div>
        )}

        <MainSection
          title={t("pipeline")}
          action={
            <p className="font-mono text-xs text-muted-foreground">
              {[
                t("total", { count: apps.length }),
                t("active", { count: active }),
                ...(rate === null
                  ? []
                  : [
                      t("responseRate", {
                        rate: format.number(rate, {
                          style: "percent",
                          maximumFractionDigits: 0,
                        }),
                      }),
                    ]),
              ].join(" · ")}
            </p>
          }
        >
          <PipelineBar pipeline={pipeline} label={t("pipelineLabel")} />
        </MainSection>

        <MainSection
          title={t("recent")}
          action={
            <Link
              href="/applications?view=table"
              className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              {t("viewAll")}
            </Link>
          }
        >
          <ul className="-mx-4 -mb-4 divide-y border-t">
            {recentApplications(apps, RECENT).map((app) => (
              <li key={app.id}>
                <Link
                  href={`/applications/${app.id}`}
                  className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5 hover:bg-foreground/[0.03] sm:grid-cols-[auto_minmax(0,1fr)_8rem_6rem_6rem]"
                >
                  <CompanyLogo
                    name={app.company.name}
                    logo={app.company.logo}
                  />
                  <span className="grid min-w-0 text-sm">
                    <span className="truncate font-medium">
                      {app.roleTitle}
                    </span>
                    <span className="truncate text-muted-foreground">
                      {app.company.name}
                    </span>
                  </span>
                  <StatusBadge status={app.status} />
                  <span className="hidden truncate text-sm text-muted-foreground sm:block">
                    {app.workMode ? tMode(app.workMode) : "—"}
                  </span>
                  <span className="hidden text-right font-mono text-xs text-muted-foreground sm:block">
                    {app.statusChangedAt
                      ? format.relativeTime(new Date(app.statusChangedAt), now)
                      : "—"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </MainSection>
      </section>

      <aside
        aria-label={t("upcoming")}
        className="divide-y overflow-hidden rounded-xl border surface lg:sticky lg:top-20"
      >
        <SideSection
          title={t("upcoming")}
          action={
            <Link
              href="/calendar"
              className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              {t("calendar")}
            </Link>
          }
        >
          {events.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("upcomingEmpty")}
            </p>
          ) : (
            <ul className="grid gap-1">
              {events.slice(0, UPCOMING).map((event) => {
                const app =
                  event.kind === "interview" ? event.item.app : event.app;
                const overdue = event.kind === "followUp" && event.overdue;
                const Icon =
                  event.kind === "interview"
                    ? Video
                    : event.kind === "deadline"
                      ? CalendarClock
                      : BellRing;
                return (
                  <li
                    key={`${event.kind}-${app.id}-${event.kind === "interview" ? event.item.interview.id : ""}`}
                  >
                    <Link
                      href={
                        event.kind === "interview"
                          ? `/applications/${app.id}/interviews`
                          : `/applications/${app.id}`
                      }
                      className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-foreground/[0.04]"
                    >
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border">
                        <Icon className="size-4" aria-hidden />
                      </span>
                      <span className="grid min-w-0 flex-1 text-sm">
                        <span className="truncate">
                          {event.kind === "interview"
                            ? t("eventInterview", {
                                type: typeOf(event.item.interview.type),
                              })
                            : event.kind === "deadline"
                              ? t("eventDeadline")
                              : t("eventFollowUp")}
                          <span className="text-muted-foreground">
                            {" · "}
                            {app.company.name}
                          </span>
                        </span>
                        <span
                          className={cn(
                            "text-xs text-muted-foreground",
                            overdue && "text-destructive",
                          )}
                        >
                          {overdue ? t("overdue") : dayLabel(event.day)}
                          {event.kind === "interview" && ` · ${time(event.at)}`}
                        </span>
                      </span>
                      <ChevronRight
                        className="size-4 shrink-0 text-muted-foreground"
                        aria-hidden
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </SideSection>

        <SideSection
          title={t("weeklySummary")}
          action={
            !isPro && (
              <span className="inline-flex items-center gap-1 font-mono text-2xs tracking-wide text-locked uppercase">
                <Lock className="size-3" aria-hidden />
                Pro
              </span>
            )
          }
        >
          <p className="text-sm text-muted-foreground">
            {t("weeklySummaryBody")}
          </p>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="justify-self-start"
          >
            <Link href="/weekly-summary">
              {isPro ? null : <Lock aria-hidden />}
              {isPro ? t("weeklySummaryOpen") : t("weeklySummaryCta")}
            </Link>
          </Button>
        </SideSection>
      </aside>
    </div>
  );
}

/** One cell of the metrics strip: today in big, this week below. */
async function Metric({
  label,
  count,
  note,
  className,
}: {
  className?: string;
  label: string;
  count: Count;
  note?: string;
}) {
  const t = await getTranslations("dashboard");
  return (
    <div
      className={cn("grid content-start gap-1 surface px-4 py-3", className)}
    >
      <dt className="font-mono text-2xs tracking-wide text-muted-foreground uppercase">
        {label}
      </dt>
      <dd className="flex items-baseline gap-1.5">
        <span
          className={cn(
            "font-mono text-2xl font-medium",
            count.today === 0 && "text-muted-foreground",
          )}
        >
          {count.today}
        </span>
        <span className="text-xs text-muted-foreground">{t("today")}</span>
      </dd>
      <dd className="text-xs text-muted-foreground">
        {t("thisWeek", { count: count.week })}
      </dd>
      {note && (
        <dd className="truncate text-xs text-muted-foreground">{note}</dd>
      )}
    </div>
  );
}

/** Funnel as one stacked bar plus a count per status, never color alone. */
async function PipelineBar({
  pipeline,
  label,
}: {
  pipeline: { status: keyof typeof DOT_CLASS; count: number }[];
  label: string;
}) {
  const tStatus = await getTranslations("enums.applicationStatus");
  const total = pipeline.reduce((sum, { count }) => sum + count, 0);

  return (
    <div className="grid gap-4">
      <div
        className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-muted"
        role="img"
        aria-label={`${label}: ${pipeline
          .map(({ status, count }) => `${tStatus(status)} ${count}`)
          .join(", ")}`}
      >
        {pipeline
          .filter(({ count }) => count > 0)
          .map(({ status, count }) => (
            <span
              key={status}
              className={cn("h-full", DOT_CLASS[status])}
              style={{ width: `${(count / total) * 100}%` }}
            />
          ))}
      </div>
      <ul className="grid grid-cols-3 gap-y-3 sm:grid-cols-6">
        {pipeline.map(({ status, count }) => (
          <li
            key={status}
            className={cn(
              "grid gap-0.5",
              (status === "on_hold" || status === "rejected") && "opacity-70",
            )}
          >
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span
                className={cn("size-1.5 rounded-full", DOT_CLASS[status])}
                aria-hidden
              />
              {tStatus(status)}
            </span>
            <span className="font-mono text-lg font-medium">{count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function MainSection({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="grid content-start gap-3 border-b p-4 last:border-b-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-medium">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
