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

export type Count = { today: number; week: number };

/** An application and one of its interviews, for lists that show both. */
export type InterviewOf = {
  app: DashboardApplication;
  interview: DashboardInterview & { scheduledAt: string };
};

// Only open applications have a deadline that still matters.
const OPEN: readonly ApplicationStatus[] = ["saved", "applied"];

/** Day a follow-up is due: a week after applying with no news. */
export function followUpDay(app: DashboardApplication): string | null {
  return app.status === "applied" && app.appliedAt
    ? addDays(app.appliedAt, FOLLOW_UP_DAYS)
    : null;
}

/** Scheduled interviews still ahead, soonest first. */
export function upcomingInterviews(
  apps: DashboardApplication[],
  now: Date,
): InterviewOf[] {
  return apps
    .flatMap((app) =>
      app.interviews.flatMap((interview) =>
        interview.status === "scheduled" &&
        interview.scheduledAt &&
        new Date(interview.scheduledAt) > now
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

/**
 * The five dashboard metrics (screen 07), each for today and for this week.
 * Things ahead (interviews, deadlines, prep) count from today to the end of
 * the week; things done (applied) from the start of the week to today.
 * Follow-ups pile up: an overdue one still counts until the user acts.
 */
export function dashboardMetrics(
  apps: DashboardApplication[],
  clock: Clock,
): {
  interviews: Count;
  followUps: Count;
  deadlines: Count;
  applied: Count;
  prepTasks: Count & { next: InterviewOf | null };
} {
  const today = dayIn(clock.now, clock.timeZone);
  const week = weekOf(today, clock.weekStartsOn);
  const dayOf = (iso: string) => dayIn(new Date(iso), clock.timeZone);

  const ahead = (days: (string | null)[]): Count => ({
    today: days.filter((day) => day === today).length,
    week: days.filter((day) => day && day >= today && day <= week.end).length,
  });

  // Today's interviews count all day long, also once their time has passed.
  const interviewDays = apps.flatMap((app) =>
    app.interviews.flatMap((i) =>
      i.status === "scheduled" && i.scheduledAt ? [dayOf(i.scheduledAt)] : [],
    ),
  );
  const interviews = upcomingInterviews(apps, clock.now);

  const followUps = apps.map(followUpDay);
  const withPrep = interviews.filter(
    ({ interview }) => interview.prep.pending > 0,
  );
  const prepOn = (from: string, to: string) =>
    withPrep
      .filter(({ interview }) => {
        const day = dayOf(interview.scheduledAt);
        return day >= from && day <= to;
      })
      .reduce((sum, { interview }) => sum + interview.prep.pending, 0);

  return {
    interviews: ahead(interviewDays),
    followUps: {
      today: followUps.filter((day) => day && day <= today).length,
      week: followUps.filter((day) => day && day <= week.end).length,
    },
    deadlines: ahead(
      apps.map((app) => (OPEN.includes(app.status) ? app.deadline : null)),
    ),
    applied: {
      today: apps.filter((app) => app.appliedAt === today).length,
      week: apps.filter(
        (app) =>
          app.appliedAt &&
          app.appliedAt >= week.start &&
          app.appliedAt <= today,
      ).length,
    },
    prepTasks: {
      today: prepOn(today, today),
      week: prepOn(today, week.end),
      next: withPrep[0] ?? null,
    },
  };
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

export type UpcomingEvent =
  | { kind: "interview"; day: string; at: string; item: InterviewOf }
  | { kind: "deadline"; day: string; app: DashboardApplication }
  | {
      kind: "followUp";
      day: string;
      app: DashboardApplication;
      overdue: boolean;
    };

/**
 * What is coming in the next `days` days, today included, soonest first:
 * interviews, deadlines of open applications and follow-ups (overdue ones
 * first, as they wait on the user).
 */
export function upcomingEvents(
  apps: DashboardApplication[],
  clock: Clock,
  days = 7,
): UpcomingEvent[] {
  const today = dayIn(clock.now, clock.timeZone);
  const last = addDays(today, days - 1);
  const within = (day: string) => day >= today && day <= last;

  const events: UpcomingEvent[] = [
    ...upcomingInterviews(apps, clock.now)
      .map((item) => ({
        kind: "interview" as const,
        day: dayIn(new Date(item.interview.scheduledAt), clock.timeZone),
        at: item.interview.scheduledAt,
        item,
      }))
      .filter((event) => within(event.day)),
    ...apps
      .filter(
        (app) =>
          OPEN.includes(app.status) && app.deadline && within(app.deadline),
      )
      .map((app) => ({
        kind: "deadline" as const,
        day: app.deadline as string,
        app,
      })),
    ...apps.flatMap((app) => {
      const day = followUpDay(app);
      return day && day <= last
        ? [{ kind: "followUp" as const, day, app, overdue: day < today }]
        : [];
    }),
  ];

  // Same day: interviews by time, then deadlines, then follow-ups.
  const rank = { interview: 0, deadline: 1, followUp: 2 };
  return events.sort(
    (a, b) =>
      a.day.localeCompare(b.day) ||
      rank[a.kind] - rank[b.kind] ||
      (a.kind === "interview" && b.kind === "interview"
        ? a.at.localeCompare(b.at)
        : 0),
  );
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
