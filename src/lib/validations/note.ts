import { z } from "zod";

import { TITLE_MAX } from "@/lib/notes";

// Error messages are i18n keys under "notes.errors".

/** Largest document saved, as JSON text: far beyond any real note. */
export const CONTENT_MAX = 500_000;

export const noteTitleSchema = z
  .string()
  .trim()
  .max(TITLE_MAX, "titleTooLong")
  .transform((value) => value || null);

/** A TipTap document: checked for shape and size, not node by node. */
export const noteContentSchema = z
  .looseObject({
    type: z.literal("doc"),
    content: z.array(z.unknown()).optional(),
  })
  .refine((doc) => JSON.stringify(doc).length <= CONTENT_MAX, "tooLong");

const optionalId = z.uuid("notFound").nullable();

export const noteLinksSchema = z.strictObject({
  companyId: optionalId,
  applicationId: optionalId,
  interviewId: optionalId,
});
