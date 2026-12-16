"use server";

import "server-only";

import { revalidatePath } from "next/cache";

import { appliedDateAfterMove } from "@/lib/applications";
import { fieldErrorsOf, type FormState } from "@/lib/form-state";
import { createClient } from "@/lib/supabase/server";
import {
  type ApplicationInput,
  applicationSchema,
  moveSchema,
} from "@/lib/validations/application";
import { idSchema } from "@/lib/validations/company";
import { requireUser } from "@/server/auth/session";
import { servePreviewData } from "@/server/preview";

export type MoveResult = { ok: true } | { ok: false; error: string };

/**
 * Moves an application to another status. Stamps status_changed_at and, when
 * the application has just been sent, the applied date. The status history
 * row is written by the database trigger.
 */
export async function moveApplication(
  id: string,
  status: string,
  today: string,
): Promise<MoveResult> {
  const parsed = moveSchema.safeParse({ id, status, today });
  if (!parsed.success) return { ok: false, error: "notFound" };
  const move = parsed.data;

  // Dev preview without a session: the board keeps the move in local state only.
  if (await servePreviewData()) return { ok: true };

  const user = await requireUser();
  const supabase = await createClient();
  // RLS hides other users' applications: no row means not found.
  const { data: current, error: readError } = await supabase
    .from("applications")
    .select("applied_at, company_id")
    .eq("id", move.id)
    .maybeSingle();
  if (readError) {
    console.error("Could not read application", user.id, readError.code);
    return { ok: false, error: "saveFailed" };
  }
  if (!current) return { ok: false, error: "notFound" };

  const { error } = await supabase
    .from("applications")
    .update({
      status: move.status,
      status_changed_at: new Date().toISOString(),
      applied_at: appliedDateAfterMove(
        move.status,
        current.applied_at,
        move.today,
      ),
    })
    .eq("id", move.id);
  if (error) {
    console.error("Could not move application", user.id, error.code);
    return { ok: false, error: "saveFailed" };
  }

  revalidatePath("/applications");
  revalidatePath("/questions");
  revalidatePath(`/companies/${current.company_id}`);
  return { ok: true };
}

const FIELDS = [
  "companyId",
  "roleTitle",
  "status",
  "workMode",
  "appliedAt",
  "deadline",
  "jobUrl",
] as const;

function readApplication(formData: FormData): Record<string, string> {
  return {
    ...Object.fromEntries(
      FIELDS.map((name) => {
        const value = formData.get(name);
        return [name, typeof value === "string" ? value : ""];
      }),
    ),
    // One checkbox per topic.
    folders: formData.getAll("folders").join(","),
  };
}

/** Success carries the saved values, so both views update without a reload. */
export type SaveApplicationState =
  | Exclude<FormState, { status: "success" }>
  | { status: "success"; id: string; saved: ApplicationInput };

/** Adds an application to one of the user's companies. */
export async function createApplication(
  _prev: SaveApplicationState,
  formData: FormData,
): Promise<SaveApplicationState> {
  const values = readApplication(formData);
  const parsed = applicationSchema.safeParse(values);
  if (!parsed.success) {
    return {
      status: "error",
      fieldErrors: fieldErrorsOf(parsed.error),
      values,
    };
  }
  const saved = parsed.data;

  // Dev preview without a session: the new card lives in local state only.
  if (await servePreviewData()) {
    return { status: "success", id: crypto.randomUUID(), saved };
  }

  const user = await requireUser();
  const supabase = await createClient();
  // RLS refuses a company that isn't the user's. The status history row is
  // written by the database trigger.
  const { data, error } = await supabase
    .from("applications")
    .insert({
      company_id: saved.companyId,
      role_title: saved.roleTitle,
      status: saved.status,
      status_changed_at: new Date().toISOString(),
      work_mode: saved.workMode,
      applied_at: saved.appliedAt,
      deadline: saved.deadline,
      job_url: saved.jobUrl,
      question_folders: saved.folders,
    })
    .select("id")
    .single();

  if (error) {
    console.error("Could not create application", user.id, error.code);
    return { status: "error", error: "saveFailed", values };
  }

  revalidatePath("/applications");
  revalidatePath("/questions");
  revalidatePath("/companies");
  revalidatePath(`/companies/${saved.companyId}`);
  return { status: "success", id: data.id, saved };
}

/** Bound to the application id in the edit popup of the table. */
export async function updateApplication(
  id: string,
  _prev: SaveApplicationState,
  formData: FormData,
): Promise<SaveApplicationState> {
  const values = readApplication(formData);
  if (!idSchema.safeParse(id).success) {
    return { status: "error", error: "notFound", values };
  }
  const parsed = applicationSchema.safeParse(values);
  if (!parsed.success) {
    return {
      status: "error",
      fieldErrors: fieldErrorsOf(parsed.error),
      values,
    };
  }
  const saved = parsed.data;

  // Dev preview without a session: the table keeps the change locally only.
  if (await servePreviewData()) return { status: "success", id, saved };

  const user = await requireUser();
  const supabase = await createClient();
  // RLS hides other users' rows, so this also checks ownership.
  const { data: current, error: readError } = await supabase
    .from("applications")
    .select("status, company_id")
    .eq("id", id)
    .maybeSingle();
  if (readError) {
    console.error("Could not read application", user.id, readError.code);
    return { status: "error", error: "saveFailed", values };
  }
  if (!current) return { status: "error", error: "notFound", values };

  const { error } = await supabase
    .from("applications")
    .update({
      company_id: saved.companyId,
      role_title: saved.roleTitle,
      status: saved.status,
      work_mode: saved.workMode,
      applied_at: saved.appliedAt,
      deadline: saved.deadline,
      job_url: saved.jobUrl,
      question_folders: saved.folders,
      // Only a real status change moves the card on the board.
      ...(saved.status !== current.status && {
        status_changed_at: new Date().toISOString(),
      }),
    })
    .eq("id", id);

  if (error) {
    // A company id that isn't the user's fails the foreign key or RLS check.
    console.error("Could not update application", user.id, error.code);
    return { status: "error", error: "saveFailed", values };
  }

  revalidatePath("/applications");
  revalidatePath("/questions");
  revalidatePath(`/companies/${current.company_id}`);
  if (saved.companyId !== current.company_id) {
    revalidatePath(`/companies/${saved.companyId}`);
  }
  return { status: "success", id, saved };
}

/** Deletes an application; its status history goes with it (cascade). */
export async function deleteApplication(id: string): Promise<FormState> {
  if (!idSchema.safeParse(id).success) {
    return { status: "error", error: "notFound" };
  }
  if (await servePreviewData()) return { status: "success" };

  const user = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("applications")
    .delete()
    .eq("id", id)
    .select("company_id");

  if (error) {
    console.error("Could not delete application", user.id, error.code);
    return { status: "error", error: "deleteFailed" };
  }
  if (!data.length) return { status: "error", error: "notFound" };

  revalidatePath("/applications");
  revalidatePath("/questions");
  revalidatePath(`/companies/${data[0].company_id}`);
  return { status: "success" };
}
