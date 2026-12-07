"use client";

import { ChevronLeft, ChevronRight, Lock } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { useMemo, useState } from "react";

import {
  AddToDay,
  type ApplicationOption,
} from "@/components/calendar/add-to-day";
import { DayPanel } from "@/components/calendar/day-panel";
import { DOT, noon } from "@/components/calendar/event-style";
import { MonthView } from "@/components/calendar/month-view";
import { WeekView } from "@/components/calendar/week-view";
import { Button } from "@/components/ui/button";
import {
  CALENDAR_KINDS,
  type CalendarApplication,
  type CalendarKind,
  type CalendarView,
  calendarEvents,
  monthGrid,
  parseDay,
  shiftDay,
  weekGrid,
} from "@/lib/calendar";
import { addDays, dayIn } from "@/lib/dates";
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

  const days =
    view === "month"
      ? monthGrid(selected, weekStartsOn)
      : weekGrid(selected, weekStartsOn);
  const clock = { now, timeZone, weekStartsOn };
  const inRange = calendarEvents(applications, clock, days[0], days.at(-1)!);
  const shown = filter
    ? inRange.filter((event) => event.kind === filter)
    : inRange;
  const dayEvents = shown.filter((event) => event.day === selected);
  const upcoming = calendarEvents(
    applications,
    clock,
    addDays(selected, 1),
    addDays(selected, UPCOMING_DAYS),
  )
    .filter((event) => !filter || event.kind === filter)
    .slice(0, UPCOMING);

  const title =
    view === "month"
      ? format.dateTime(noon(selected), {
          month: "long",
          year: "numeric",
          timeZone: "UTC",
        })
      : format.dateTimeRange(noon(days[0]), noon(days[6]), {
          day: "numeric",
          month: "short",
          year: "numeric",
          timeZone: "UTC",
        });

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

      {/* Type filters, which double as the legend. */}
      <div
        role="group"
        aria-label={t("filters.label")}
        className="flex flex-wrap items-center gap-2"
      >
        <FilterChip
          active={filter === null}
          onClick={() => setFilter(null)}
          label={t("filters.all")}
          count={inRange.length}
        />
        {CALENDAR_KINDS.map((kind) => (
          <FilterChip
            key={kind}
            active={filter === kind}
            onClick={() => setFilter(filter === kind ? null : kind)}
            label={t(`filters.${kind}`)}
            count={inRange.filter((event) => event.kind === kind).length}
            dot={DOT[kind]}
          />
        ))}
        <Link
          href="/settings/billing"
          title={t("filters.locked")}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-dashed px-3 text-sm text-locked outline-none hover:bg-foreground/[0.03] focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Lock className="size-3.5" aria-hidden />
          {t("filters.reminders")}
          <span className="font-mono text-2xs uppercase">
            {t("filters.pro")}
          </span>
          <span className="sr-only">{t("filters.locked")}</span>
        </Link>
      </div>

      {/* One container: the grid and the selected day, same height. */}
      <div className="grid overflow-hidden rounded-xl border surface lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 border-b lg:border-r lg:border-b-0">
          {view === "month" ? (
            <MonthView
              days={days}
              month={selected.slice(0, 7)}
              today={today}
              selected={selected}
              events={shown}
              timeZone={timeZone}
              onSelect={(date) => go({ date })}
            />
          ) : (
            <WeekView
              days={days}
              today={today}
              selected={selected}
              events={shown}
              timeZone={timeZone}
              now={now}
              onSelect={(date) => go({ date })}
            />
          )}
        </div>
        <div className="relative">
          <DayPanel
            day={selected}
            events={dayEvents}
            upcoming={upcoming}
            timeZone={timeZone}
            onSelect={(date) => go({ date })}
            addToDay={<AddToDay day={selected} applications={options} />}
          />
        </div>
      </div>
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  label,
  count,
  dot,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count: number;
  dot?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex h-8 items-center gap-2 rounded-lg border surface px-3 text-sm outline-none hover:bg-foreground/[0.03] focus-visible:ring-2 focus-visible:ring-ring",
        active && "border-foreground",
      )}
    >
      {dot && <span className={cn("size-2 rounded-full", dot)} aria-hidden />}
      {label}
      <span className="font-mono text-xs text-muted-foreground tabular-nums">
        {count}
      </span>
    </button>
  );
}
