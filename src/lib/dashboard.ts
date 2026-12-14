import { FOLLOW_UP_DAYS } from "@/lib/applications";
import {
  type ApplicationStatus,
  PIPELINE_FUNNEL,
  type WorkMode,
} from "@/lib/constants";
import { addDays, dayIn } from "@/lib/dates";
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
  /** Every status the application went through, with when (status history). */
  history: { to: ApplicationStatus; at: string }[];
  /**
   * Follow-up alerts stored for it (added by hand, or left by acting on the
   * automatic one in the bell). Any of them replaces the automatic follow-up.
   * Without a date a pending one is due today, as in the bell.
   */
  followUps: {
    dueAt: string | null;
    status: Enums["alert_status"];
    message: string;
  }[];
};

/** Where "today" is: the user's time zone (and first weekday). */
export type Clock = { now: Date; timeZone: string; weekStartsOn: number };

/** An application and one of its interviews, for lists that show both. */
export type InterviewOf = {
  app: DashboardApplication;
  interview: DashboardInterview & { scheduledAt: string };
};

const DAY = 86_400_000;
/** How far back the metrics look to say whether a rate went up or down. */
export const TREND_DAYS = 30;

/**
 * Day the automatic follow-up is due: a week after applying with no news.
 * Null once the application has a stored follow-up, which replaces it.
 */
export function followUpDay(app: DashboardApplication): string | null {
  return app.status === "applied" && app.appliedAt && app.followUps.length === 0
    ? addDays(app.appliedAt, FOLLOW_UP_DAYS)
    : null;
}

/** A follow-up still pending: its day and, when stored, its own text. */
export type PendingFollowUp = {
  /** YYYY-MM-DD in the user's time zone. */
  day: string;
  /** Null for the automatic one; "" when stored without text. */
  message: string | null;
};

/**
 * Follow-ups still pending: the stored ones, or the automatic. A stored one
 * without a date is due `today`, as the bell counts it.
 */
