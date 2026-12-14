"use server";

import "server-only";

import { revalidatePath } from "next/cache";

import { FOLLOW_UP_DAYS } from "@/lib/applications";
import { addDays, noonIn } from "@/lib/dates";
import { snoozedUntil } from "@/lib/alerts";
import { createClient } from "@/lib/supabase/server";
import {
  type AlertChange,
  alertChangeSchema,
  type AlertRef,
  alertRefSchema,
  alertRefsSchema,
} from "@/lib/validations/alert";
import { getUserClock } from "@/server/account/clock";
import { requireUser } from "@/server/auth/session";
import { servePreviewData } from "@/server/preview";
import type { Database } from "@/types/database";

type AlertUpdate = Database["public"]["Tables"]["alerts"]["Update"];

export type AlertResult = { ok: true } | { ok: false; error: string };

/** The bell lives in the shell: every page, plus the calendar and dashboard. */
function refresh() {
  revalidatePath("/", "layout");
}

/** Columns a change writes. */
function columnsFor(change: AlertChange, now: Date, timeZone: string) {
  switch (change.kind) {
    case "done":
      return { status: "done" as const };
    case "dismiss":
      return { status: "dismissed" as const };
    case "reopen":
      return { status: "pending" as const };
    case "snooze":
      return {
        status: "pending" as const,
        due_at: snoozedUntil(change.days, now, timeZone),
      };
  }
}

type Supabase = Awaited<ReturnType<typeof createClient>>;

/**
 * Applies a change to one alert. A row is updated. The automatic follow-up
 * has no row: acting on it stores one (type follow_up), which from then on
 * replaces the automatic follow-up of that application, as in the calendar.
 */
async function apply(
  supabase: Supabase,
  userId: string,
  ref: AlertRef,
  change: AlertChange,
  clock: { now: Date; timeZone: string },
): Promise<AlertResult> {
  const columns: AlertUpdate = columnsFor(change, clock.now, clock.timeZone);

  if ("id" in ref) {
    // RLS hides other users' alerts: zero rows updated means not found.
    const { data, error } = await supabase
      .from("alerts")
      .update(columns)
      .eq("id", ref.id)
      .select("id");
    if (error) {
      console.error("Could not update alert", userId, error.code);
      return { ok: false, error: "saveFailed" };
    }
    return data.length ? { ok: true } : { ok: false, error: "notFound" };
  }

  // The automatic follow-up only exists for an application sent with no news.
  const { data: app, error: readError } = await supabase
    .from("applications")
    .select("status, applied_at, alerts(id, alert_type)")
    .eq("id", ref.applicationId)
    .maybeSingle();
  if (readError) {
    console.error("Could not read application", userId, readError.code);
    return { ok: false, error: "saveFailed" };
  }
  if (!app || app.status !== "applied" || !app.applied_at) {
    return { ok: false, error: "notFound" };
  }
  // Already stored (another tab, a double click): the change goes to that
  // row instead. Two requests at the same instant can still both insert;
  // the bell then shows two follow-ups, which the user can clear by hand.
  const stored = app.alerts.find((alert) => alert.alert_type === "follow_up");
  if (stored) {
    const { error } = await supabase
      .from("alerts")
      .update(columns)
      .eq("id", stored.id);
    if (error) {
      console.error("Could not update follow-up", userId, error.code);
      return { ok: false, error: "saveFailed" };
    }
    return { ok: true };
  }
  const { error } = await supabase.from("alerts").insert({
    application_id: ref.applicationId,
    alert_type: "follow_up",
    // Empty: the bell and calendar say "Follow up with <company>".
    message: "",
    due_at: noonIn(addDays(app.applied_at, FOLLOW_UP_DAYS), clock.timeZone),
    status: "pending",
    ...columns,
  });
  if (error) {
    console.error("Could not store follow-up", userId, error.code);
    return { ok: false, error: "saveFailed" };
  }
  return { ok: true };
}

/** Done, snooze, dismiss or reopen one alert from the bell (screen 12). */
export async function updateAlert(
  ref: AlertRef,
  change: AlertChange,
): Promise<AlertResult> {
  const parsedRef = alertRefSchema.safeParse(ref);
  const parsedChange = alertChangeSchema.safeParse(change);
  if (!parsedRef.success || !parsedChange.success) {
    return { ok: false, error: "unexpected" };
  }
  // Dev preview without a session: the bell keeps the change locally.
  if (await servePreviewData()) return { ok: true };

  const user = await requireUser();
  const supabase = await createClient();
  const { timeZone } = await getUserClock();
  const result = await apply(
    supabase,
    user.id,
    parsedRef.data,
    parsedChange.data,
    { now: new Date(), timeZone },
  );
  if (result.ok) refresh();
  return result;
}

/** "Mark all as done": every alert the bell shows as due. */
export async function markAlertsDone(refs: AlertRef[]): Promise<AlertResult> {
  const parsed = alertRefsSchema.safeParse(refs);
  if (!parsed.success) return { ok: false, error: "unexpected" };
  if (await servePreviewData()) return { ok: true };

  const user = await requireUser();
  const supabase = await createClient();
  const { timeZone } = await getUserClock();
  const clock = { now: new Date(), timeZone };

  const ids = parsed.data.flatMap((ref) => ("id" in ref ? [ref.id] : []));
  if (ids.length) {
    const { error } = await supabase
      .from("alerts")
      .update({ status: "done" })
      .in("id", ids)
      // One already dismissed in another tab stays dismissed.
      .eq("status", "pending");
    if (error) {
      console.error("Could not update alerts", user.id, error.code);
      return { ok: false, error: "saveFailed" };
    }
  }
  const automatic = parsed.data.filter((ref) => !("id" in ref));
  const results = await Promise.all(
    automatic.map((ref) =>
      apply(supabase, user.id, ref, { kind: "done" }, clock),
    ),
  );

  refresh();
  const failed = results.find((result) => !result.ok);
  return failed ?? { ok: true };
}
