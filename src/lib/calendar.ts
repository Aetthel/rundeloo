import { FOLLOW_UP_DAYS } from "@/lib/applications";
import type { ApplicationStatus } from "@/lib/constants";
import { addDays, dayIn, weekOf } from "@/lib/dates";
import type { Database } from "@/types/database";

type Enums = Database["public"]["Enums"];

export type CalendarView = "month" | "week";
export type CalendarKind = "interview" | "deadline" | "followUp";
export const CALENDAR_KINDS: readonly CalendarKind[] = [
  "interview",
  "deadline",
  "followUp",
];

export type ChecklistItem = { id: string; label: string; done: boolean };

export type CalendarApplication = {
  id: string;
  roleTitle: string;
  status: ApplicationStatus;
  /** YYYY-MM-DD. */
  appliedAt: string | null;
  /** YYYY-MM-DD. */
  deadline: string | null;
  company: { id: string; name: string; logo: string | null };
  interviews: {
    id: string;
    type: Enums["interview_type"] | null;
    format: Enums["interview_format"] | null;
    scheduledAt: string | null;
    status: Enums["interview_status"];
    interviewer: string | null;
    /** In checklist order. */
    checklist: ChecklistItem[];
  }[];
  /**
   * Follow-ups the user added by hand (`alerts` of type follow_up). Any of
   * them, even done or dismissed, replaces the automatic one; only pending
   * ones show.
   */
  followUps: {
    id: string;
    dueAt: string;
    status: Database["public"]["Enums"]["alert_status"];
  }[];
};

/** One event of the calendar. Plain data, so client views can use it. */
export type CalendarEvent = {
  id: string;
  kind: CalendarKind;
  /** YYYY-MM-DD in the user's time zone. */
  day: string;
  /** Exact moment, for interviews. */
  at: string | null;
  past: boolean;
  /** Follow-ups: added by hand, or due a week after applying. */
  manual: boolean;
  application: {
    id: string;
    roleTitle: string;
    company: { id: string; name: string; logo: string | null };
  };
  interview: {
    id: string;
    type: Enums["interview_type"] | null;
    format: Enums["interview_format"] | null;
    interviewer: string | null;
    done: boolean;
    checklist: ChecklistItem[];
  } | null;
};

/** Where "today" is: the user's time zone and first weekday. */
export type CalendarClock = {
  now: Date;
  timeZone: string;
  weekStartsOn: number;
};

const OPEN: readonly ApplicationStatus[] = ["saved", "applied"];

/** First day (YYYY-MM-DD) of the month that holds `day`. */
export function monthStart(day: string): string {
  return `${day.slice(0, 7)}-01`;
}

/**
 * The days a month view shows: always six full weeks from the week that holds
 * the 1st, so the grid keeps the same size every month.
 */
export function monthGrid(day: string, weekStartsOn: number): string[] {
  const { start } = weekOf(monthStart(day), weekStartsOn);
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

/** The seven days of the week that holds `day`. */
export function weekGrid(day: string, weekStartsOn: number): string[] {
  const { start } = weekOf(day, weekStartsOn);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

/**
 * Day the arrows lead to: the same day one month (clamped to the month's
 * length) or one week before or after.
 */
export function shiftDay(
  day: string,
  view: CalendarView,
  direction: 1 | -1,
): string {
  if (view === "week") return addDays(day, 7 * direction);
  const [year, month, date] = day.split("-").map(Number);
  const target = new Date(Date.UTC(year, month - 1 + direction, 1));
  const last = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(date, last));
  return target.toISOString().slice(0, 10);
}

/** The `date` search param when it is a real YYYY-MM-DD day, else null. */
export function parseDay(value: unknown): string | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
    ? value
    : null;
}

/**
 * Events between two days (both included), soonest first: interviews
 * (scheduled and done), deadlines of applications not answered yet and
 * follow-ups. A follow-up added by hand replaces the automatic one of its
 * application.
 */
