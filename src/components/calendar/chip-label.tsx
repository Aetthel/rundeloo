"use client";

import { BellRing, CalendarClock } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";

import { TEXT } from "@/components/calendar/event-style";
import type { CalendarEvent } from "@/lib/calendar";
import { cn } from "@/lib/utils";

/**
 * What a calendar chip says, short enough for a narrow cell: the time of an
 * interview, or an icon for deadlines and follow-ups, then the company. The
 * kind is also written out for screen readers, so color is never alone.
 */
export function ChipLabel({
  event,
  timeZone,
}: {
  event: CalendarEvent;
  timeZone?: string;
}) {
  const t = useTranslations("calendar");
  const format = useFormatter();
  const Icon = event.kind === "deadline" ? CalendarClock : BellRing;

  return (
    <>
      {event.kind === "interview" && event.at ? (
        <span className={cn("shrink-0 font-mono", TEXT[event.kind])}>
          {format.dateTime(new Date(event.at), {
            hour: "2-digit",
            minute: "2-digit",
            ...(timeZone && { timeZone }),
          })}
        </span>
      ) : (
        <Icon className={cn("size-3 shrink-0", TEXT[event.kind])} aria-hidden />
      )}
      <span className="sr-only">{t(`filters.${event.kind}`)}: </span>
      <span className="truncate">{event.application.company.name}</span>
    </>
  );
}
