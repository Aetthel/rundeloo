"use client";

import { useFormatter, useTranslations } from "next-intl";

import { ChipLabel } from "@/components/calendar/chip-label";
import { chipOf, noon, textOf } from "@/components/calendar/event-style";
import { type CalendarEvent, overlapLanes, timeIn } from "@/lib/calendar";
import { cn } from "@/lib/utils";

/** Default working hours shown; they stretch to fit earlier or later interviews. */
const FIRST_HOUR = 8;
const LAST_HOUR = 20;
/** One hour is 3rem tall (h-12). */
const HOUR_REM = 3;

/**
 * Week grid (screen 11, week view): deadlines and follow-ups in an all-day
 * row, interviews placed at their time (one hour tall) in the user's time
 * zone, and a line for the current time today.
 */
export function WeekView({
  days,
  today,
  selected,
  events,
  timeZone,
  now,
  onSelect,
}: {
  days: string[];
  today: string;
  selected: string;
  events: CalendarEvent[];
  timeZone: string;
  now: Date;
  onSelect: (day: string) => void;
}) {
  const t = useTranslations("calendar");
  const tType = useTranslations("enums.interviewType");
  const format = useFormatter();

  const timed = events.filter((event) => event.at);
  const allDay = events.filter((event) => !event.at);
  const hours = timed.map((event) => timeIn(event.at as string, timeZone));
  const first = Math.min(FIRST_HOUR, ...hours.map(Math.floor));
  const last = Math.max(LAST_HOUR, ...hours.map((h) => Math.ceil(h + 1)));
  const slots = Array.from({ length: last - first }, (_, i) => first + i);
  const nowHour = timeIn(now.toISOString(), timeZone);

  const columns = "grid grid-cols-[3.5rem_repeat(7,minmax(0,1fr))]";
  const label = (day: string) =>
    format.dateTime(noon(day), {
      weekday: "long",
      day: "numeric",
      month: "long",
      timeZone: "UTC",
    });

  return (
    // Fits from 1024px up; narrower screens swipe it sideways, with no bar.
    <div className="scrollbar-none overflow-x-auto">
      <div className="min-w-xl">
        {/* Day headers: each selects its day. */}
        <div className={cn(columns, "border-b")}>
          <span />
          {days.map((day) => {
            const isToday = day === today;
            return (
              <button
                key={day}
                type="button"
                onClick={() => onSelect(day)}
                aria-pressed={day === selected}
                aria-current={isToday ? "date" : undefined}
                aria-label={t("dayLabel", {
                  date: label(day),
                  count: events.filter((e) => e.day === day).length,
                })}
                className={cn(
                  "flex items-center gap-2 border-l px-2 py-2 text-left outline-none hover:bg-foreground/[0.03] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                  day === selected && "ring-2 ring-foreground ring-inset",
                )}
              >
                <span className="font-mono text-2xs tracking-wide text-muted-foreground uppercase">
                  {format.dateTime(noon(day), {
                    weekday: "short",
                    timeZone: "UTC",
                  })}
                </span>
                <span
                  className={cn(
                    "flex h-6 min-w-6 items-center justify-center rounded-md px-1 font-mono text-xs font-medium tabular-nums",
                    isToday && "bg-primary text-primary-foreground",
                  )}
                >
                  {Number(day.slice(8))}
                </span>
              </button>
            );
          })}
        </div>

        {/* All-day row: deadlines and follow-ups. */}
        <div className={cn(columns, "min-h-12 border-b")}>
          {/* No label: the legend explains the chips of this row. */}
          <span aria-hidden />
          {days.map((day) => (
            <div key={day} className="grid content-start gap-1 border-l p-1">
              {allDay
                .filter((event) => event.day === day)
                .map((event) => (
                  <button
                    key={event.id}
                    type="button"
                    onClick={() => onSelect(day)}
                    className={cn(
                      "flex min-w-0 items-center gap-1 rounded-sm border-l-2 px-1.5 py-0.5 text-left text-2xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      chipOf(event),
                    )}
                  >
                    <ChipLabel event={event} />
                  </button>
                ))}
            </div>
          ))}
        </div>

        {/* Time grid. */}
        <div className={columns}>
          <div>
            {slots.map((hour) => (
              <div
                key={hour}
                className="h-12 px-2 text-right font-mono text-2xs text-muted-foreground"
              >
                {String(hour).padStart(2, "0")}:00
              </div>
            ))}
          </div>
          {days.map((day) => (
            <div
              key={day}
              className={cn(
                "relative border-l",
                day === today && "bg-foreground/[0.02]",
              )}
            >
              {slots.map((hour) => (
                <div key={hour} className="h-12 border-b border-dashed" />
              ))}

              {day === today && nowHour >= first && nowHour < last && (
                <span
                  aria-hidden
                  className="absolute inset-x-0 z-10 h-0.5 bg-destructive"
                  style={{ top: `${(nowHour - first) * HOUR_REM}rem` }}
                />
              )}

              {(() => {
                const dayTimed = timed.filter((event) => event.day === day);
                const lanes = overlapLanes(
                  dayTimed.map((event) => ({
                    id: event.id,
                    hour: timeIn(event.at as string, timeZone),
                  })),
                );
                return dayTimed.map((event) => {
                  const hour = timeIn(event.at as string, timeZone);
                  const { lane, lanes: count } = lanes[event.id];
                  return (
                    <button
                      key={event.id}
                      type="button"
                      onClick={() => onSelect(day)}
                      className={cn(
                        "absolute grid content-start gap-0.5 overflow-hidden rounded-md border-l-2 px-1.5 py-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        chipOf(event),
                      )}
                      style={{
                        top: `${(hour - first) * HOUR_REM}rem`,
                        height: `${HOUR_REM - 0.25}rem`,
                        left: `calc(${(lane / count) * 100}% + 0.25rem)`,
                        width: `calc(${100 / count}% - 0.5rem)`,
                      }}
                    >
                      {/* One visible line: the type wraps to a hidden second
                          line when it doesn't fit whole next to the time. */}
                      <span
                        className={cn(
                          "flex h-4 flex-wrap overflow-hidden font-mono text-2xs leading-4 font-medium",
                          textOf(event),
                        )}
                      >
                        <span className="sr-only">
                          {t(`filters.${event.kind}`)}:{" "}
                        </span>
                        <span>
                          {format.dateTime(new Date(event.at as string), {
                            hour: "2-digit",
                            minute: "2-digit",
                            timeZone,
                          })}
                        </span>
                        {event.interview?.type && (
                          <span className="whitespace-pre">
                            {` · ${tType(event.interview.type)}`}
                          </span>
                        )}
                      </span>
                      <span className="truncate text-xs font-medium">
                        {event.application.company.name}
                      </span>
                    </button>
                  );
                });
              })()}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
