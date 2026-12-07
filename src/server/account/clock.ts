import "server-only";

import { getLocale } from "next-intl/server";
import { cache } from "react";

import { isLocale } from "@/i18n/config";
import { WEEK_STARTS_ON } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/server/auth/session";
import { servePreviewData } from "@/server/preview";

export type UserClock = {
  /** IANA time zone that decides what "today" is. */
  timeZone: string;
  /** First day of the week: 0 is Sunday. */
  weekStartsOn: number;
};

/** Time zone of the server, for profiles that don't have one. */
export const serverTimeZone = () =>
  Intl.DateTimeFormat().resolvedOptions().timeZone;

/**
 * The user's time zone (`profiles.timezone`, set at sign-up from the browser)
 * and first weekday (from the UI language). Memoized per request.
 */
export const getUserClock = cache(async (): Promise<UserClock> => {
  const locale = await getLocale();
  const weekStartsOn = WEEK_STARTS_ON[isLocale(locale) ? locale : "en"];
  if (await servePreviewData()) {
    return { timeZone: serverTimeZone(), weekStartsOn };
  }

  const user = await requireUser();
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("timezone")
    .eq("user_id", user.id)
    .maybeSingle();
  return {
    timeZone: validTimeZone(data?.timezone) ?? serverTimeZone(),
    weekStartsOn,
  };
});

/** The stored zone, if the runtime knows it. */
function validTimeZone(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return value;
  } catch {
    return null;
  }
}
