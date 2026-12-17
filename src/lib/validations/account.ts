import { z } from "zod";

import { validTimeZone } from "@/lib/time-zones";
import { currentPassword, fullName, newPassword } from "@/lib/validations/auth";

/** "system" is stored as null: follow the device (see docs/database.md). */
export const themeSchema = z.enum(["light", "dark", "system"]);

export const timeZoneSchema = z
  .string()
  .max(64)
  .refine((value) => validTimeZone(value) !== null);

// Error messages are i18n keys under "auth.errors".

/** Empty values from the form become null, so optional columns stay NULL. */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, "fieldTooLong")
    .transform((value) => value || null);

const optionalChoice = <const T extends readonly [string, ...string[]]>(
  values: T,
) => z.enum(values).or(z.literal("").transform(() => null));

export const SENIORITIES = ["junior", "mid"] as const;
export const SEARCH_TYPES = ["local", "remote", "international"] as const;

export const profileSchema = z.strictObject({
  fullName,
  targetRole: optionalText(80),
  seniority: optionalChoice(SENIORITIES),
  searchType: optionalChoice(SEARCH_TYPES),
  targetLocation: optionalText(120),
});

export const changePasswordSchema = z
  .strictObject({
    currentPassword,
    password: newPassword,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "passwordsDontMatch",
    path: ["confirmPassword"],
  });

/** What the user types to delete the account, in their language. */
export const DELETE_WORDS = { en: "DELETE", es: "BORRAR" } as const;

export const deleteAccountSchema = z.strictObject({
  // Either language: the interface can change in another tab meanwhile.
  confirmation: z
    .string()
    .trim()
    .toUpperCase()
    .pipe(z.enum(Object.values(DELETE_WORDS), "deleteWordMismatch")),
  currentPassword,
});
