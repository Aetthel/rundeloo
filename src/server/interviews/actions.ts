"use server";

import "server-only";

import { revalidatePath } from "next/cache";

import { appliedDateAfterMove } from "@/lib/applications";
import { fieldErrorsOf, type FormState } from "@/lib/form-state";
import { statusAfterInterview } from "@/lib/interviews";
import { createClient } from "@/lib/supabase/server";
import { idSchema } from "@/lib/validations/company";
import {
  type InterviewInput,
  interviewSchema,
  resultSchema,
  todaySchema,
} from "@/lib/validations/interview";
import { requireUser } from "@/server/auth/session";
import { servePreviewData } from "@/server/preview";

const FIELDS = [
  "type",
  "format",
  "status",
  "date",
  "time",
  "scheduledAt",
  "interviewer",
] as const;

function readInterview(formData: FormData) {
  return Object.fromEntries(
    FIELDS.map((name) => {
      const value = formData.get(name);
      return [name, typeof value === "string" ? value : ""];
    }),
  );
}

/** Success carries the saved values, so the list updates without a reload. */
export type SaveInterviewState =
  | Exclude<FormState, { status: "success" }>
  | { status: "success"; id: string; saved: InterviewInput };

function refresh(applicationId: string) {
  revalidatePath(`/applications/${applicationId}`, "layout");
  revalidatePath("/applications");
}

const columns = (saved: InterviewInput) => ({
  interview_type: saved.type,
  format: saved.format,
  status: saved.status,
  scheduled_at: saved.scheduledAt,
  interviewer_name: saved.interviewer,
});

/**
 * Adds an interview to an application and, when it was only saved or applied,
 * moves it to "interview".
 */
export async function createInterview(
  applicationId: string,
  today: string,
  _prev: SaveInterviewState,
  formData: FormData,
): Promise<SaveInterviewState> {
  const values = readInterview(formData);
  if (
    !idSchema.safeParse(applicationId).success ||
    !todaySchema.safeParse(today).success
  ) {
    return { status: "error", error: "notFound", values };
  }
  const parsed = interviewSchema.safeParse(values);
  if (!parsed.success) {
    return {
      status: "error",
      fieldErrors: fieldErrorsOf(parsed.error),
      values,
    };
  }
  const saved = parsed.data;

  // Dev preview without a session: the interview lives in local state only.
  if (await servePreviewData()) {
    return { status: "success", id: crypto.randomUUID(), saved };
  }

  const user = await requireUser();
  const supabase = await createClient();
  // RLS hides other users' applications: no row means not found.
  const { data: application, error: readError } = await supabase
    .from("applications")
    .select("status, applied_at, company_id")
    .eq("id", applicationId)
    .maybeSingle();
  if (readError) {
    console.error("Could not read application", user.id, readError.code);
    return { status: "error", error: "saveFailed", values };
  }
  if (!application) return { status: "error", error: "notFound", values };

  const { data, error } = await supabase
    .from("interviews")
    .insert({ ...columns(saved), application_id: applicationId })
    .select("id")
    .single();
  if (error) {
    console.error("Could not create interview", user.id, error.code);
    return { status: "error", error: "saveFailed", values };
  }

  const moved = statusAfterInterview(application.status, saved.status);
  if (moved) {
    const { error: moveError } = await supabase
      .from("applications")
      .update({
        status: moved,
        status_changed_at: new Date().toISOString(),
        applied_at: appliedDateAfterMove(moved, application.applied_at, today),
      })
      .eq("id", applicationId);
    // The interview is saved either way; the user can still move it by hand.
    if (moveError) {
      console.error("Could not move application", user.id, moveError.code);
    } else {
      revalidatePath(`/companies/${application.company_id}`);
    }
  }

  refresh(applicationId);
  return { status: "success", id: data.id, saved };
}

/** Bound to the interview id in its edit popup. */
export async function updateInterview(
  id: string,
  _prev: SaveInterviewState,
  formData: FormData,
): Promise<SaveInterviewState> {
  const values = readInterview(formData);
  if (!idSchema.safeParse(id).success) {
    return { status: "error", error: "notFound", values };
  }
  const parsed = interviewSchema.safeParse(values);
  if (!parsed.success) {
    return {
      status: "error",
      fieldErrors: fieldErrorsOf(parsed.error),
      values,
    };
  }
  const saved = parsed.data;
  if (await servePreviewData()) return { status: "success", id, saved };

  const user = await requireUser();
  const supabase = await createClient();
  // RLS hides other users' rows: zero rows updated means not found.
  const { data, error } = await supabase
    .from("interviews")
    .update(columns(saved))
    .eq("id", id)
    .select("application_id");
  if (error) {
    console.error("Could not update interview", user.id, error.code);
    return { status: "error", error: "saveFailed", values };
  }
  if (!data.length) return { status: "error", error: "notFound", values };

  refresh(data[0].application_id);
  return { status: "success", id, saved };
}

/** One-click result for an interview: done or cancelled. */
export async function setInterviewResult(
  id: string,
  result: "done" | "cancelled",
): Promise<FormState> {
  const parsed = resultSchema.safeParse(result);
  if (!idSchema.safeParse(id).success || !parsed.success) {
    return { status: "error", error: "notFound" };
  }
  if (await servePreviewData()) return { status: "success" };

  const user = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("interviews")
    .update({ status: parsed.data })
    .eq("id", id)
    .select("application_id");
  if (error) {
    console.error("Could not update interview", user.id, error.code);
    return { status: "error", error: "saveFailed" };
  }
  if (!data.length) return { status: "error", error: "notFound" };

  refresh(data[0].application_id);
  return { status: "success" };
}

/** Deletes an interview; its prep checklist goes with it (cascade). */
export async function deleteInterview(id: string): Promise<FormState> {
  if (!idSchema.safeParse(id).success) {
    return { status: "error", error: "notFound" };
  }
  if (await servePreviewData()) return { status: "success" };

  const user = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("interviews")
    .delete()
    .eq("id", id)
    .select("application_id");
  if (error) {
    console.error("Could not delete interview", user.id, error.code);
    return { status: "error", error: "deleteFailed" };
  }
  if (!data.length) return { status: "error", error: "notFound" };

  refresh(data[0].application_id);
  return { status: "success" };
}
