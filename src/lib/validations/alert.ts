import { z } from "zod";

import { SNOOZE_DAYS } from "@/lib/alerts";

// Error messages are i18n keys under "alerts.errors".

/**
 * Which alert: a row by its id, or the automatic follow-up of an application
 * (it has no row until the user acts on it).
 */
export const alertRefSchema = z.union([
  z.strictObject({ id: z.uuid() }),
  z.strictObject({ applicationId: z.uuid() }),
]);

/** What to do with it. Reopen brings a done alert back to pending. */
export const alertChangeSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("done") }),
  z.strictObject({ kind: z.literal("dismiss") }),
  z.strictObject({ kind: z.literal("reopen") }),
  z.strictObject({
    kind: z.literal("snooze"),
    days: z.union(SNOOZE_DAYS.map((days) => z.literal(days))),
  }),
]);

/** "Mark all as done": the alerts shown as due, at most a screenful. */
export const alertRefsSchema = z.array(alertRefSchema).min(1).max(100);

export type AlertRef = z.infer<typeof alertRefSchema>;
export type AlertChange = z.infer<typeof alertChangeSchema>;
