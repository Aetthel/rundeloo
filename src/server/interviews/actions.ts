"use server";

import "server-only";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";

import { appliedDateAfterMove } from "@/lib/applications";
import { addDays, dayIn, noonIn } from "@/lib/dates";
import { fieldErrorsOf, type FormState } from "@/lib/form-state";
import {
  interviewNoteDoc,
  isNoteOf,
  isPlainNote,
  NOTE_MOMENTS,
  type NoteMoment,
} from "@/lib/interview-notes";
import { canMarkDone, CHECKLIST_MAX, nextPosition } from "@/lib/interview-prep";
import {
  clashingInterview,
  INTERVIEW_GAP_MINUTES,
  statusAfterInterview,
} from "@/lib/interviews";
import { createClient } from "@/lib/supabase/server";
import { idSchema } from "@/lib/validations/company";
import {
  checklistLabelSchema,
  type InterviewInput,
  interviewLogSchema,
  interviewSchema,
  interviewNoteSchema,
  noteMomentSchema,
  resultSchema,
  todaySchema,
} from "@/lib/validations/interview";
import { getUserClock } from "@/server/account/clock";
import { requireUser } from "@/server/auth/session";
import type { ChecklistItem } from "@/server/interviews/queries";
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
  // The question bank lists the interviews ahead and what their prep has.
  revalidatePath("/questions");
}

const columns = (saved: InterviewInput) => ({
  interview_type: saved.type,
  format: saved.format,
  status: saved.status,
  scheduled_at: saved.scheduledAt,
  interviewer_name: saved.interviewer,
});

/**
 * Whether the user already has an interview less than an hour from this
 * one (RLS keeps the read to their own interviews). Errors count as no clash:
 * the save itself reports a broken connection.
 */
async function clashes(
  supabase: Awaited<ReturnType<typeof createClient>>,
  saved: InterviewInput,
  ignoreId?: string,
): Promise<boolean> {
  if (!saved.scheduledAt || saved.status === "cancelled") return false;
  const when = new Date(saved.scheduledAt).getTime();
  const gap = INTERVIEW_GAP_MINUTES * 60_000;
  const { data, error } = await supabase
    .from("interviews")
    .select("id, scheduled_at, status")
    .neq("status", "cancelled")
    .gt("scheduled_at", new Date(when - gap).toISOString())
    .lt("scheduled_at", new Date(when + gap).toISOString());
  if (error) {
    // Let the save go on: blocking it on a failed check helps no one.
    console.error("Could not check interview clashes", error.code);
    return false;
  }
  const others = data.map((row) => ({
    id: row.id,
    scheduledAt: row.scheduled_at,
    status: row.status,
  }));
  return clashingInterview(saved.scheduledAt, others, ignoreId) !== null;
}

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
  if (await clashes(supabase, saved)) {
    return { status: "error", fieldErrors: { time: "timeClash" }, values };
  }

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
  // Only a new time (or reviving a cancelled one) is checked, so interviews
  // booked before the rule can still be edited.
  const { data: current } = await supabase
    .from("interviews")
    .select("scheduled_at, status")
    .eq("id", id)
    .maybeSingle();
  const rescheduled =
    !current ||
    current.status === "cancelled" ||
    !current.scheduled_at ||
    !saved.scheduledAt ||
    new Date(current.scheduled_at).getTime() !==
      new Date(saved.scheduledAt).getTime();
  if (rescheduled && (await clashes(supabase, saved, id))) {
    return { status: "error", fieldErrors: { time: "timeClash" }, values };
  }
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

/** Saves the short note of one moment; empty text removes it. */
export async function saveInterviewNote(
  interviewId: string,
  moment: NoteMoment,
  text: string,
): Promise<FormState> {
  const parsedMoment = noteMomentSchema.safeParse(moment);
  if (!idSchema.safeParse(interviewId).success || !parsedMoment.success) {
    return { status: "error", error: "notFound" };
  }
  const parsed = interviewNoteSchema.safeParse(text);
  if (!parsed.success) return { status: "error", error: "noteTooLong" };
  if (await servePreviewData()) return { status: "success" };

  const user = await requireUser();
  const supabase = await createClient();
  // RLS hides other users' interviews: no row means not found.
  const { data: interview, error: readError } = await supabase
    .from("interviews")
    .select("application_id, notes(id, content)")
    .eq("id", interviewId)
    .maybeSingle();
  if (readError) {
    console.error("Could not read interview", user.id, readError.code);
    return { status: "error", error: "saveFailed" };
  }
  if (!interview) return { status: "error", error: "notFound" };

  const existing = interview.notes.find((note) =>
    isNoteOf(note.content, parsedMoment.data),
  );
  // Formatted in the notes editor: saving plain text here would drop it.
  if (existing && !isPlainNote(existing.content)) {
    return { status: "error", error: "noteFormatted" };
  }
  const content = interviewNoteDoc(parsedMoment.data, parsed.data);
  const t = await getTranslations("interviews.notes");

  const { error } = !parsed.data
    ? existing
      ? await supabase.from("notes").delete().eq("id", existing.id)
      : { error: null }
    : existing
      ? await supabase.from("notes").update({ content }).eq("id", existing.id)
      : await supabase.from("notes").insert({
          user_id: user.id,
          interview_id: interviewId,
          title: t(`title.${parsedMoment.data}`),
          content,
        });
  if (error) {
    console.error("Could not save interview note", user.id, error.code);
    return { status: "error", error: "saveFailed" };
  }

  refresh(interview.application_id);
  return { status: "success" };
}

