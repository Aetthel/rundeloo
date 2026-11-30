import {
  BellRing,
  CalendarClock,
  ExternalLink,
  Lock,
  Sparkles,
  Video,
} from "lucide-react";
import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import { type ReactNode, Suspense } from "react";

import { daysUntil, URGENT_DAYS } from "@/components/applications/shared";
import { ActivityList } from "@/components/companies/activity-list";
import { SideSection, Stat } from "@/components/shared/detail-blocks";
import { isLinkedinUrl, LinkedinIcon } from "@/components/shared/linkedin-icon";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { FOLLOW_UP_DAYS, nextStepOf } from "@/lib/applications";
import { displayHost, initialsOf } from "@/lib/companies";
import { cn } from "@/lib/utils";
import { loadApplicationOr404 } from "@/server/applications/detail";

const SIDE_CONTACTS = 3;
const DAY = 86_400_000;

/**
 * Overview tab of an application (screen 10). Two containers: the main one
 * (stat strip, next interview, details, upcoming, notes) and the sticky side
 * one (contacts, activity, study path).
 */
export default function ApplicationOverviewPage({
  params,
}: PageProps<"/applications/[id]">) {
  return (
    <Suspense fallback={<OverviewSkeleton />}>
      <Overview params={params} />
    </Suspense>
  );
}

