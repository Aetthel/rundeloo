"use client";

import {
  ArrowRight,
  BellRing,
  CalendarClock,
  Check,
  ChevronDown,
} from "lucide-react";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";

import { noon, TEXT } from "@/components/calendar/event-style";
import { Button } from "@/components/ui/button";
import type { CalendarEvent } from "@/lib/calendar";
import { cn } from "@/lib/utils";

/** Checklist items shown before "View all". */
const CHECKLIST = 3;

/**
 * One calendar event in the side panel, as an accordion item: closed it is a
 * two-line row (when, what, where), so a busy day fits without scrolling;
 * open it adds format, interviewer, prep, actions and the prep checklist.
 * Search results also show the date and a button that opens that day.
 */
export function EventCard({
  event,
  timeZone,
  open,
  onToggle,
  onGoToDay,
}: {
  event: CalendarEvent;
  timeZone: string;
  open: boolean;
  onToggle: () => void;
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
  const detailsId = `event-${event.id}`;

  const Icon = event.kind === "deadline" ? CalendarClock : BellRing;
  const title =
    event.kind === "interview"
      ? interview?.type
        ? t("event.interview", { type: tType(interview.type) })
        : t("event.interviewDefault")
      : t(`event.${event.kind}`);

  return (
    <article
      className={cn("rounded-lg border", event.past && "bg-foreground/[0.02]")}
    >
      {/* Closed: one line, so a busy day still fits next to the grid. */}
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={detailsId}
        className="grid w-full gap-1 rounded-lg px-3 py-2 text-left outline-none hover:bg-foreground/[0.03] focus-visible:ring-2 focus-visible:ring-ring"
      >
        {onGoToDay && (
          <span className="font-mono text-2xs text-muted-foreground uppercase">
            {format.dateTime(noon(event.day), {
              weekday: "short",
              day: "numeric",
              month: "short",
              year: "numeric",
              timeZone: "UTC",
            })}
          </span>
        )}
        <span className="flex min-w-0 items-center gap-2 text-sm">
          {event.at ? (
            <span
              className={cn(
                "shrink-0 font-mono text-xs font-medium",
                TEXT[event.kind],
              )}
            >
              {format.dateTime(new Date(event.at), {
                hour: "2-digit",
                minute: "2-digit",
                timeZone,
              })}
            </span>
          ) : (
            <Icon
              className={cn("size-3.5 shrink-0", TEXT[event.kind])}
              aria-hidden
            />
          )}
          <span className="sr-only">{t(`filters.${event.kind}`)}: </span>
          <span className="min-w-0 flex-1 truncate">
            <span className="font-medium">{title}</span>
            <span className="text-muted-foreground"> · {app.company.name}</span>
          </span>
          <ChevronDown
            className={cn(
              "size-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none",
              open && "rotate-180",
            )}
            aria-hidden
          />
        </span>
      </button>

      {open && (
        <div id={detailsId} className="grid gap-3 px-3 pb-3">
          <Link
            href={`/applications/${app.id}`}
            className="truncate text-sm underline underline-offset-4 hover:text-muted-foreground"
          >
            {app.company.name} · {app.roleTitle}
          </Link>
          {interview && (
            <span className="text-xs text-muted-foreground">
              {[
                interview.done && t("panel.done"),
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
            {onGoToDay && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => onGoToDay(event.day)}
              >
                {t("search.goToDay")}
                <ArrowRight aria-hidden />
              </Button>
            )}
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
        </div>
      )}
    </article>
  );
}
