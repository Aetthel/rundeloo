"use server";

import "server-only";

import { revalidatePath } from "next/cache";
import { getLocale } from "next-intl/server";

import { isLocale } from "@/i18n/config";
import {
  isInChecklist,
  localizedQuestion,
  QUESTION_COLUMNS,
} from "@/lib/questions";
import { createClient } from "@/lib/supabase/server";
import { idSchema } from "@/lib/validations/company";
import { requireUser } from "@/server/auth/session";
import { addChecklistItem } from "@/server/interviews/actions";
import { servePreviewData } from "@/server/preview";

export type AddQuestionResult = { ok: true } | { ok: false; error: string };

/**
 * "Add to prep" (screen 17): puts a question of the bank at the end of an
 * interview's checklist, in the user's language. The text is read here, never
 * taken from the browser.
 */
export async function addQuestionToPrep(
  questionId: string,
  interviewId: string,
): Promise<AddQuestionResult> {
  if (
    !idSchema.safeParse(questionId).success ||
    !idSchema.safeParse(interviewId).success
  ) {
    return { ok: false, error: "unexpected" };
  }
  // Dev preview without a session: the screen keeps the change locally.
  if (await servePreviewData()) return { ok: true };

  const user = await requireUser();
  const supabase = await createClient();
  // RLS hides other users' interviews: no row means not found.
  const [question, interview, locale] = await Promise.all([
    supabase
      .from("question_bank")
      .select(QUESTION_COLUMNS)
      .eq("id", questionId)
      .maybeSingle(),
    supabase
      .from("interviews")
      .select("checklist_items(label)")
      .eq("id", interviewId)
      .maybeSingle(),
    getLocale(),
  ]);
  const readError = question.error ?? interview.error;
  if (readError) {
    console.error("Could not read question", user.id, readError.code);
    return { ok: false, error: "saveFailed" };
  }
  if (!question.data) return { ok: false, error: "questionNotFound" };
  if (!interview.data) return { ok: false, error: "notFound" };

  // Added already (another tab, a double click): nothing left to do.
  const labels = interview.data.checklist_items.map((item) => item.label);
  if (isInChecklist(question.data, labels)) {
    revalidatePath("/questions");
    return { ok: true };
  }

  const result = await addChecklistItem(
    interviewId,
    localizedQuestion(question.data, isLocale(locale) ? locale : "en").question,
  );
  return result.ok ? { ok: true } : result;
}