/** Deletes an interview with its checklist (cascade) and its short notes. */
export async function deleteInterview(id: string): Promise<FormState> {
  if (!idSchema.safeParse(id).success) {
    return { status: "error", error: "notFound" };
  }
  if (await servePreviewData()) return { status: "success" };

  const user = await requireUser();
  const supabase = await createClient();
  // Deleting the interview only unlinks its notes, so find them first.
  const { data: notes, error: readError } = await supabase
    .from("notes")
    .select("id, content")
    .eq("interview_id", id);
  if (readError) {
    console.error("Could not read interview notes", user.id, readError.code);
    return { status: "error", error: "deleteFailed" };
  }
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

  const shortNotes = notes
    .filter((note) => NOTE_MOMENTS.some((m) => isNoteOf(note.content, m)))
    .map((note) => note.id);
  if (shortNotes.length) {
    const { error: notesError } = await supabase
      .from("notes")
      .delete()
      .in("id", shortNotes);
    if (notesError) {
      console.error("Could not delete notes", user.id, notesError.code);
    }
  }

  refresh(data[0].application_id);
  return { status: "success" };
}

export type ChecklistResult<T = undefined> =
  { ok: true; data: T } | { ok: false; error: string };

/** Prep screen, log screen, application, calendar and dashboard. */
function refreshPrep(interviewId: string, applicationId: string) {
  revalidatePath(`/interviews/${interviewId}`, "layout");
  revalidatePath("/calendar");
  revalidatePath("/dashboard");
  refresh(applicationId);
}

/** Adds an item at the end of an interview's prep checklist (screen 15). */
export async function addChecklistItem(
  interviewId: string,
  label: string,
): Promise<ChecklistResult<ChecklistItem>> {
  if (!idSchema.safeParse(interviewId).success) {
    return { ok: false, error: "notFound" };
  }
  const parsed = checklistLabelSchema.safeParse(label);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }
  if (await servePreviewData()) {
    return {
      ok: true,
      data: {
        id: crypto.randomUUID(),
        label: parsed.data,
        done: false,
        position: Date.now(),
        generatedByAi: false,
      },
    };
  }

  const user = await requireUser();
  const supabase = await createClient();
  // RLS hides other users' interviews: no row means not found.
  const { data: interview, error: readError } = await supabase
    .from("interviews")
    .select("application_id, checklist_items(position)")
    .eq("id", interviewId)
    .maybeSingle();
  if (readError) {
    console.error("Could not read interview", user.id, readError.code);
    return { ok: false, error: "saveFailed" };
  }
  if (!interview) return { ok: false, error: "notFound" };
  if (interview.checklist_items.length >= CHECKLIST_MAX) {
    return { ok: false, error: "checklistFull" };
  }

  const { data, error } = await supabase
    .from("checklist_items")
    .insert({
      interview_id: interviewId,
      label: parsed.data,
      position: nextPosition(interview.checklist_items),
    })
    .select("id, label, is_completed, position, generated_by_ai")
    .single();
  if (error) {
    console.error("Could not add checklist item", user.id, error.code);
    return { ok: false, error: "saveFailed" };
  }

  refreshPrep(interviewId, interview.application_id);
  return {
    ok: true,
    data: {
      id: data.id,
      label: data.label,
      done: data.is_completed,
      position: data.position,
      generatedByAi: data.generated_by_ai,
    },
  };
}

/** Ticks or unticks one checklist item. */
export async function setChecklistItemDone(
  id: string,
  done: boolean,
): Promise<ChecklistResult> {
  if (!idSchema.safeParse(id).success || typeof done !== "boolean") {
    return { ok: false, error: "notFound" };
  }
  if (await servePreviewData()) return { ok: true, data: undefined };

  const user = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("checklist_items")
    .update({ is_completed: done })
    .eq("id", id)
    .select("interview_id, interview:interviews!inner(application_id)");
  if (error) {
    console.error("Could not update checklist item", user.id, error.code);
    return { ok: false, error: "saveFailed" };
  }
  if (!data.length) return { ok: false, error: "notFound" };

  refreshPrep(data[0].interview_id, data[0].interview.application_id);
  return { ok: true, data: undefined };
}

