import {
  BellRing,
  CalendarClock,
  CircleCheck,
  Handshake,
  NotebookPen,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";

import {
  CardEmpty,
  DashboardCard,
  PrepBar,
} from "@/components/dashboard/dashboard-card";
import type { Clock, DashboardInterview, TodayItem } from "@/lib/dashboard";
import { dayIn } from "@/lib/dates";
import { cn } from "@/lib/utils";

/** Rows before the rest go behind the footer link. */
const ROWS = 5;
const DAY = 86_400_000;

/** "Technical" → "technical" inside a sentence; acronyms ("HR") stay. */
const inSentence = (label: string) =>
  label === label.toUpperCase()
    ? label
    : label.charAt(0).toLocaleLowerCase() + label.slice(1);

type Row = {
  key: string;
  href: string;
  lead: { icon: LucideIcon; tone: string } | { time: string };
  text: string;
  detail: string;
  prep?: { done: number; total: number; label: string };
  cta: string;
};

/**
 * "Today" (screen 07): only what asks for the user today, each row with the
 * one action it needs. Interviews later today show their prep.
 */
export async function TodayCard({
  items,
  clock,
}: {
  items: TodayItem[];
  clock: Clock;
}) {
  const [t, tType, format] = await Promise.all([
    getTranslations("dashboard.today"),
    getTranslations("enums.interviewType"),
    getFormatter(),
  ]);
  const type = (value: DashboardInterview["type"]) =>
    value ? inSentence(tType(value)) : null;
  const hidden = items.length - ROWS;
  const today = dayIn(clock.now, clock.timeZone);

  const rows: Row[] = items.slice(0, ROWS).map((item) => {
    switch (item.kind) {
      case "interview": {
        const { app, interview } = item.item;
        const kind = type(interview.type);
        const { pending, total } = interview.prep;
        return {
          key: `interview-${interview.id}`,
          href: `/interviews/${interview.id}/prep`,
          lead: {
            time: format.dateTime(new Date(interview.scheduledAt), {
              hour: "2-digit",
              minute: "2-digit",
              timeZone: clock.timeZone,
            }),
          },
          text: kind
            ? t("interview", { type: kind, company: app.company.name })
            : t("interviewGeneric", { company: app.company.name }),
          detail: app.roleTitle,
          prep:
            total > 0
              ? {
                  done: total - pending,
                  total,
                  label: t("prep", { done: total - pending, total }),
                }
              : undefined,
          cta: t("interviewCta"),
        };
      }
      case "offer":
        return {
          key: `offer-${item.app.id}`,
          href: `/applications/${item.app.id}`,
          lead: {
            icon: Handshake,
            tone: "bg-status-offer-subtle text-status-offer",
          },
          text: t("offer", { company: item.app.company.name }),
          detail: item.app.roleTitle,
          cta: t("offerCta"),
        };
      case "logInterview": {
        const { app, interview } = item.item;
        const kind = type(interview.type);
        return {
          key: `log-${interview.id}`,
          href: `/interviews/${interview.id}/log`,
          lead: {
            icon: NotebookPen,
            tone: "bg-status-interview-subtle text-status-interview",
          },
          text: kind
            ? t("logInterview", { type: kind, company: app.company.name })
            : t("logInterviewGeneric", { company: app.company.name }),
          detail: format.dateTime(new Date(interview.scheduledAt), {
            weekday: "long",
            day: "numeric",
            month: "short",
            timeZone: clock.timeZone,
          }),
          cta: t("logInterviewCta"),
        };
      }
      case "followUp":
        return {
          key: `follow-${item.app.id}`,
          href: `/applications/${item.app.id}`,
          lead: {
            icon: BellRing,
            tone: "bg-status-applied-subtle text-status-applied",
          },
          // A stored follow-up keeps its own text and says how late it is;
          // the automatic one counts the days since applying.
          text:
            item.message || t("followUp", { company: item.app.company.name }),
          detail:
            item.message === null
              ? t("followUpDetail", {
                  days: Math.round(
                    (clock.now.getTime() -
                      new Date(`${item.app.appliedAt}T12:00:00Z`).getTime()) /
                      DAY,
                  ),
                })
              : item.since < today
                ? t("followUpOverdue", {
                    days: Math.round(
                      (Date.parse(today) - Date.parse(item.since)) / DAY,
                    ),
                  })
                : t("followUpDueToday"),
          cta: t("followUpCta"),
        };
      case "deadline":
        return {
          key: `deadline-${item.app.id}`,
          href: `/applications/${item.app.id}`,
          lead: {
            icon: CalendarClock,
            tone: "bg-deadline-subtle text-deadline",
          },
          text: t("deadline", { company: item.app.company.name }),
          detail: item.app.roleTitle,
          cta: t("deadlineCta"),
        };
    }
  });

  return (
    <DashboardCard
      id="today-title"
      title={t("title")}
      aside={items.length > 0 ? items.length : undefined}
      footer={{
        href: "/applications?view=table",
        label: hidden > 0 ? t("more", { count: hidden }) : t("all"),
      }}
    >
      {rows.length === 0 ? (
        <CardEmpty
          icon={
            <CircleCheck className="size-5 text-status-offer" aria-hidden />
          }
          title={t("emptyTitle")}
          body={t("emptyBody")}
        />
      ) : (
        <ul className="divide-y">
          {rows.map((row) => (
            <li key={row.key}>
              <Link
                href={row.href}
                className="group flex items-center gap-3 px-5 py-3 outline-none hover:bg-foreground/[0.03] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
              >
                {"time" in row.lead ? (
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-status-interview-subtle font-mono text-2xs font-medium text-status-interview tabular-nums">
                    {row.lead.time}
                  </span>
                ) : (
                  <span
                    className={cn(
                      "flex size-8 shrink-0 items-center justify-center rounded-lg",
                      row.lead.tone,
                    )}
                  >
                    <row.lead.icon className="size-4" aria-hidden />
                  </span>
                )}
                <span className="grid min-w-0 flex-1 gap-0.5">
                  <span className="line-clamp-2 text-sm">{row.text}</span>
                  <span className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
                    <span className="truncate">{row.detail}</span>
                    {row.prep && (
                      <span className="flex shrink-0 items-center gap-1.5">
                        <span className="w-12">
                          <PrepBar {...row.prep} />
                        </span>
                        <span className="font-mono tabular-nums">
                          {row.prep.done}/{row.prep.total}
                        </span>
                      </span>
                    )}
                  </span>
                </span>
                <span className="shrink-0 rounded-md border px-2 py-1 text-xs font-medium transition-colors group-hover:bg-foreground group-hover:text-background">
                  {row.cta}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {/* A short list ends with a quiet note instead of a blank gap. */}
      {rows.length > 0 && hidden <= 0 && (
        <p className="flex flex-1 items-center justify-center gap-2 border-t px-5 py-4 text-xs text-muted-foreground">
          <CircleCheck className="size-3.5 text-status-offer" aria-hidden />
          {t("allDone")}
        </p>
      )}
    </DashboardCard>
  );
}
