import { FOLLOW_UP_DAYS } from "@/lib/applications";
import {
  type ApplicationStatus,
  PIPELINE_FUNNEL,
  type WorkMode,
} from "@/lib/constants";
import { addDays, dayIn, weekOf } from "@/lib/dates";
import type { Database } from "@/types/database";

type Enums = Database["public"]["Enums"];

export type DashboardInterview = {
  id: string;
  type: Enums["interview_type"] | null;
  format: Enums["interview_format"] | null;
  scheduledAt: string | null;
  status: Enums["interview_status"];
  interviewer: string | null;
  /** Prep checklist: items left and items in total. */
  prep: { pending: number; total: number };
};

export type DashboardApplication = {
  id: string;
  roleTitle: string;
  status: ApplicationStatus;
  statusChangedAt: string | null;
  workMode: WorkMode | null;
  /** YYYY-MM-DD. */
  appliedAt: string | null;
  /** YYYY-MM-DD. */
  deadline: string | null;
  company: { id: string; name: string; logo: string | null };
  interviews: DashboardInterview[];
};

/** Where "today" and "this week" are: the user's time zone and first weekday. */
export type Clock = { now: Date; timeZone: string; weekStartsOn: number };

/** An application and one of its interviews, for lists that show both. */
export type InterviewOf = {
  app: DashboardApplication;
  interview: DashboardInterview & { scheduledAt: string };
};

// Only open applications have a deadline that still matters.
const OPEN: readonly ApplicationStatus[] = ["saved", "applied"];
/** Deadlines this close ask for attention. */
const SOON_DAYS = 3;

/** Day a follow-up is due: a week after applying with no news. */
export function followUpDay(app: DashboardApplication): string | null {
  return app.status === "applied" && app.appliedAt
    ? addDays(app.appliedAt, FOLLOW_UP_DAYS)
    : null;
}

/** Scheduled interviews, with their date, soonest first. */
function scheduledInterviews(apps: DashboardApplication[]): InterviewOf[] {
  return apps
    .flatMap((app) =>
      app.interviews.flatMap((interview) =>
        interview.status === "scheduled" && interview.scheduledAt
          ? [
              {
                app,
                interview: { ...interview, scheduledAt: interview.scheduledAt },
              },
            ]
          : [],
      ),
    )
    .sort((a, b) =>
      a.interview.scheduledAt.localeCompare(b.interview.scheduledAt),
    );
}

/** Scheduled interviews still ahead, soonest first. */
export function upcomingInterviews(
  apps: DashboardApplication[],
  now: Date,
): InterviewOf[] {
  return scheduledInterviews(apps).filter(
    ({ interview }) => new Date(interview.scheduledAt) > now,
  );
}

export type EventKind = "interview" | "followUp" | "deadline" | "applied";

/** One thing on a day of the week board. Plain data, so a client view can filter it. */
export type WeekEvent = {
  id: string;
  kind: EventKind;
  /** YYYY-MM-DD in the user's time zone. */
  day: string;
  /** Exact moment, for interviews. */
  at: string | null;
  /** Already happened (or its day is gone). */
  past: boolean;
  applicationId: string;
  href: string;
  company: { name: string; logo: string | null };
  roleTitle: string;
  interviewType: DashboardInterview["type"];
  /** Prep checklist items left, for interviews still ahead. */
  prepPending: number;
};

export type Week = {
  today: string;
  /** The seven days, first weekday first. */
  days: string[];
  events: WeekEvent[];
};

/**
 * The user's calendar week (screen 07): interviews, follow-ups due,
 * deadlines of open applications and applications sent, per day. Same day:
 * interviews by time first, then deadlines, follow-ups and sent ones.
 */
export function weekEvents(apps: DashboardApplication[], clock: Clock): Week {
  const today = dayIn(clock.now, clock.timeZone);
  const { start, end } = weekOf(today, clock.weekStartsOn);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const inWeek = (day: string | null): day is string =>
    !!day && day >= start && day <= end;

  const base = (app: DashboardApplication) => ({
    applicationId: app.id,
    href: `/applications/${app.id}`,
    company: { name: app.company.name, logo: app.company.logo },
    roleTitle: app.roleTitle,
    interviewType: null,
    prepPending: 0,
    at: null,
  });

  const events: WeekEvent[] = [
    ...scheduledInterviews(apps).flatMap(({ app, interview }) => {
      const day = dayIn(new Date(interview.scheduledAt), clock.timeZone);
      if (!inWeek(day)) return [];
      const past = new Date(interview.scheduledAt) <= clock.now;
      return [
        {
          ...base(app),
          id: `interview-${interview.id}`,
          kind: "interview" as const,
          day,
          at: interview.scheduledAt,
          past,
          href: `/applications/${app.id}/interviews`,
          interviewType: interview.type,
          prepPending: past ? 0 : interview.prep.pending,
        },
      ];
    }),
    ...apps.flatMap((app) => {
      const out: WeekEvent[] = [];
      if (OPEN.includes(app.status) && inWeek(app.deadline)) {
        out.push({
          ...base(app),
          id: `deadline-${app.id}`,
          kind: "deadline",
          day: app.deadline,
          past: app.deadline < today,
        });
      }
      const followUp = followUpDay(app);
      if (inWeek(followUp)) {
        out.push({
          ...base(app),
          id: `follow-up-${app.id}`,
          kind: "followUp",
          day: followUp,
          past: followUp < today,
        });
      }
      if (inWeek(app.appliedAt) && app.appliedAt <= today) {
        out.push({
          ...base(app),
          id: `applied-${app.id}`,
          kind: "applied",
          day: app.appliedAt,
          past: true,
        });
      }
      return out;
    }),
  ];

  const rank: Record<EventKind, number> = {
    interview: 0,
    deadline: 1,
    followUp: 2,
    applied: 3,
  };
  events.sort(
    (a, b) =>
      a.day.localeCompare(b.day) ||
      rank[a.kind] - rank[b.kind] ||
      (a.at ?? "").localeCompare(b.at ?? ""),
  );
  return { today, days, events };
}

