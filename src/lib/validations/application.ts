import { z } from "zod";

import {
  briefRoleTitle,
  isSentStatus,
  ROLE_TITLE_MAX,
} from "@/lib/applications";
import { normalizeWebsite } from "@/lib/companies";
import { type ApplicationStatus, PIPELINE_FUNNEL } from "@/lib/constants";
import { APPLICATION_FOLDERS } from "@/lib/questions";

// Error messages are i18n keys under "applications.errors".

/**
 * Role title as the application forms save it: cut down to the role itself
 * (see briefRoleTitle), then capped so it fits on one line of a board card.
 */
export const roleTitleSchema = z
  .string()
  .transform(briefRoleTitle)
  .pipe(
    z
      .string()
      .min(1, "roleTitleRequired")
      .max(ROLE_TITLE_MAX, "roleTitleTooLong"),
  );

/** "" from an empty date input becomes null; otherwise a real YYYY-MM-DD day. */
const optionalDate = z
  .string()
  .trim()
  .transform((value, ctx) => {
    if (!value) return null;
    const day = new Date(`${value}T00:00:00Z`);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      Number.isNaN(day.getTime()) ||
      day.toISOString().slice(0, 10) !== value
    ) {
      ctx.addIssue({ code: "custom", message: "invalidDate" });
      return z.NEVER;
    }
    return value;
  });

/** A status change; `today` is the user's local day, which the server can't know. */
export const moveSchema = z.object({
  id: z.uuid(),
  status: z.enum(
    PIPELINE_FUNNEL as [ApplicationStatus, ...ApplicationStatus[]],
  ),
  today: z.iso.date(),
});

/**
 * Every field the create and edit forms send. All required except the topics,
 * the deadline, and the applied date unless the status means it was sent.
 */
export const applicationSchema = z
  .strictObject({
    companyId: z.uuid("companyRequired"),
    roleTitle: roleTitleSchema,
    status: z.enum(
      PIPELINE_FUNNEL as [ApplicationStatus, ...ApplicationStatus[]],
    ),
    workMode: z.enum(["remote", "hybrid", "onsite"], "workModeRequired"),
    appliedAt: optionalDate,
    deadline: optionalDate,
    jobUrl: z
      .string()
      .trim()
      .min(1, "jobUrlRequired")
      .max(500, "tooLong")
      .transform((value, ctx) => {
        const url = normalizeWebsite(value);
        if (!url) {
          ctx.addIssue({ code: "custom", message: "invalidUrl" });
          return z.NEVER;
        }
        return url;
      }),
    /** Topics to prepare, as the form joins them: "frontend,databases". */
    folders: z
      .string()
      .transform((value) => [...new Set(value.split(",").filter(Boolean))])
      .pipe(z.array(z.enum(APPLICATION_FOLDERS, "unexpected"))),
  })
  .refine((data) => !isSentStatus(data.status) || data.appliedAt !== null, {
    path: ["appliedAt"],
    message: "appliedAtRequired",
    // Also when other fields fail, so every error shows at once.
    when: () => true,
  });

export type ApplicationInput = z.output<typeof applicationSchema>;
