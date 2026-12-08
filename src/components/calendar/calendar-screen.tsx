"use client";

import { ChevronLeft, ChevronRight, Lock, Search, X } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { useMemo, useState } from "react";

import {
  AddToDay,
  type ApplicationOption,
} from "@/components/calendar/add-to-day";
import { CalendarLegend } from "@/components/calendar/calendar-legend";
import { DayPanel } from "@/components/calendar/day-panel";
import { DOT, noon } from "@/components/calendar/event-style";
import { MonthView } from "@/components/calendar/month-view";
import { WeekView } from "@/components/calendar/week-view";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CALENDAR_KINDS,
  type CalendarApplication,
  type CalendarKind,
  type CalendarView,
  type CalendarEvent,
  calendarEvents,
  monthGrid,
  parseDay,
  shiftDay,
  sortResults,
  weekGrid,
} from "@/lib/calendar";
import { addDays, dayIn } from "@/lib/dates";
import { matchesQuery } from "@/lib/search";
import { cn } from "@/lib/utils";

/** "Coming up" in the side panel: this many events within this many days. */
const UPCOMING = 4;
const UPCOMING_DAYS = 60;

/**
 * Calendar (screen 11). Month or week view and the selected day live in the
 * URL (`?view=month|week&date=YYYY-MM-DD`), rewritten in place so moving
 * around is instant; events are derived here from the user's applications.
 * `now` comes from the server so both sides render the same day.
 */
