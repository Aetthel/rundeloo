import type { ApplicationStatus } from "@/lib/constants";

type Dated = { scheduledAt: string | null; status: string };

const time = (item: Dated) =>
  item.scheduledAt ? new Date(item.scheduledAt).getTime() : 0;
const soonestFirst = (a: Dated, b: Dated) => time(a) - time(b);
const newestFirst = (a: Dated, b: Dated) => time(b) - time(a);

/**
 * Interviews by what the user has to do with them: say how it went (the date
 * passed), attend it, or nothing (done and cancelled).
 */
export function groupInterviews<T extends Dated>(items: T[], now: Date) {
  const scheduled = items.filter((item) => item.status === "scheduled");
  return {
    toConfirm: scheduled
      .filter((item) => time(item) <= now.getTime())
      .sort(soonestFirst),
    upcoming: scheduled
      .filter((item) => time(item) > now.getTime())
      .sort(soonestFirst),
    done: items.filter((item) => item.status === "done").sort(newestFirst),
    cancelled: items
      .filter((item) => item.status === "cancelled")
      .sort(newestFirst),
  };
}

/** Date of the next interview, or null. */
export function nextInterviewAt(items: Dated[], now: Date): string | null {
  return groupInterviews(items, now).upcoming[0]?.scheduledAt ?? null;
}

/**
 * Status of the application once it gets an interview: saved and applied ones
 * move to "interview". Null when nothing changes.
 */
export function statusAfterInterview(
  current: ApplicationStatus,
  interviewStatus: string,
): ApplicationStatus | null {
  if (interviewStatus === "cancelled") return null;
  return current === "saved" || current === "applied" ? "interview" : null;
}

/** Least time between two interviews of the same user. */
export const INTERVIEW_GAP_MINUTES = 60;

type Booked = { id: string; scheduledAt: string | null; status: string };

/**
 * The interview that leaves less than an hour to one at `at`, if any.
 * Cancelled interviews and the one being edited (`ignoreId`) don't count.
 */
export function clashingInterview<T extends Booked>(
  at: string,
  others: T[],
  ignoreId?: string,
): T | null {
  const when = new Date(at).getTime();
  const gap = INTERVIEW_GAP_MINUTES * 60_000;
  return (
    others.find(
      (other) =>
        other.id !== ignoreId &&
        other.status !== "cancelled" &&
        other.scheduledAt !== null &&
        Math.abs(new Date(other.scheduledAt).getTime() - when) < gap,
    ) ?? null
  );
}
