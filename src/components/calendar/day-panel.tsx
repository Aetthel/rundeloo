"use client";

import { useFormatter, useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";

import { EventCard } from "@/components/calendar/event-card";
import { DOT, noon } from "@/components/calendar/event-style";
import type { CalendarEvent } from "@/lib/calendar";
import { cn } from "@/lib/utils";

// Full class names so Tailwind can see them.
const BESIDE = {
  lg: {
    aside: "lg:absolute lg:inset-0",
    body: "lg:min-h-0 lg:overflow-y-auto",
  },
  xl: {
    aside: "xl:absolute xl:inset-0",
    body: "xl:min-h-0 xl:overflow-y-auto",
  },
} as const;

/** Up to this many events in a day, the panel also shows "Coming up". */
const UPCOMING_UNTIL = 1;

/**
 * Side panel of the calendar (screen 11): the selected day's events with
 * their actions, the prep checklist of interviews, and "+ Add to this day".
 * Events are an accordion with one open at a time, so the panel fits next to
 * the grid without its own scroll fighting the page's.
 */
export function DayPanel({
  day,
  events,
  upcoming,
  timeZone,
  addToDay,
  onSelect,
  search,
  besideFrom,
}: {
  day: string;
  events: CalendarEvent[];
  /** The next events after this day, so the panel is never left empty. */
  upcoming: CalendarEvent[];
  timeZone: string;
  addToDay: ReactNode;
  onSelect: (day: string) => void;
  /** While the user searches, the panel lists the results instead. */
  search: { query: string; results: CalendarEvent[] } | null;
  /** Breakpoint from which the panel sits beside the grid, not below. */
  besideFrom: keyof typeof BESIDE;
}) {
  const t = useTranslations("calendar");
  const tType = useTranslations("enums.interviewType");
  const format = useFormatter();
  const [open, toggle] = useAccordion(events);

  return (
    // On wide screens the panel takes the grid's height and scrolls inside,
    // so a busy day never stretches the calendar.
    <aside
      aria-label={t("panel.label")}
      className={cn("flex flex-col", BESIDE[besideFrom].aside)}
    >
      <div
        aria-live="polite"
        className={cn(
          "flex flex-1 flex-col gap-4 p-4",
          BESIDE[besideFrom].body,
        )}
      >
        {search ? (
          <SearchResults
            query={search.query}
            results={search.results}
            timeZone={timeZone}
            onGoToDay={onSelect}
          />
        ) : (
          <>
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
              <p className="text-sm text-muted-foreground">
                {t("panel.empty")}
              </p>
            ) : (
              <ul className="grid gap-3">
                {events.map((event) => (
                  <li key={event.id}>
                    <EventCard
                      event={event}
                      timeZone={timeZone}
                      open={open === event.id}
                      onToggle={() => toggle(event.id)}
                    />
                  </li>
                ))}
              </ul>
            )}

            {events.length <= UPCOMING_UNTIL && (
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
            )}
          </>
        )}
      </div>
      {!search && <div className="border-t p-4">{addToDay}</div>}
    </aside>
  );
}

function SearchResults({
  query,
  results,
  timeZone,
  onGoToDay,
}: {
  query: string;
  results: CalendarEvent[];
  timeZone: string;
  onGoToDay: (day: string) => void;
}) {
  const t = useTranslations("calendar.search");
  const [open, toggle] = useAccordion(results);

  return (
    <>
      <div className="grid gap-0.5">
        <h2 className="truncate font-medium">{t("resultsFor", { query })}</h2>
        <p className="text-xs text-muted-foreground">
          {t("results", { count: results.length })}
        </p>
      </div>
      {results.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("empty", { query })}</p>
      ) : (
        <ul className="grid gap-3">
          {results.map((event) => (
            <li key={event.id}>
              <EventCard
                event={event}
                timeZone={timeZone}
                open={open === event.id}
                onToggle={() => toggle(event.id)}
                onGoToDay={onGoToDay}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/**
 * Which event is open: the one the user picked while it is still listed,
 * otherwise the next one still to come (or the first). Picking the open one
 * closes it.
 */
function useAccordion(events: CalendarEvent[]) {
  const [picked, setPicked] = useState<string | null | undefined>(undefined);
  const listed = picked === null || events.some((event) => event.id === picked);
  const fallback = (events.find((event) => !event.past) ?? events[0])?.id;
  const open = listed ? picked : fallback;
  const toggle = (id: string) => setPicked(open === id ? null : id);
  return [open ?? null, toggle] as const;
}
