type Dated = { scheduledAt: string | null; status: string };

const time = (item: Dated) =>
  item.scheduledAt ? new Date(item.scheduledAt).getTime() : 0;

/** Scheduled and still ahead. */
export function isUpcoming(item: Dated, now: Date): boolean {
  return item.status === "scheduled" && time(item) > now.getTime();
}

/** Scheduled, but its date has passed: the user still has to say how it went. */
export function needsResult(item: Dated, now: Date): boolean {
  return item.status === "scheduled" && time(item) <= now.getTime();
}

/** Upcoming soonest first; everything else newest first. */
export function splitInterviews<T extends Dated>(items: T[], now: Date) {
  return {
    upcoming: items
      .filter((item) => isUpcoming(item, now))
      .sort((a, b) => time(a) - time(b)),
    past: items
      .filter((item) => !isUpcoming(item, now))
      .sort((a, b) => time(b) - time(a)),
  };
}

/** Date of the next interview, or null. */
export function nextInterviewAt(items: Dated[], now: Date): string | null {
  return splitInterviews(items, now).upcoming[0]?.scheduledAt ?? null;
}