export type Count = { today: number; week: number };
export type MetricKey = EventKind | "prep";

/**
 * The five metrics (screen 07), each for today and the whole week. They count
 * exactly what the week board shows, so a metric always matches its filter.
 * Prep counts checklist items left for the interviews still ahead.
 */
export function weekMetrics(week: Week): Record<MetricKey, Count> {
  const count = (pick: (event: WeekEvent) => number): Count => ({
    today: week.events
      .filter((event) => event.day === week.today)
      .reduce((sum, event) => sum + pick(event), 0),
    week: week.events.reduce((sum, event) => sum + pick(event), 0),
  });
  const of = (kind: EventKind) => count((event) => +(event.kind === kind));
  return {
    interview: of("interview"),
    followUp: of("followUp"),
    deadline: of("deadline"),
    applied: of("applied"),
    prep: count((event) => event.prepPending),
  };
}

export type AttentionItem =
  | { kind: "logInterview"; item: InterviewOf }
  | { kind: "followUp"; app: DashboardApplication; since: string }
  | { kind: "deadline"; app: DashboardApplication; day: string }
  | { kind: "offer"; app: DashboardApplication };

/**
 * What waits on the user, most urgent first: offers to answer, interviews
 * whose date passed without saying how they went, overdue follow-ups and
 * deadlines in the next few days of applications not sent yet.
 */
export function attentionItems(
  apps: DashboardApplication[],
  clock: Clock,
): AttentionItem[] {
  const today = dayIn(clock.now, clock.timeZone);
  const soon = addDays(today, SOON_DAYS);

  const offers = apps
    .filter((app) => app.status === "offer")
    .map((app) => ({ kind: "offer" as const, app }));
  const toLog = scheduledInterviews(apps)
    .filter(({ interview }) => new Date(interview.scheduledAt) <= clock.now)
    .map((item) => ({ kind: "logInterview" as const, item }));
  const followUps = apps.flatMap((app) => {
    const day = followUpDay(app);
    return day && day < today
      ? [{ kind: "followUp" as const, app, since: day }]
      : [];
  });
  const deadlines = apps
    .filter(
      (app) =>
        app.status === "saved" &&
        app.deadline &&
        app.deadline >= today &&
        app.deadline <= soon,
    )
    .map((app) => ({
      kind: "deadline" as const,
      app,
      day: app.deadline as string,
    }))
    .sort((a, b) => a.day.localeCompare(b.day));

  return [
    ...offers,
    ...toLog,
    ...followUps.sort((a, b) => a.since.localeCompare(b.since)),
    ...deadlines,
  ];
}

/** Applications per status, in funnel order. */
export function pipelineCounts(
  apps: DashboardApplication[],
): { status: ApplicationStatus; count: number }[] {
  return PIPELINE_FUNNEL.map((status) => ({
    status,
    count: apps.filter((app) => app.status === status).length,
  }));
}

/**
 * Share of sent applications that got an answer: moved to interviewing or
 * offer, or rejected after applying. Null before anything was sent.
 */
export function responseRate(apps: DashboardApplication[]): number | null {
  const sent = apps.filter((app) => app.appliedAt);
  if (sent.length === 0) return null;
  const answered = sent.filter((app) =>
    ["interview", "offer", "rejected"].includes(app.status),
  );
  return answered.length / sent.length;
}

/** Applications that moved last, newest first. */
export function recentApplications(
  apps: DashboardApplication[],
  limit: number,
): DashboardApplication[] {
  return [...apps]
    .sort((a, b) =>
      (b.statusChangedAt ?? "").localeCompare(a.statusChangedAt ?? ""),
    )
    .slice(0, limit);
}

/** Part of the day in the user's time zone, for the greeting. */
export function partOfDay(clock: Clock): "morning" | "afternoon" | "evening" {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      hourCycle: "h23",
      timeZone: clock.timeZone,
    }).format(clock.now),
  );
  return hour < 12 ? "morning" : hour < 19 ? "afternoon" : "evening";
}
