import { z } from "zod";

import { type ApplicationStatus, PIPELINE_FUNNEL } from "@/lib/constants";
import { INTERVIEW_NOTE_MAX, NOTE_MOMENTS } from "@/lib/interview-notes";
import { CHECKLIST_LABEL_MAX, LOG_FIELD_MAX } from "@/lib/interview-prep";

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

/** Short note of an interview; empty means no note. */
export const interviewNoteSchema = z
  .string()
  .trim()
  .max(INTERVIEW_NOTE_MAX, "noteTooLong");
export const noteMomentSchema = z.enum(NOTE_MOMENTS);

/** Result given to an interview in one click. */
export const resultSchema = z.enum(["done", "cancelled"]);

/** The user's local day, for the applied date of a moved application. */
export const todaySchema = z.iso.date();

export type InterviewInput = z.output<typeof interviewSchema>;

/** New item of a prep checklist. */
export const checklistLabelSchema = z
  .string()
  .trim()
  .min(1, "labelRequired")
  .max(CHECKLIST_LABEL_MAX, "tooLong");

const logText = z
  .string()
  .trim()
  .max(LOG_FIELD_MAX, "tooLong")
  .transform((value) => value || null);

/**
 * Post-interview log (screen 16). The application status is optional: empty
 * keeps it as it is. The thank-you checkbox sends "on" when ticked.
 */
export const interviewLogSchema = z
  .strictObject({
    status: z.enum(["done", "cancelled"], "resultRequired"),
    questions: logText,
    answers: logText,
    improvements: logText,
    applicationStatus: z
      .enum(PIPELINE_FUNNEL as [ApplicationStatus, ...ApplicationStatus[]])
      .or(z.literal("")),
    thankYou: z.enum(["on", ""]),
  })
  .transform(({ applicationStatus, thankYou, ...rest }) => ({
    ...rest,
    applicationStatus: applicationStatus || null,
    thankYou: thankYou === "on",
  }));

export type InterviewLogInput = z.output<typeof interviewLogSchema>;
