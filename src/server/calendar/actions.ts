"use server";

import "server-only";

import { revalidatePath } from "next/cache";

import { fieldErrorsOf, type FormState } from "@/lib/form-state";
import { noonIn } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { deadlineSchema, followUpSchema } from "@/lib/validations/calendar";
import { getUserClock } from "@/server/account/clock";
import { requireUser } from "@/server/auth/session";
import { servePreviewData } from "@/server/preview";

type FollowUpField = "applicationId" | "day" | "note";
type DeadlineField = "applicationId" | "day";

const text = (formData: FormData, name: string) =>
  String(formData.get(name) ?? "");

/** After a change the calendar, the dashboard and the application refresh. */
function refresh(applicationId: string) {
  revalidatePath("/calendar");
  revalidatePath("/dashboard");
  revalidatePath(`/applications/${applicationId}`, "layout");
}

/**
 * "+ Add to this day" → Add follow-up. Stored as a pending follow-up alert
 * due that day; it replaces the automatic follow-up of the application.
 */
export async function createFollowUp(
  _prev: FormState<FollowUpField>,
  formData: FormData,
): Promise<FormState<FollowUpField>> {
  const values = {
    applicationId: text(formData, "applicationId"),
    day: text(formData, "day"),
    note: text(formData, "note"),
  };
  const parsed = followUpSchema.safeParse(values);
  if (!parsed.success) {
    return {
      status: "error",
      fieldErrors: fieldErrorsOf(parsed.error),
      values,
    };
  }
  if (await servePreviewData()) return { status: "success" };

  const user = await requireUser();
  const supabase = await createClient();
  const { timeZone } = await getUserClock();
  // RLS only lets the owner add alerts to an application.
  const { error } = await supabase.from("alerts").insert({
    application_id: parsed.data.applicationId,
    alert_type: "follow_up",
    message: parsed.data.note,
    // Noon in the user's zone: the calendar shows it on the day they picked.
    due_at: noonIn(parsed.data.day, timeZone),
  });
  if (error) {
    console.error("Could not create follow-up", user.id, error.code);
    return { status: "error", error: "saveFailed", values };
  }

  refresh(parsed.data.applicationId);
  return { status: "success" };
}

/** "+ Add to this day" → Set deadline: the day the posting closes. */
export async function setDeadline(
  _prev: FormState<DeadlineField>,
  formData: FormData,
): Promise<FormState<DeadlineField>> {
  const values = {
    applicationId: text(formData, "applicationId"),
    day: text(formData, "day"),
  };
  const parsed = deadlineSchema.safeParse(values);
  if (!parsed.success) {
    return {
      status: "error",
      fieldErrors: fieldErrorsOf(parsed.error),
      values,
    };
  }
  if (await servePreviewData()) return { status: "success" };

  const user = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("applications")
    .update({ deadline: parsed.data.day })
    .eq("id", parsed.data.applicationId)
    // Only not-yet-sent applications have a deadline the calendar shows.
    .in("status", ["saved", "applied"])
    .select("company_id");
  if (error) {
    console.error("Could not set deadline", user.id, error.code);
    return { status: "error", error: "saveFailed", values };
  }
  if (!data.length) {
    return {
      status: "error",
      fieldErrors: { applicationId: "notOpen" },
      values,
    };
  }

  refresh(parsed.data.applicationId);
  revalidatePath("/applications");
  revalidatePath(`/companies/${data[0].company_id}`);
  return { status: "success" };
}
