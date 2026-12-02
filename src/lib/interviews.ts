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
