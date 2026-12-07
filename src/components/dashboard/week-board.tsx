"use client";

import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";

import { CompanyLogo } from "@/components/companies/company-logo";
import type {
  Count,
  EventKind,
  MetricKey,
  Week,
  WeekEvent,
} from "@/lib/dashboard";
import { cn } from "@/lib/utils";

/** Events per day before "+N more". */
const PER_DAY = 4;

const METRICS: readonly MetricKey[] = [
  "interview",
  "followUp",
  "deadline",
  "applied",
  "prep",
];

// Full class names so Tailwind can see them.
const DOT: Record<MetricKey, string> = {
  interview: "bg-status-interview",
  followUp: "bg-status-applied",
  deadline: "bg-deadline",
  applied: "bg-status-saved",
  prep: "bg-foreground",
};
const CHIP: Record<EventKind, string> = {
  interview: "border-status-interview bg-status-interview-subtle",
  followUp: "border-status-applied bg-status-applied-subtle",
  deadline: "border-deadline bg-deadline-subtle",
  applied: "border-status-saved bg-status-saved-subtle",
};
const LABEL: Record<EventKind, string> = {
  interview: "text-status-interview",
  followUp: "text-status-applied",
  deadline: "text-deadline",
  applied: "text-status-saved",
};

/** True when the event is what the chosen metric counts. */
function matches(event: WeekEvent, filter: MetricKey) {
  return filter === "prep" ? event.prepPending > 0 : event.kind === filter;
}

/**
 * The dashboard's centre (screen 07): the five metrics on top double as
 * filters of the seven days below. Picking one dims everything else on the
 * board, so the number and what it counts are always side by side.
 */
export function WeekBoard({
  week,
  metrics,
  timeZone,
  footer,
}: {
  week: Week;
  metrics: Record<MetricKey, Count>;
  timeZone: string;
  footer: ReactNode;
}) {
  const t = useTranslations("dashboard");
  const tType = useTranslations("enums.interviewType");
  const format = useFormatter();
  const [filter, setFilter] = useState<MetricKey | null>(null);

  const noon = (day: string) => new Date(`${day}T12:00:00Z`);
  const time = (iso: string) =>
    format.dateTime(new Date(iso), {
      hour: "2-digit",
      minute: "2-digit",
      timeZone,
    });

  return (
    <section
      aria-labelledby="week-title"
      className="overflow-hidden rounded-xl border surface"
    >
      <h2 id="week-title" className="sr-only">
        {t("week.title")}
      </h2>

      <div
        role="group"
        aria-label={t("week.filterLabel")}
        className="grid grid-cols-2 border-b sm:grid-cols-5"
      >
        {METRICS.map((key) => {
          const active = filter === key;
          const count = metrics[key];
          return (
            <button
              key={key}
              type="button"
              aria-pressed={active}
              onClick={() => setFilter(active ? null : key)}
              className={cn(
                "group relative grid gap-1 border-r border-b px-5 py-4 text-left transition-colors outline-none last:col-span-2 last:border-r-0 even:border-r-0 hover:bg-foreground/[0.03] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset sm:border-b-0 sm:last:col-span-1 sm:even:border-r",
                active && "bg-foreground/[0.04]",
              )}
            >
              <span className="flex items-center gap-2 text-xs text-muted-foreground">
                <span
                  className={cn("size-2 rounded-full", DOT[key])}
                  aria-hidden
                />
                {t(`kinds.${key}`)}
              </span>
              <span
                className={cn(
                  "font-mono text-3xl font-medium tracking-tight tabular-nums",
                  count.week === 0 && "text-muted-foreground",
                )}
              >
                {count.week}
              </span>
              <span className="text-xs text-muted-foreground">
                {t("week.today", { count: count.today })}
              </span>
              {/* Underline of the chosen metric. */}
              <span
                aria-hidden
                className={cn(
                  "absolute inset-x-5 bottom-0 h-0.5 rounded-full",
                  active ? DOT[key] : "bg-transparent",
                )}
              />
            </button>
          );
        })}
      </div>

      {week.events.length === 0 && (
        <p className="border-b px-5 py-3 text-sm text-muted-foreground">
          {t("week.empty")}
        </p>
      )}

      <ol className="grid md:grid-cols-7 md:divide-x">
        {week.days.map((day) => {
          const events = week.events.filter((event) => event.day === day);
          const isToday = day === week.today;
          const isPast = day < week.today;
          const shown = events.slice(0, PER_DAY);
          return (
            <li
              key={day}
              aria-current={isToday ? "date" : undefined}
              className={cn(
                "grid content-start gap-2 border-b p-3 md:min-h-56 md:border-b-0",
                // On phones, only days with something on them (and today).
                events.length === 0 && !isToday && "hidden md:grid",
                isToday && "bg-foreground/[0.02]",
              )}
            >
              <div className="flex items-baseline gap-2 md:grid md:gap-0.5">
                <span
                  className={cn(
                    "font-mono text-2xs tracking-wide uppercase",
                    isToday ? "text-foreground" : "text-muted-foreground",
                  )}
                >
                  {format.dateTime(noon(day), {
                    weekday: "short",
                    timeZone: "UTC",
                  })}
                </span>
                <span
                  className={cn(
                    "font-mono text-lg font-medium tabular-nums",
                    isPast && "text-muted-foreground",
                    isToday &&
                      "-ml-1.5 justify-self-start rounded-md bg-primary px-1.5 text-primary-foreground",
                  )}
                >
                  {format.dateTime(noon(day), {
                    day: "numeric",
                    timeZone: "UTC",
                  })}
                </span>
              </div>

              {events.length === 0 && isToday && (
                <p className="text-xs text-muted-foreground">
                  {t("week.nothingToday")}
                </p>
              )}

              <ul className="grid gap-1.5">
                {shown.map((event) => {
                  const dimmed = filter !== null && !matches(event, filter);
                  return (
                    <li key={event.id}>
                      <Link
                        href={event.href}
                        title={`${event.company.name} · ${event.roleTitle}`}
                        className={cn(
                          "grid gap-0.5 rounded-md border-l-2 px-2 py-1.5 transition-opacity outline-none hover:brightness-95 focus-visible:ring-2 focus-visible:ring-ring",
                          CHIP[event.kind],
                          event.past && "opacity-60",
                          dimmed && "opacity-20",
                        )}
                      >
                        <span
                          className={cn(
                            "truncate font-mono text-2xs font-medium",
                            LABEL[event.kind],
                          )}
                        >
                          {event.at && `${time(event.at)} · `}
                          {event.kind === "interview"
                            ? event.interviewType
                              ? t("event.interview", {
                                  type: tType(event.interviewType),
                                })
                              : t("event.interviewDefault")
                            : t(`event.${event.kind}`)}
                        </span>
                        <span className="flex min-w-0 items-center gap-1.5 text-xs font-medium">
                          <CompanyLogo
                            name={event.company.name}
                            logo={event.company.logo}
                            size="xs"
                          />
                          <span className="truncate">{event.company.name}</span>
                        </span>
                        {event.prepPending > 0 && (
                          <span className="truncate text-2xs text-muted-foreground">
                            {t("event.prepLeft", { count: event.prepPending })}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>

              {events.length > PER_DAY && (
                <Link
                  href="/calendar"
                  className="px-2 text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                >
                  {t("week.more", { count: events.length - PER_DAY })}
                </Link>
              )}
            </li>
          );
        })}
      </ol>

      {footer}
    </section>
  );
}
