"use client";

import { useFormatter, useTranslations } from "next-intl";

import { ChipLabel } from "@/components/calendar/chip-label";
import { CHIP, DOT, noon } from "@/components/calendar/event-style";
import type { CalendarEvent } from "@/lib/calendar";
import { cn } from "@/lib/utils";

/** Events per day before "+N more". */
const PER_DAY = 3;

/**
 * Month grid (screen 11): always six weeks, every cell the same height, so
 * the calendar never changes size. Each day is one button that selects it;
 * phones get colored dots instead of chips.
 */
export function MonthView({
  days,
  month,
  today,
  selected,
  events,
  timeZone,
  onSelect,
}: {
  days: string[];
  /** YYYY-MM of the month shown. */
  month: string;
  today: string;
  selected: string;
  events: CalendarEvent[];
  timeZone: string;
  onSelect: (day: string) => void;
}) {
  const t = useTranslations("calendar");
  const format = useFormatter();

  return (
    <div className="grid">
      <div className="grid grid-cols-7 border-b">
        {days.slice(0, 7).map((day) => (
          <span
            key={day}
            className="px-2 py-2 font-mono text-2xs tracking-wide text-muted-foreground uppercase"
          >
            {format.dateTime(noon(day), { weekday: "short", timeZone: "UTC" })}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7">
        {days.map((day, index) => {
          const dayEvents = events.filter((event) => event.day === day);
          const isToday = day === today;
          const isSelected = day === selected;
          const outside = !day.startsWith(month);
          const lastColumn = index % 7 === 6;
          const lastRow = index >= 35;
          return (
            <button
              key={day}
              type="button"
              onClick={() => onSelect(day)}
              aria-pressed={isSelected}
              aria-current={isToday ? "date" : undefined}
              aria-label={t("dayLabel", {
                date: format.dateTime(noon(day), {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  timeZone: "UTC",
                }),
                count: dayEvents.length,
              })}
              className={cn(
                "relative flex h-16 flex-col gap-1 overflow-hidden p-1.5 text-left outline-none hover:bg-foreground/[0.03] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset md:h-28 md:p-2",
                !lastColumn && "border-r",
                !lastRow && "border-b",
                outside && "bg-foreground/[0.02]",
                isSelected &&
                  "ring-2 ring-foreground ring-inset hover:bg-transparent",
              )}
            >
              <span className="flex items-center gap-1.5">
                <span
                  className={cn(
                    "flex h-6 min-w-6 items-center justify-center rounded-md px-1 font-mono text-xs font-medium tabular-nums",
                    outside && "text-muted-foreground",
                    isToday && "bg-primary text-primary-foreground",
                  )}
                >
                  {Number(day.slice(8))}
                </span>
                {isToday && (
                  <span className="hidden text-2xs font-medium md:inline">
                    {t("todayTag")}
                  </span>
                )}
              </span>

              {/* Phones: one dot per event, up to three. */}
              <span className="flex gap-1 px-1 md:hidden" aria-hidden>
                {dayEvents.slice(0, PER_DAY).map((event) => (
                  <span
                    key={event.id}
                    className={cn(
                      "size-1.5 rounded-full",
                      DOT[event.kind],
                      event.past && "opacity-50",
                    )}
                  />
                ))}
              </span>

              <span className="hidden min-w-0 gap-1 md:grid" aria-hidden>
                {dayEvents.slice(0, PER_DAY).map((event) => (
                  <span
                    key={event.id}
                    className={cn(
                      "flex min-w-0 items-center gap-1 rounded-sm border-l-2 px-1.5 py-0.5 text-2xs font-medium",
                      CHIP[event.kind],
                      event.past && "opacity-50",
                    )}
                  >
                    <ChipLabel event={event} timeZone={timeZone} />
                  </span>
                ))}
                {dayEvents.length > PER_DAY && (
                  <span className="px-1.5 text-2xs text-muted-foreground">
                    {t("more", { count: dayEvents.length - PER_DAY })}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