export function followUpDays(
  app: DashboardApplication,
  timeZone: string,
  today: string,
): PendingFollowUp[] {
  if (app.followUps.length === 0) {
    const day = followUpDay(app);
    return day ? [{ day, message: null }] : [];
  }
  return app.followUps
    .filter((followUp) => followUp.status === "pending")
    .map((followUp) => ({
      day: followUp.dueAt ? dayIn(new Date(followUp.dueAt), timeZone) : today,
      message: followUp.message,
    }));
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

export type TodayItem =
  | { kind: "interview"; item: InterviewOf }
  | { kind: "offer"; app: DashboardApplication }
  | { kind: "logInterview"; item: InterviewOf }
  | {
      kind: "followUp";
      app: DashboardApplication;
      /** Day it was due (YYYY-MM-DD). */
      since: string;
      /** Null for the automatic follow-up; "" when stored without text. */
      message: string | null;
    }
  | { kind: "deadline"; app: DashboardApplication };

/**
 * Everything that asks for the user today (screen 07), in this order:
 * interviews later today by time, offers to answer, interviews whose time
 * passed without saying how they went, follow-ups due or overdue (oldest
 * first) and saved applications that close today.
 */
export function todayItems(
  apps: DashboardApplication[],
  clock: Clock,
): TodayItem[] {
  const today = dayIn(clock.now, clock.timeZone);
  const scheduled = scheduledInterviews(apps);

  const interviews = scheduled
    .filter(
      ({ interview }) =>
        new Date(interview.scheduledAt) > clock.now &&
        dayIn(new Date(interview.scheduledAt), clock.timeZone) === today,
    )
    .map((item) => ({ kind: "interview" as const, item }));
  const offers = apps
    .filter((app) => app.status === "offer")
    .map((app) => ({ kind: "offer" as const, app }));
  const toLog = scheduled
    .filter(({ interview }) => new Date(interview.scheduledAt) <= clock.now)
    .map((item) => ({ kind: "logInterview" as const, item }));
  const followUps = apps
    .flatMap((app) => {
      // One row per application: its oldest follow-up due.
      const due = followUpDays(app, clock.timeZone, today)
        .filter((followUp) => followUp.day <= today)
        .sort((a, b) => a.day.localeCompare(b.day))[0];
      return due
        ? [
            {
              kind: "followUp" as const,
              app,
              since: due.day,
              message: due.message,
            },
          ]
        : [];
    })
    .sort((a, b) => a.since.localeCompare(b.since));
  const deadlines = apps
    .filter((app) => app.status === "saved" && app.deadline === today)
    .map((app) => ({ kind: "deadline" as const, app }));

  return [...interviews, ...offers, ...toLog, ...followUps, ...deadlines];
}

/**
 * The next interviews after today, soonest first. Today's are already in
 * the "Today" list, so they don't repeat here.
 */
export function nextInterviews(
  apps: DashboardApplication[],
  clock: Clock,
  limit: number,
): InterviewOf[] {
  const today = dayIn(clock.now, clock.timeZone);
  return scheduledInterviews(apps)
    .filter(
      ({ interview }) =>
        dayIn(new Date(interview.scheduledAt), clock.timeZone) > today,
    )
    .slice(0, limit);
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

/** A share: `part` of `whole`, and their ratio (null while `whole` is 0). */
export type Rate = { part: number; whole: number; value: number | null };

export type Conversion = {
  /** Applications sent, answered (any reply), interviewed and with an offer. */
  counts: {
    sent: number;
    answered: number;
    interviewed: number;
    offers: number;
  };
  /** Sent applications that got any answer: interview, offer or rejection. */
  response: Rate;
  /** Sent applications that reached the interview stage. */
  interview: Rate;
  /** Interviews done whose result is known that led to another round or an offer. */
  passed: Rate;
  /** Sent applications that ended in an offer. */
  offer: Rate;
};

const rate = (part: number, whole: number): Rate => ({
  part,
  whole,
  value: whole > 0 ? part / whole : null,
});

/**
 * How the search converts, as it stood at `at` (screen 07). Built on the
 * status history, so the same function gives today's rates and the ones of
 * a month ago. An application counts as sent once it has an applied date
 * or went through applied, interview or offer.
 *
 * An interview done counts as passed when the application had a later round
 * or reached an offer, and as failed when it was rejected afterwards; while
 * neither happened its result is unknown and it stays out of the rate.
 */
export function conversion(
  apps: DashboardApplication[],
  at: Date,
  timeZone: string,
): Conversion {
  const moment = at.toISOString();
  const day = dayIn(at, timeZone);
  let sent = 0;
  let answered = 0;
  let interviewed = 0;
  let offers = 0;
  let passed = 0;
  let resolved = 0;

  for (const app of apps) {
    const steps = app.history.length
      ? app.history
      : [{ to: app.status, at: app.statusChangedAt ?? moment }];
    const reached = (...statuses: ApplicationStatus[]) =>
      steps.some((step) => statuses.includes(step.to) && step.at <= moment);
    const rejectedAt = steps
      .filter((step) => step.to === "rejected" && step.at <= moment)
      .map((step) => step.at)
      .sort()
      .at(-1);

    const isSent =
      (!!app.appliedAt && app.appliedAt <= day) ||
      reached("applied", "interview", "offer");
    if (!isSent) continue;
    sent += 1;
    const isInterviewed = reached("interview", "offer");
    const isOffer = reached("offer");
    if (isInterviewed || reached("rejected")) answered += 1;
    if (isInterviewed) interviewed += 1;
    if (isOffer) offers += 1;

    const rounds = app.interviews
      .filter(
        (
          interview,
        ): interview is DashboardInterview & { scheduledAt: string } =>
          interview.status !== "cancelled" && !!interview.scheduledAt,
      )
      .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
    rounds.forEach((interview, index) => {
      if (interview.status !== "done" || interview.scheduledAt > moment) return;
      if (index < rounds.length - 1 || isOffer) {
        passed += 1;
        resolved += 1;
      } else if (rejectedAt && rejectedAt >= interview.scheduledAt) {
        resolved += 1;
      }
    });
  }

  return {
    counts: { sent, answered, interviewed, offers },
    response: rate(answered, sent),
    interview: rate(interviewed, sent),
    passed: rate(passed, resolved),
    offer: rate(offers, sent),
  };
}

export type MetricKey = "response" | "interview" | "passed" | "offer";
export const METRICS: readonly MetricKey[] = [
  "response",
  "interview",
  "passed",
  "offer",
];

/**
 * Each rate today and how many percentage points it moved since
 * TREND_DAYS ago (null when either side has no data yet).
 */
export function metricTrends(
  apps: DashboardApplication[],
  clock: Clock,
): Record<MetricKey, Rate & { delta: number | null }> {
  const now = conversion(apps, clock.now, clock.timeZone);
  const before = conversion(
    apps,
    new Date(clock.now.getTime() - TREND_DAYS * DAY),
    clock.timeZone,
  );
  const trend = (key: MetricKey) => {
    const a = now[key].value;
    const b = before[key].value;
    return {
      ...now[key],
      delta: a === null || b === null ? null : Math.round((a - b) * 100),
    };
  };
  return {
    response: trend("response"),
    interview: trend("interview"),
    passed: trend("passed"),
    offer: trend("offer"),
  };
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
