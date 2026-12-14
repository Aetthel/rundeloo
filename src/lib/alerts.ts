import { FOLLOW_UP_DAYS } from "@/lib/applications";
import type { ApplicationStatus } from "@/lib/constants";
import { addDays, dayIn, noonIn } from "@/lib/dates";
import type { Database } from "@/types/database";

type Enums = Database["public"]["Enums"];
export type AlertType = Enums["alert_type"];
export type AlertStatus = Enums["alert_status"];

/** An `alerts` row as the bell needs it. */
export type AlertRow = {
  id: string;
  type: AlertType;
  /** What the user wrote, or a stored text. Empty: the type says it. */
  message: string;
  dueAt: string | null;
  status: AlertStatus;
};

/** An application with its alerts, as the query returns it. */
export type AlertSource = {
  app: {
    id: string;
    roleTitle: string;
    status: ApplicationStatus;
    /** YYYY-MM-DD. */
    appliedAt: string | null;
    company: { id: string; name: string; logo: string | null };
  };
  alerts: AlertRow[];
};

/** One alert of the bell (screen 12): a row, or the automatic follow-up. */
export type AlertItem = Omit<AlertRow, "id"> & {
  /** Row id, or `auto-<application id>` for the automatic follow-up. */
  id: string;
  /** True for the follow-up due a week after applying: it has no row yet. */
  automatic: boolean;
  app: AlertSource["app"];
};

export const AUTO_PREFIX = "auto-";

/**
 * Every alert of the user: their rows, plus the automatic follow-up of each
 * application sent a week ago with no news. As in the calendar, a follow-up
 * row (added by hand, or left by acting on the automatic one) replaces the
 * automatic follow-up of its application for good.
 */
export function alertItems(
  sources: AlertSource[],
  timeZone: string,
): AlertItem[] {
  return sources.flatMap(({ app, alerts }) => {
    const rows = alerts.map((row) => ({ ...row, automatic: false, app }));
    const hasFollowUp = alerts.some((row) => row.type === "follow_up");
    if (hasFollowUp || app.status !== "applied" || !app.appliedAt) {
      return rows;
    }
    return [
      ...rows,
      {
        id: `${AUTO_PREFIX}${app.id}`,
        type: "follow_up" as const,
        message: "",
        dueAt: noonIn(addDays(app.appliedAt, FOLLOW_UP_DAYS), timeZone),
        status: "pending" as const,
        automatic: true,
        app,
      },
    ];
  });
}

const time = (item: AlertItem) =>
  item.dueAt ? new Date(item.dueAt).getTime() : 0;

/**
 * Pending alerts by when they are due in the user's day: overdue (oldest
 * first), today and upcoming (soonest first). Alerts without a date count as
 * today. Done alerts come apart, latest first; dismissed ones are gone.
 */
export function groupAlerts(items: AlertItem[], now: Date, timeZone: string) {
  const today = dayIn(now, timeZone);
  const dayOf = (item: AlertItem) =>
    item.dueAt ? dayIn(new Date(item.dueAt), timeZone) : today;
  const pending = items
    .filter((item) => item.status === "pending")
    .sort((a, b) => time(a) - time(b));
  return {
    overdue: pending.filter((item) => dayOf(item) < today),
    today: pending.filter((item) => dayOf(item) === today),
    upcoming: pending.filter((item) => dayOf(item) > today),
    done: items
      .filter((item) => item.status === "done")
      .sort((a, b) => time(b) - time(a)),
  };
}

/** The bell's badge: pending alerts overdue or due today. */
export function badgeCount(
  items: AlertItem[],
  now: Date,
  timeZone: string,
): number {
  const { overdue, today } = groupAlerts(items, now, timeZone);
  return overdue.length + today.length;
}

/** How far "Snooze" moves an alert, in days. */
export const SNOOZE_DAYS = [1, 3, 7] as const;
export type SnoozeDays = (typeof SNOOZE_DAYS)[number];

/** Noon of the day `days` after today, in the user's time zone. */
export function snoozedUntil(
  days: SnoozeDays,
  now: Date,
  timeZone: string,
): string {
  return noonIn(addDays(dayIn(now, timeZone), days), timeZone);
}

/** Whole days from today to an alert's day (negative when overdue). */
export function daysFromToday(
  dueAt: string,
  now: Date,
  timeZone: string,
): number {
  const due = new Date(`${dayIn(new Date(dueAt), timeZone)}T00:00:00Z`);
  const today = new Date(`${dayIn(now, timeZone)}T00:00:00Z`);
  return Math.round((due.getTime() - today.getTime()) / 86_400_000);
}