export function calendarEvents(
  apps: CalendarApplication[],
  clock: CalendarClock,
  from: string,
  to: string,
): CalendarEvent[] {
  const today = dayIn(clock.now, clock.timeZone);
  const within = (day: string | null): day is string =>
    !!day && day >= from && day <= to;
  const dayOf = (iso: string) => dayIn(new Date(iso), clock.timeZone);

  const events = apps.flatMap((app): CalendarEvent[] => {
    const application = {
      id: app.id,
      roleTitle: app.roleTitle,
      company: app.company,
    };
    const base = { application, at: null, manual: false, interview: null };
    const out: CalendarEvent[] = [];

    for (const interview of app.interviews) {
      if (interview.status === "cancelled" || !interview.scheduledAt) continue;
      const day = dayOf(interview.scheduledAt);
      if (!within(day)) continue;
      out.push({
        ...base,
        id: `interview-${interview.id}`,
        kind: "interview",
        day,
        at: interview.scheduledAt,
        past:
          interview.status === "done" ||
          new Date(interview.scheduledAt) <= clock.now,
        interview: {
          id: interview.id,
          type: interview.type,
          format: interview.format,
          interviewer: interview.interviewer,
          done: interview.status === "done",
          checklist: interview.checklist,
        },
      });
    }

    if (OPEN.includes(app.status) && within(app.deadline)) {
      out.push({
        ...base,
        id: `deadline-${app.id}`,
        kind: "deadline",
        day: app.deadline,
        past: app.deadline < today,
      });
    }

    if (app.followUps.length > 0) {
      for (const followUp of app.followUps) {
        const day = dayOf(followUp.dueAt);
        if (followUp.status !== "pending" || !within(day)) continue;
        out.push({
          ...base,
          id: `follow-up-${followUp.id}`,
          kind: "followUp",
          day,
          past: day < today,
          manual: true,
        });
      }
    } else if (app.status === "applied" && app.appliedAt) {
      const day = addDays(app.appliedAt, FOLLOW_UP_DAYS);
      if (within(day)) {
        out.push({
          ...base,
          id: `follow-up-${app.id}`,
          kind: "followUp",
          day,
          past: day < today,
        });
      }
    }
    return out;
  });

  const rank: Record<CalendarKind, number> = {
    interview: 0,
    deadline: 1,
    followUp: 2,
  };
  return events.sort(
    (a, b) =>
      a.day.localeCompare(b.day) ||
      rank[a.kind] - rank[b.kind] ||
      (a.at ?? "").localeCompare(b.at ?? ""),
  );
}

/** Hour (0–23) and minutes of a moment in the user's time zone. */
export function timeIn(iso: string, timeZone: string): number {
  const [hour, minute] = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone,
  })
    .format(new Date(iso))
    .split(":")
    .map(Number);
  return hour + minute / 60;
}

/**
 * Side-by-side layout of timed events that overlap in a day column. Each
 * event lasts `duration` hours; events that overlap share the column width,
 * each in its own lane.
 */
export function overlapLanes(
  items: { id: string; hour: number }[],
  duration = 1,
): Record<string, { lane: number; lanes: number }> {
  const sorted = [...items].sort((a, b) => a.hour - b.hour);
  const result: Record<string, { lane: number; lanes: number }> = {};
  let cluster: { id: string; lane: number }[] = [];
  let laneEnds: number[] = [];
  let clusterEnd = -Infinity;

  const close = () => {
    for (const item of cluster) {
      result[item.id] = { lane: item.lane, lanes: laneEnds.length };
    }
    cluster = [];
    laneEnds = [];
  };

  for (const item of sorted) {
    if (item.hour >= clusterEnd) close();
    let lane = laneEnds.findIndex((end) => end <= item.hour);
    if (lane === -1) lane = laneEnds.push(0) - 1;
    laneEnds[lane] = item.hour + duration;
    clusterEnd = Math.max(clusterEnd, item.hour + duration);
    cluster.push({ id: item.id, lane });
  }
  close();
  return result;
}

/** Lowercase without accents, so "Técnica" matches "tecnica". */
const fold = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/**
 * True when every word of the query appears in the text, ignoring case and
 * accents. An empty query matches everything.
 */
export function matchesQuery(text: string, query: string): boolean {
  const haystack = fold(text);
  return fold(query)
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => haystack.includes(word));
}

/**
 * Search results, most useful first: what is still ahead (soonest first),
 * then what already happened (latest first).
 */
export function sortResults(
  events: CalendarEvent[],
  today: string,
): CalendarEvent[] {
  const ahead = events.filter((event) => event.day >= today);
  const past = events.filter((event) => event.day < today).reverse();
  return [...ahead, ...past];
}
