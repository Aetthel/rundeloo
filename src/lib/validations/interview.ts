import { z } from "zod";

// Error messages are i18n keys under "interviews.errors".

export const INTERVIEW_TYPES = [
  "hr",
  "technical",
  "system_design",
  "behavioral",
] as const;
export const INTERVIEW_FORMATS = ["video", "phone", "onsite"] as const;
export const INTERVIEW_STATUSES = ["scheduled", "done", "cancelled"] as const;

/**
 * Interview form. The browser sends the day and time as typed, plus the exact
 * moment they mean in the user's time zone, which the server can't know.
 */
export const interviewSchema = z
  .strictObject({
    type: z.enum(INTERVIEW_TYPES, "typeRequired"),
    format: z.enum(INTERVIEW_FORMATS, "formatRequired"),
    status: z.enum(INTERVIEW_STATUSES, "unexpected"),
    date: z.string().min(1, "dateRequired"),
    time: z.string().min(1, "timeRequired"),
    scheduledAt: z.iso.datetime("dateRequired").or(z.literal("")),
    interviewer: z
      .string()
      .trim()
      .max(120, "tooLong")
      .transform((value) => value || null),
  })
  // Both typed but not a real moment.
  .refine((data) => !data.date || !data.time || data.scheduledAt !== "", {
    path: ["date"],
    message: "dateRequired",
  })
  .transform(({ type, format, status, scheduledAt, interviewer }) => ({
    type,
    format,
    status,
    scheduledAt,
    interviewer,
  }));

/** Result given to an interview in one click. */
export const resultSchema = z.enum(["done", "cancelled"]);

/** The user's local day, for the applied date of a moved application. */
export const todaySchema = z.iso.date();

export type InterviewInput = z.output<typeof interviewSchema>;
