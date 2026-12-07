"use client";

import { ArrowRight, Check } from "lucide-react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";

import { DOT, noon, TEXT } from "@/components/calendar/event-style";
import { Button } from "@/components/ui/button";
import type { CalendarEvent } from "@/lib/calendar";
import { cn } from "@/lib/utils";

/** Checklist items shown before "View all". */
const CHECKLIST = 3;

/**
 * Every detail of one calendar event: time, what it is, the application,
 * format, interviewer and prep, its actions and the prep checklist. Search
 * results also show the date, with a button that opens that day.
 */
export function EventCard({
  event,
  timeZone,
  onGoToDay,
}: {
  event: CalendarEvent;
  timeZone: string;
  /** Search results only: shows the date and opens that day. */
  onGoToDay?: (day: string) => void;
}) {
  const t = useTranslations("calendar");
  const tType = useTranslations("enums.interviewType");
  const tFormat = useTranslations("enums.interviewFormat");
  const format = useFormatter();

  const app = event.application;
  const interview = event.interview;
  const done = interview?.checklist.filter((i) => i.done).length ?? 0;
  const total = interview?.checklist.length ?? 0;

  return (
    <article
      className={cn(
        "grid gap-3 rounded-lg border p-3",
        event.past && "bg-foreground/[0.02]",
      )}
    >
      {onGoToDay && (
        <button
          type="button"
          onClick={() => onGoToDay(event.day)}
          className="group -mx-1 -mt-1 flex items-center justify-between gap-2 rounded-md px-1 py-0.5 text-left text-xs font-medium outline-none hover:bg-foreground/[0.04] focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="first-letter:uppercase">
            {format.dateTime(noon(event.day), {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
              timeZone: "UTC",
            })}
          </span>
          <span className="flex items-center gap-1 text-muted-foreground group-hover:text-foreground">
            {t("search.goToDay")}
            <ArrowRight className="size-3" aria-hidden />
          </span>
        </button>
      )}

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
        <h3 className="text-sm font-medium">
          {event.kind === "interview"
            ? interview?.type
              ? t("event.interview", { type: tType(interview.type) })
              : t("event.interviewDefault")
            : t(`event.${event.kind}`)}
        </h3>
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
            {event.manual ? t("panel.addedByYou") : t("panel.automatic")}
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
              <li key={item.id} className="flex items-center gap-2 text-sm">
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
    </article>
  );
}