export function CalendarScreen({
  applications,
  options,
  now: nowIso,
  timeZone,
  weekStartsOn,
}: {
  applications: CalendarApplication[];
  options: ApplicationOption[];
  now: string;
  timeZone: string;
  weekStartsOn: number;
}) {
  const t = useTranslations("calendar");
  const format = useFormatter();
  const params = useSearchParams();
  const now = useMemo(() => new Date(nowIso), [nowIso]);
  const today = dayIn(now, timeZone);

  const [view, setView] = useState<CalendarView>(
    params.get("view") === "week" ? "week" : "month",
  );
  const [selected, setSelected] = useState(
    parseDay(params.get("date")) ?? today,
  );
  const [filter, setFilter] = useState<CalendarKind | null>(null);
  const [query, setQuery] = useState("");
  const tType = useTranslations("enums.interviewType");
  const tFormat = useTranslations("enums.interviewFormat");

  const go = (next: { view?: CalendarView; date?: string }) => {
    const nextView = next.view ?? view;
    const nextDate = next.date ?? selected;
    setView(nextView);
    setSelected(nextDate);
    const url = new URL(window.location.href);
    url.searchParams.set("view", nextView);
    url.searchParams.set("date", nextDate);
    window.history.replaceState(null, "", url);
  };

  // Picking a day leaves the search: the panel goes back to that day.
  const openDay = (date: string) => {
    setQuery("");
    go({ date });
  };

  const days =
    view === "month"
      ? monthGrid(selected, weekStartsOn)
      : weekGrid(selected, weekStartsOn);
  const clock = { now, timeZone, weekStartsOn };
  const searching = query.trim() !== "";

  // What a search looks into: the company, the role, what the event is and,
  // for interviews, type, format, interviewer and checklist.
  const textOf = (event: CalendarEvent) =>
    [
      event.application.company.name,
      event.application.roleTitle,
      t(`filters.${event.kind}`),
      t(
        `event.${event.kind === "interview" ? "interviewDefault" : event.kind}`,
      ),
      event.interview?.type && tType(event.interview.type),
      event.interview?.format && tFormat(event.interview.format),
      event.interview?.interviewer,
      ...(event.interview?.checklist.map((item) => item.label) ?? []),
    ]
      .filter(Boolean)
      .join(" ");
  const keep = (event: CalendarEvent) =>
    (!filter || event.kind === filter) &&
    (!searching || matchesQuery(textOf(event), query));

  const inRange = calendarEvents(applications, clock, days[0], days.at(-1)!);
  const shown = inRange.filter(keep);
  const dayEvents = shown.filter((event) => event.day === selected);
  const results = searching
    ? sortResults(
        calendarEvents(applications, clock, "0000-01-01", "9999-12-31").filter(
          keep,
        ),
        today,
      )
    : [];
  const upcoming = calendarEvents(
    applications,
    clock,
    addDays(selected, 1),
    addDays(selected, UPCOMING_DAYS),
  )
    .filter(keep)
    .slice(0, UPCOMING);

  const title =
    view === "month"
      ? format.dateTime(noon(selected), {
          month: "long",
          year: "numeric",
          timeZone: "UTC",
        })
      : format
          .dateTimeRange(noon(days[0]), noon(days[6]), {
            day: "numeric",
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          })
          // Node and browsers put different spaces (thin or not) around the
          // dash; plain spaces keep server and client HTML identical.
          .replace(/\s/g, " ");

  return (
    <div className="grid gap-4">
      {/* Navigation and view. */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <p
            className="min-w-44 text-xl font-medium tracking-tight first-letter:uppercase"
            aria-live="polite"
          >
            {title}
          </p>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label={
              view === "month" ? t("previousMonth") : t("previousWeek")
            }
            onClick={() => go({ date: shiftDay(selected, view, -1) })}
          >
            <ChevronLeft aria-hidden />
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label={view === "month" ? t("nextMonth") : t("nextWeek")}
            onClick={() => go({ date: shiftDay(selected, view, 1) })}
          >
            <ChevronRight aria-hidden />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => go({ date: today })}
            disabled={selected === today}
          >
            {t("today")}
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <CalendarLegend view={view} />
          <div className="relative w-full sm:w-72">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => event.key === "Escape" && setQuery("")}
              placeholder={t("search.placeholder")}
              aria-label={t("search.label")}
              className="surface pr-8 pl-8 [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label={t("search.clear")}
                className="absolute top-1/2 right-1.5 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-foreground/[0.06] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="size-3.5" aria-hidden />
              </button>
            )}
          </div>

          <Select
            value={filter ?? "all"}
            onValueChange={(value) =>
              setFilter(value === "all" ? null : (value as CalendarKind))
            }
          >
            <SelectTrigger
              aria-label={t("filters.label")}
              className="w-48 surface"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper" align="end">
              <SelectItem value="all">
                <span className="flex w-full items-center justify-between gap-3">
                  {t("filters.all")}
                  <Count value={inRange.length} />
                </span>
              </SelectItem>
              {CALENDAR_KINDS.map((kind) => (
                <SelectItem key={kind} value={kind}>
                  <span className="flex items-center gap-2">
                    <span
                      className={cn("size-2 rounded-full", DOT[kind])}
                      aria-hidden
                    />
                    {t(`filters.${kind}`)}
                    <Count
                      value={
                        inRange.filter((event) => event.kind === kind).length
                      }
                    />
                  </span>
                </SelectItem>
              ))}
              <SelectSeparator />
              {/* Pro: visible, never selectable by free users. */}
              <SelectItem value="reminders" disabled>
                <span className="flex items-center gap-2 text-locked">
                  <Lock className="size-3.5" aria-hidden />
                  {t("filters.remindersPro")}
                </span>
              </SelectItem>
            </SelectContent>
          </Select>

          <div
            role="group"
            aria-label={t("view.label")}
            className="flex rounded-lg border surface p-0.5"
          >
            {(["month", "week"] as const).map((value) => (
              <Button
                key={value}
                variant="ghost"
                size="sm"
                aria-pressed={view === value}
                onClick={() => go({ view: value })}
                className={cn(
                  "h-7 px-3 text-muted-foreground",
                  view === value &&
                    "bg-foreground/10 text-foreground hover:bg-foreground/10",
                )}
              >
                {t(`view.${value}`)}
              </Button>
            ))}
          </div>
        </div>
      </div>

      {/* One container: the grid and the selected day, same height. */}
      {/* The week needs more room: its panel moves to the side from xl. */}
      <div
        className={cn(
          "grid overflow-hidden rounded-xl border surface",
          view === "month"
            ? "lg:grid-cols-[minmax(0,1fr)_20rem]"
            : "xl:grid-cols-[minmax(0,1fr)_20rem]",
        )}
      >
        <div
          className={cn(
            "min-w-0 border-b",
            view === "month"
              ? "lg:border-r lg:border-b-0"
              : "xl:border-r xl:border-b-0",
          )}
        >
          {view === "month" ? (
            <MonthView
              days={days}
              month={selected.slice(0, 7)}
              today={today}
              selected={selected}
              events={shown}
              timeZone={timeZone}
              onSelect={openDay}
            />
          ) : (
            <WeekView
              days={days}
              today={today}
              selected={selected}
              events={shown}
              timeZone={timeZone}
              now={now}
              onSelect={openDay}
            />
          )}
        </div>
        <div className="relative">
          {/* What screen readers hear when the panel changes: just the
              summary, not the whole panel. Outside the keyed panel so it
              survives a change of day. */}
          <p role="status" className="sr-only">
            {searching
              ? t("search.results", { count: results.length })
              : t("dayLabel", {
                  date: format.dateTime(noon(selected), {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                    timeZone: "UTC",
                  }),
                  count: dayEvents.length,
                })}
          </p>
          <DayPanel
            key={searching ? "search" : selected}
            besideFrom={view === "month" ? "lg" : "xl"}
            day={selected}
            events={dayEvents}
            upcoming={upcoming}
            timeZone={timeZone}
            onSelect={openDay}
            search={searching ? { query: query.trim(), results } : null}
            addToDay={<AddToDay day={selected} applications={options} />}
          />
        </div>
      </div>
    </div>
  );
}

/** Number of events next to an option. */
function Count({ value }: { value: number }) {
  return (
    <span className="font-mono text-xs text-muted-foreground tabular-nums">
      {value}
    </span>
  );
}
