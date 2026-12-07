"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { DOT, noon, TEXT } from "@/components/calendar/event-style";
import { Button } from "@/components/ui/button";
import type { CalendarEvent } from "@/lib/calendar";
import { cn } from "@/lib/utils";

/** Checklist items shown before "View all". */
const CHECKLIST = 3;

/**
 * Side panel of the calendar (screen 11): the selected day's events with
 * their actions, the prep checklist of interviews, and "+ Add to this day".
 */
export function DayPanel({
  day,
  events,
  upcoming,
  timeZone,
  addToDay,
  onSelect,
}: {
  day: string;
  events: CalendarEvent[];
  /** The next events after this day, so the panel is never left empty. */
  upcoming: CalendarEvent[];
  timeZone: string;
  addToDay: ReactNode;
  onSelect: (day: string) => void;
}) {
  const t = useTranslations("calendar");
  const tType = useTranslations("enums.interviewType");
  const tFormat = useTranslations("enums.interviewFormat");
  const format = useFormatter();

  return (
    // On wide screens the panel takes the grid's height and scrolls inside,
    // so a busy day never stretches the calendar.
    <aside
      aria-label={t("panel.label")}
      className="flex flex-col lg:absolute lg:inset-0"
    >
      <div
        aria-live="polite"
        className="flex flex-1 flex-col gap-4 p-4 lg:min-h-0 lg:overflow-y-auto"
      >
        <div className="grid gap-0.5">
          <h2 className="font-medium first-letter:uppercase">
            {format.dateTime(noon(day), {
              weekday: "long",
              day: "numeric",
              month: "long",
              timeZone: "UTC",
            })}
          </h2>
          <p className="text-xs text-muted-foreground">
            {t("panel.count", { count: events.length })}
          </p>
        </div>

        {events.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("panel.empty")}</p>
        ) : (
          <ul className="grid gap-3">
            {events.map((event) => {
              const app = event.application;
              const interview = event.interview;
              const done =
                interview?.checklist.filter((i) => i.done).length ?? 0;
              const total = interview?.checklist.length ?? 0;
              return (
                <li
                  key={event.id}
                  className={cn(
                    "grid gap-3 rounded-lg border p-3",
                    event.past && "bg-foreground/[0.02]",
                  )}
                >
                  <div className="grid gap-1">
                    <span
                      className={cn(
                        "flex items-center gap-1.5 font-mono text-2xs font-medium",
                        TEXT[event.kind],
                      )}
                    >
                      <span
                        className={cn("size-1.5 rounded-full", DOT[event.kind])}
                        aria-hidden
                      />
                      {event.at
                        ? format.dateTime(new Date(event.at), {
                            hour: "2-digit",
                            minute: "2-digit",
                            timeZone,
                          })
                        : t(`filters.${event.kind}`)}
                      {interview?.done && ` · ${t("panel.done")}`}
                    </span>
                    <span className="text-sm font-medium">
                      {event.kind === "interview"
                        ? interview?.type
                          ? t("event.interview", {
                              type: tType(interview.type),
                            })
                          : t("event.interviewDefault")
                        : t(`event.${event.kind}`)}
                    </span>
                    <Link
                      href={`/applications/${app.id}`}
                      className="truncate text-sm underline underline-offset-4 hover:text-muted-foreground"
                    >
                      {app.company.name} · {app.roleTitle}
                    </Link>
                    {interview && (
                      <span className="text-xs text-muted-foreground">
                        {[
                          interview.format && tFormat(interview.format),
                          interview.interviewer &&
                            t("panel.with", { name: interview.interviewer }),
                          total > 0 && t("panel.prep", { done, total }),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    )}
                    {event.kind === "followUp" && (
                      <span className="text-xs text-muted-foreground">
                        {event.manual
                          ? t("panel.addedByYou")
                          : t("panel.automatic")}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {event.kind === "interview" && !event.past && (
                      <Button asChild size="sm">
                        <Link href={`/applications/${app.id}/interviews`}>
                          {t("panel.prepare")}
                        </Link>
                      </Button>
                    )}
                    <Button asChild size="sm" variant="outline">
                      <Link href={`/applications/${app.id}`}>
                        {t("panel.viewApplication")}
                      </Link>
                    </Button>
                  </div>

                  {interview && total > 0 && !event.past && (
                    <div className="grid gap-2 border-t pt-3">
                      <span className="font-mono text-2xs tracking-wide text-muted-foreground uppercase">
                        {t("panel.checklist")}
                      </span>
                      <ul className="grid gap-1.5">
                        {interview.checklist.slice(0, CHECKLIST).map((item) => (
                          <li
                            key={item.id}
                            className="flex items-center gap-2 text-sm"
                          >
                            <span
                              className={cn(
                                "flex size-4 shrink-0 items-center justify-center rounded-sm border",
                                item.done &&
                                  "border-primary bg-primary text-primary-foreground",
                              )}
                              aria-hidden
                            >
                              {item.done && <Check className="size-3" />}
                            </span>
                            <span
                              className={cn(
                                "truncate",
                                item.done && "text-muted-foreground",
                              )}
                            >
                              <span className="sr-only">
                                {item.done ? `${t("panel.done")}: ` : ""}
                              </span>
                              {item.label}
                            </span>
                          </li>
                        ))}
                      </ul>
                      {total > CHECKLIST && (
                        <Link
                          href={`/applications/${app.id}/interviews`}
                          className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                        >
                          {t("panel.viewAll", { count: total })}
                        </Link>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        <div className="grid gap-2 border-t pt-4">
          <h3 className="font-mono text-2xs tracking-wide text-muted-foreground uppercase">
            {t("panel.upcoming")}
          </h3>
          {upcoming.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("panel.upcomingEmpty")}
            </p>
          ) : (
            <ul className="-mx-2 grid">
              {upcoming.map((event) => (
                <li key={event.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(event.day)}
                    className="flex w-full items-center gap-3 rounded-md px-2 py-1.5 text-left outline-none hover:bg-foreground/[0.04] focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="w-12 shrink-0 font-mono text-2xs text-muted-foreground uppercase">
                      {format.dateTime(noon(event.day), {
                        weekday: "short",
                        day: "numeric",
                        timeZone: "UTC",
                      })}
                    </span>
                    <span
                      className={cn(
                        "size-1.5 shrink-0 rounded-full",
                        DOT[event.kind],
                      )}
                      aria-hidden
                    />
                    <span className="grid min-w-0 text-sm">
                      <span className="truncate">
                        {event.kind === "interview"
                          ? event.interview?.type
                            ? t("event.interview", {
                                type: tType(event.interview.type),
                              })
                            : t("event.interviewDefault")
                          : t(`event.${event.kind}`)}
                      </span>
                      <span className="truncate text-xs text-muted-foreground">
                        {event.application.company.name}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <div className="border-t p-4">{addToDay}</div>
    </aside>
  );
}