async function Overview({ params }: { params: Promise<{ id: string }> }) {
  const [app, t, tTable, tStatus, tMode, tType, tFormat, tRole, format] =
    await Promise.all([
      loadApplicationOr404(params),
      getTranslations("applications.detail"),
      getTranslations("applications.table"),
      getTranslations("enums.applicationStatus"),
      getTranslations("enums.workMode"),
      getTranslations("enums.interviewType"),
      getTranslations("enums.interviewFormat"),
      getTranslations("enums.contactRole"),
      getFormatter(),
    ]);
  const now = new Date();
  const day = (iso: string) =>
    format.dateTime(new Date(iso.length === 10 ? `${iso}T12:00:00` : iso), {
      day: "numeric",
      month: "short",
    });
  const longDay = (iso: string) =>
    format.dateTime(new Date(iso.length === 10 ? `${iso}T12:00:00` : iso), {
      dateStyle: "medium",
    });
  const muted = (text: string) => (
    <p className="text-sm text-muted-foreground">{text}</p>
  );

  const open = app.status === "saved" || app.status === "applied";
  const step = nextStepOf(app, now);
  const next = app.interviews.find(
    (interview) =>
      interview.status === "scheduled" &&
      interview.scheduledAt &&
      new Date(interview.scheduledAt) > now,
  );
  const daysLeft = open ? daysUntil(app.deadline, now) : null;

  // Upcoming: what has a date ahead, soonest first.
  const followUpAt =
    app.status === "applied" && app.appliedAt
      ? new Date(new Date(app.appliedAt).getTime() + FOLLOW_UP_DAYS * DAY)
      : null;
  const upcoming = [
    ...app.interviews
      .filter(
        (i) =>
          i.status === "scheduled" &&
          i.scheduledAt &&
          new Date(i.scheduledAt) > now,
      )
      .map((i) => ({
        id: i.id,
        at: new Date(i.scheduledAt as string),
        icon: Video,
        text: t("upcomingInterview", {
          type: i.type ? tType(i.type) : t("interview"),
        }),
      })),
    ...(daysLeft !== null && daysLeft >= 0
      ? [
          {
            id: "deadline",
            at: new Date(`${app.deadline}T23:59:59`),
            icon: CalendarClock,
            text: t("upcomingDeadline"),
          },
        ]
      : []),
    ...(followUpAt
      ? [
          {
            id: "follow-up",
            at: followUpAt,
            icon: BellRing,
            text: t("upcomingFollowUp"),
          },
        ]
      : []),
  ].sort((a, b) => a.at.getTime() - b.at.getTime());

  // Activity: status history and interviews done, newest first.
  const activity = [
    ...app.history.map((change) => ({
      id: change.id,
      at: change.at,
      text: change.from
        ? t("activityStatus", { status: tStatus(change.to) })
        : t("activityCreated", { status: tStatus(change.to) }),
    })),
    ...app.interviews
      .filter((i) => i.status === "done" && i.scheduledAt)
      .map((i) => ({
        id: i.id,
        at: i.scheduledAt as string,
        text: t("activityInterview", {
          type: i.type ? tType(i.type) : t("interview"),
        }),
      })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <section
        aria-label={t("tabs.overview")}
        className="overflow-hidden rounded-xl border surface"
      >
        <dl className="grid grid-cols-2 border-b sm:grid-cols-4">
          <Stat label={t("nextStep")}>
            <span className="block truncate text-base">
              {step
                ? tTable(`nextStep.${step.key}`, {
                    date: "date" in step ? day(step.date) : "",
                  })
                : t("nothingPending")}
            </span>
          </Stat>
          <Stat label={t("nextInterview")}>
            {next?.scheduledAt ? (
              <span className="text-base">
                {format.relativeTime(new Date(next.scheduledAt), now)}
              </span>
            ) : (
              <span className="text-base text-muted-foreground">
                {t("notScheduled")}
              </span>
            )}
          </Stat>
          <Stat label={t("applied")}>
            {app.appliedAt ? (
              <span className="text-base">{day(app.appliedAt)}</span>
            ) : (
              <span className="text-base text-muted-foreground">
                {t("notSent")}
              </span>
            )}
          </Stat>
          <Stat label={t("deadline")}>
            {app.deadline ? (
              <span
                className={cn(
                  "text-base",
                  daysLeft !== null &&
                    daysLeft >= 0 &&
                    daysLeft <= URGENT_DAYS &&
                    "text-destructive",
                )}
              >
                {day(app.deadline)}
              </span>
            ) : (
              <span className="text-base text-muted-foreground">
                {t("noDeadline")}
              </span>
            )}
          </Stat>
        </dl>

        {next?.scheduledAt && (
          <div className="flex flex-wrap items-center gap-4 border-b bg-foreground/[0.03] p-4">
            <span className="flex size-10 items-center justify-center rounded-lg border surface">
              <Video className="size-5" aria-hidden />
            </span>
            <div className="grid min-w-0 flex-1 gap-0.5">
              <h2 className="text-sm font-medium">
                {t("nextInterviewTitle", {
                  type: next.type ? tType(next.type) : t("interview"),
                })}
              </h2>
              <p className="text-sm text-muted-foreground">
                {format.dateTime(new Date(next.scheduledAt), {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
                {next.format && ` · ${tFormat(next.format)}`}
                {next.interviewer &&
                  ` · ${t("interviewWith", { name: next.interviewer })}`}
              </p>
            </div>
            <Button asChild size="sm">
              <Link href={`/applications/${app.id}/interviews`}>
                {t("prepare")}
              </Link>
            </Button>
          </div>
        )}

        {/* With nothing upcoming, details take the full width instead of
            leaving a half-empty column. */}
        <div
          className={cn(
            "grid border-b",
            upcoming.length > 0 && "sm:grid-cols-2 sm:divide-x",
          )}
        >
          <MainSection title={t("details")}>
            <dl
              className={cn(
                "grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm",
                upcoming.length === 0 &&
                  "md:grid-cols-[auto_1fr_auto_1fr] md:gap-x-6",
              )}
            >
              <Row label={t("company")}>
                <Link
                  href={`/companies/${app.company.id}`}
                  className="underline-offset-4 hover:underline"
                >
                  {app.company.name}
                </Link>
              </Row>
              {app.company.location && (
                <Row label={t("location")}>{app.company.location}</Row>
              )}
              <Row label={t("mode")}>
                {app.workMode ? tMode(app.workMode) : "—"}
              </Row>
              <Row label={t("appliedAt")}>
                {app.appliedAt ? longDay(app.appliedAt) : "—"}
              </Row>
              <Row label={t("firstResponse")}>
                {app.firstResponseAt ? longDay(app.firstResponseAt) : "—"}
              </Row>
              <Row label={t("deadlineFull")}>
                {app.deadline ? longDay(app.deadline) : "—"}
              </Row>
              {app.jobUrl && (
                <Row label={t("jobPosting")}>
                  <a
                    href={app.jobUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex max-w-full items-center gap-1.5 underline-offset-4 hover:underline"
                  >
                    {isLinkedinUrl(app.jobUrl) ? (
                      <LinkedinIcon className="size-3.5 shrink-0" />
                    ) : (
                      <ExternalLink className="size-3.5 shrink-0" aria-hidden />
                    )}
                    <span className="truncate">{displayHost(app.jobUrl)}</span>
                    <span className="sr-only">{t("opensInNewTab")}</span>
                  </a>
                </Row>
              )}
              <Row label={t("added")}>{longDay(app.createdAt)}</Row>
            </dl>
          </MainSection>

          {upcoming.length > 0 && (
            <MainSection title={t("upcoming")}>
              <ul className="grid gap-3">
                {upcoming.map((item) => (
                  <li key={item.id} className="flex items-center gap-3">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border">
                      <item.icon className="size-4" aria-hidden />
                    </span>
                    <div className="grid min-w-0 text-sm">
                      <span className="truncate">{item.text}</span>
                      <span className="text-xs text-muted-foreground">
                        {day(item.at.toISOString())} ·{" "}
                        {format.relativeTime(item.at, {
                          now,
                          unit: "day",
                        })}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </MainSection>
          )}
        </div>

        <MainSection title={t("notes")}>
          {app.notes ? (
            <p className="text-sm whitespace-pre-wrap">{app.notes}</p>
          ) : (
            muted(t("notesEmpty"))
          )}
        </MainSection>
      </section>

      <aside
        aria-label={t("summary")}
        className="divide-y overflow-hidden rounded-xl border surface lg:sticky lg:top-20"
      >
        <SideSection
          title={t("contacts")}
          action={
            app.contacts.length > 0 && (
              <Link
                href={`/companies/${app.company.id}/contacts`}
                className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              >
                {t("viewAll")}
              </Link>
            )
          }
        >
          {app.contacts.length === 0 ? (
            muted(t("contactsEmpty", { company: app.company.name }))
          ) : (
            <ul className="grid gap-3">
              {app.contacts.slice(0, SIDE_CONTACTS).map((contact) => (
                <li key={contact.id} className="flex items-center gap-3">
                  <Avatar className="size-8">
                    <AvatarFallback className="text-xs">
                      {initialsOf(contact.full_name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="grid min-w-0 text-sm">
                    <span className="truncate font-medium">
                      {contact.full_name}
                    </span>
                    {contact.contact_role && (
                      <span className="text-muted-foreground">
                        {tRole(contact.contact_role)}
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SideSection>

        <ActivityList
          title={t("activity")}
          events={activity.map((event) => ({
            id: event.id,
            text: event.text,
            when: format.relativeTime(new Date(event.at), now),
          }))}
        />

        <SideSection
          title={t("studyPath")}
          action={
            <span className="inline-flex items-center gap-1 font-mono text-2xs tracking-wide text-muted-foreground uppercase">
              <Lock className="size-3" aria-hidden />
              Pro
            </span>
          }
        >
          <p className="text-sm text-muted-foreground">{t("studyPathBody")}</p>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="justify-self-start"
          >
            <Link href={`/applications/${app.id}/study-path`}>
              <Sparkles aria-hidden />
              {t("studyPathCta")}
            </Link>
          </Button>
        </SideSection>
      </aside>
    </div>
  );
}

function MainSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="grid content-start gap-3 p-4">
      <h2 className="text-sm font-medium">{title}</h2>
      {children}
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 truncate">{children}</dd>
    </>
  );
}

function OverviewSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <Skeleton className="h-96 rounded-xl" />
      <Skeleton className="h-96 rounded-xl" />
    </div>
  );
}
