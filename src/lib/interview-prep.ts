import type { Database } from "@/types/database";

type Enums = Database["public"]["Enums"];

/** Longest item of a prep checklist. */
export const CHECKLIST_LABEL_MAX = 120;

/** Most items a prep checklist can hold. */
export const CHECKLIST_MAX = 30;

/** Practice questions shown on the prep screen. */
export const PRACTICE_QUESTIONS = 5;

/** Longest answer of each field of the post-interview log. */
export const LOG_FIELD_MAX = 4000;

/**
 * Question bank type that trains for an interview type. The bank has no HR
 * questions: an HR round is practised with behavioral ones.
 */
export function questionTypeFor(
  type: Enums["interview_type"] | null,
): Enums["question_type"] | null {
  if (!type) return null;
  return type === "hr" ? "behavioral" : type;
}

/** Items done out of the total, and the share done (0 when empty). */
export function prepProgress(items: { done: boolean }[]) {
  const total = items.length;
  const done = items.filter((item) => item.done).length;
  return { done, total, percent: total ? Math.round((done / total) * 100) : 0 };
}

/**
 * Whether an interview can be logged as done: its time has come. One without
 * a date can always be. (Logging it as cancelled has no such limit.)
 */
export function canMarkDone(scheduledAt: string | null, now: Date): boolean {
  return !scheduledAt || new Date(scheduledAt).getTime() <= now.getTime();
}

/** Position for a new checklist item: after the last one. */
export function nextPosition(items: { position: number }[]): number {
  return items.reduce((max, item) => Math.max(max, item.position + 1), 0);
}
