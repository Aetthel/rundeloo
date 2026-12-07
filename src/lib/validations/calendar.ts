import { z } from "zod";

/** Longest note kept with a follow-up. */
export const FOLLOW_UP_NOTE_MAX = 200;

const applicationId = z.uuid("applicationRequired");
const day = z.iso.date("invalidDate");

/** "+ Add to this day" → follow-up: which application, which day, a short note. */
export const followUpSchema = z.object({
  applicationId,
  day,
  note: z.string().trim().max(FOLLOW_UP_NOTE_MAX, "tooLong"),
});

/** "+ Add to this day" → deadline of an application not sent yet. */
export const deadlineSchema = z.object({ applicationId, day });

export type FollowUpInput = z.infer<typeof followUpSchema>;
export type DeadlineInput = z.infer<typeof deadlineSchema>;