/** Removes one checklist item. */
export async function deleteChecklistItem(
  id: string,
): Promise<ChecklistResult> {
  if (!idSchema.safeParse(id).success) {
    return { ok: false, error: "notFound" };
  }
  if (await servePreviewData()) return { ok: true, data: undefined };

  const user = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("checklist_items")
    .delete()
    .eq("id", id)
    .select("interview_id, interview:interviews!inner(application_id)");
  if (error) {
    console.error("Could not delete checklist item", user.id, error.code);
    return { ok: false, error: "deleteFailed" };
  }
  if (!data.length) return { ok: false, error: "notFound" };

  refreshPrep(data[0].interview_id, data[0].interview.application_id);
  return { ok: true, data: undefined };
}

const LOG_FIELDS = [
  "status",
  "questions",
  "answers",
  "improvements",
  "applicationStatus",
  "thankYou",
] as const;
export type LogField = (typeof LOG_FIELDS)[number];

/**
 * Post-interview log (screen 16): result, what they asked, how it went and
 * what to improve. Can also move the application and add a thank-you
 * reminder for tomorrow (a follow-up alert).
 */
export async function saveInterviewLog(
  interviewId: string,
  _prev: FormState<LogField>,
  formData: FormData,
): Promise<FormState<LogField>> {
  const values = Object.fromEntries(
    LOG_FIELDS.map((name) => {
      const value = formData.get(name);
      return [name, typeof value === "string" ? value : ""];
    }),
  );
  if (!idSchema.safeParse(interviewId).success) {
    return { status: "error", error: "notFound", values };
  }
  const parsed = interviewLogSchema.safeParse(values);
  if (!parsed.success) {
    return {
      status: "error",
      fieldErrors: fieldErrorsOf(parsed.error),
      values,
    };
  }
  const log = parsed.data;
  if (await servePreviewData()) return { status: "success" };

  const user = await requireUser();
  const supabase = await createClient();
  // RLS hides other users' interviews: no row means not found.
  const { data: interview, error: readError } = await supabase
    .from("interviews")
    .select(
      "scheduled_at, application:applications!inner(id, status, applied_at, company_id, company:companies!inner(name))",
    )
    .eq("id", interviewId)
    .maybeSingle();
  if (readError) {
    console.error("Could not read interview", user.id, readError.code);
    return { status: "error", error: "saveFailed", values };
  }
  if (!interview) return { status: "error", error: "notFound", values };
  if (
    log.status === "done" &&
    !canMarkDone(interview.scheduled_at, new Date())
  ) {
    return { status: "error", fieldErrors: { status: "notYet" }, values };
  }

  const { error } = await supabase
    .from("interviews")
    .update({
      status: log.status,
      questions_asked: log.questions,
      my_answers: log.answers,
      improvements: log.improvements,
    })
    .eq("id", interviewId);
  if (error) {
    console.error("Could not save interview log", user.id, error.code);
    return { status: "error", error: "saveFailed", values };
  }

  const { application } = interview;
  const { timeZone } = await getUserClock();
  const today = dayIn(new Date(), timeZone);
  // The log is saved either way: a failed extra step is reported, not undone.
  let partial = false;

  if (log.applicationStatus && log.applicationStatus !== application.status) {
    const { error: moveError } = await supabase
      .from("applications")
      .update({
        status: log.applicationStatus,
        status_changed_at: new Date().toISOString(),
        applied_at: appliedDateAfterMove(
          log.applicationStatus,
          application.applied_at,
          today,
        ),
      })
      .eq("id", application.id);
    if (moveError) {
      console.error("Could not move application", user.id, moveError.code);
      partial = true;
    } else {
      revalidatePath(`/companies/${application.company_id}`);
    }
  }

  // Only for an interview that happened.
  if (log.thankYou && log.status === "done") {
    const t = await getTranslations("interviews.log");
    const dueAt = noonIn(addDays(today, 1), timeZone);
    // Saving the log again (or retrying) must not add a second reminder.
    const { data: existing, error: findError } = await supabase
      .from("alerts")
      .select("id")
      .eq("application_id", application.id)
      .eq("alert_type", "follow_up")
      .eq("status", "pending")
      .eq("due_at", dueAt)
      .limit(1);
    const { error: alertError } = findError
      ? { error: findError }
      : existing.length
        ? { error: null }
        : await supabase.from("alerts").insert({
            application_id: application.id,
            alert_type: "follow_up",
            message: t("thankYouMessage", {
              company: application.company.name,
            }),
            due_at: dueAt,
          });
    if (alertError) {
      console.error(
        "Could not add thank-you reminder",
        user.id,
        alertError.code,
      );
      partial = true;
    }
  }

  refreshPrep(interviewId, application.id);
  return partial
    ? { status: "error", error: "logPartlySaved" }
    : { status: "success" };
}
