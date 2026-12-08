"use server";

import "server-only";

import { revalidatePath } from "next/cache";
import { redirect, RedirectType } from "next/navigation";

import {
  canPin,
  EMPTY_DOC,
  type NoteLinks,
  linksAreConsistent,
  withDocAttrs,
} from "@/lib/notes";
import { createClient } from "@/lib/supabase/server";
import { idSchema } from "@/lib/validations/company";
import {
  noteContentSchema,
  noteLinksSchema,
  noteTitleSchema,
} from "@/lib/validations/note";
import { requireUser } from "@/server/auth/session";
import { servePreviewData } from "@/server/preview";
import type { Json } from "@/types/database";

/** i18n keys under "notes.errors". */
export type NoteError =
  | "notFound"
  | "saveFailed"
  | "deleteFailed"
  | "pinLimit"
  | "invalidLinks"
  | "tooLong"
  | "titleTooLong";

export type NoteResult<T = null> =
  { ok: true; data: T } | { ok: false; error: NoteError };

const ok = <T>(data: T): NoteResult<T> => ({ ok: true, data });
const fail = (error: NoteError): NoteResult<never> => ({ ok: false, error });

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** The notes screens and the pages that show a note's links. */
function refresh(links?: NoteLinks) {
  revalidatePath("/notes", "layout");
  if (links?.applicationId) {
    revalidatePath(`/applications/${links.applicationId}`, "layout");
  }
  if (links?.companyId)
    revalidatePath(`/companies/${links.companyId}`, "layout");
}

/**
 * Whether the links point to the user's own rows (RLS hides the rest) and
 * form a chain: the interview of that application, of that company.
 */
async function linksAreValid(
  supabase: Supabase,
  links: NoteLinks,
): Promise<boolean> {
  const [company, application, interview] = await Promise.all([
    links.companyId
      ? supabase
          .from("companies")
          .select("id")
          .eq("id", links.companyId)
          .maybeSingle()
      : null,
    links.applicationId
      ? supabase
          .from("applications")
          .select("id, company_id")
          .eq("id", links.applicationId)
          .maybeSingle()
      : null,
    links.interviewId
      ? supabase
          .from("interviews")
          .select("id, application_id")
          .eq("id", links.interviewId)
          .maybeSingle()
      : null,
  ]);
  if ([company, application, interview].some((read) => read?.error)) {
    return false;
  }
  if (links.companyId && !company?.data) return false;
  return linksAreConsistent(links, {
    applications: application?.data
      ? [{ id: application.data.id, companyId: application.data.company_id }]
      : [],
    interviews: interview?.data
      ? [
          {
            id: interview.data.id,
            applicationId: interview.data.application_id,
          },
        ]
      : [],
  });
}

/** New empty note, already linked when created from a company or application. */
export async function createNote(
  links: NoteLinks,
): Promise<NoteResult<{ id: string }>> {
  const parsed = noteLinksSchema.safeParse(links);
  if (!parsed.success) return fail("invalidLinks");
  if (await servePreviewData()) return ok({ id: crypto.randomUUID() });

  const user = await requireUser();
  const supabase = await createClient();
  if (!(await linksAreValid(supabase, parsed.data))) {
    return fail("invalidLinks");
  }
  const { data, error } = await supabase
    .from("notes")
    .insert({
      user_id: user.id,
      content: EMPTY_DOC,
      company_id: parsed.data.companyId,
      application_id: parsed.data.applicationId,
      interview_id: parsed.data.interviewId,
    })
    .select("id")
    .single();
  if (error) {
    console.error("Could not create note", user.id, error.code);
    return fail("saveFailed");
  }

  refresh(parsed.data);
  return ok({ id: data.id });
}

/**
 * Autosave of the editor: title and document. Doesn't revalidate, so the
 * open editor is never re-rendered under the user's cursor; the list on
 * screen updates itself.
 */
export async function saveNote(
  id: string,
  input: { title: string; content: unknown },
): Promise<NoteResult<{ updatedAt: string }>> {
  if (!idSchema.safeParse(id).success) return fail("notFound");
  const title = noteTitleSchema.safeParse(input.title);
  if (!title.success) return fail("titleTooLong");
  const content = noteContentSchema.safeParse(input.content);
  if (!content.success) return fail("tooLong");
  if (await servePreviewData()) {
    return ok({ updatedAt: new Date().toISOString() });
  }

  const user = await requireUser();
  const supabase = await createClient();
  // RLS hides other users' notes: no row means not found.
  const { data: current, error: readError } = await supabase
    .from("notes")
    .select("content")
    .eq("id", id)
    .maybeSingle();
  if (readError) {
    console.error("Could not read note", user.id, readError.code);
    return fail("saveFailed");
  }
  if (!current) return fail("notFound");

  const { data, error } = await supabase
    .from("notes")
    .update({
      title: title.data,
      content: withDocAttrs(current.content, content.data as Json),
    })
    .eq("id", id)
    .select("updated_at")
    .single();
  if (error) {
    console.error("Could not save note", user.id, error.code);
    return fail("saveFailed");
  }
  return ok({ updatedAt: data.updated_at });
}

/** Pins (up to three, for the sidebar) or unpins a note. */
export async function setNotePinned(
  id: string,
  pinned: boolean,
): Promise<NoteResult<{ pinnedAt: string | null }>> {
  if (!idSchema.safeParse(id).success) return fail("notFound");
  const pinnedAt = pinned ? new Date().toISOString() : null;
  if (await servePreviewData()) return ok({ pinnedAt });

  const user = await requireUser();
  const supabase = await createClient();
  if (pinned) {
    const { count, error } = await supabase
      .from("notes")
      .select("id", { count: "exact", head: true })
      .not("pinned_at", "is", null)
      .neq("id", id);
    if (error) {
      console.error("Could not count pinned notes", user.id, error.code);
      return fail("saveFailed");
    }
    if (!canPin(count ?? 0)) return fail("pinLimit");
  }

  const { data, error } = await supabase
    .from("notes")
    .update({ pinned_at: pinnedAt })
    .eq("id", id)
    .select("id");
  if (error) {
    console.error("Could not pin note", user.id, error.code);
    return fail("saveFailed");
  }
  if (!data.length) return fail("notFound");

  refresh();
  return ok({ pinnedAt });
}

/** Replaces what a note is linked to. */
export async function setNoteLinks(
  id: string,
  links: NoteLinks,
): Promise<NoteResult> {
  if (!idSchema.safeParse(id).success) return fail("notFound");
  const parsed = noteLinksSchema.safeParse(links);
  if (!parsed.success) return fail("invalidLinks");
  if (await servePreviewData()) return ok(null);

  const user = await requireUser();
  const supabase = await createClient();
  if (!(await linksAreValid(supabase, parsed.data))) {
    return fail("invalidLinks");
  }
  const { data, error } = await supabase
    .from("notes")
    .update({
      company_id: parsed.data.companyId,
      application_id: parsed.data.applicationId,
      interview_id: parsed.data.interviewId,
    })
    .eq("id", id)
    .select("id");
  if (error) {
    console.error("Could not link note", user.id, error.code);
    return fail("saveFailed");
  }
  if (!data.length) return fail("notFound");

  refresh(parsed.data);
  return ok(null);
}

/** Deletes a note for good and goes back to the notes list. */
export async function deleteNote(id: string): Promise<NoteResult> {
  if (!idSchema.safeParse(id).success) return fail("notFound");
  if (await servePreviewData()) return ok(null);

  const user = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notes")
    .delete()
    .eq("id", id)
    .select("company_id, application_id");
  if (error) {
    console.error("Could not delete note", user.id, error.code);
    return fail("deleteFailed");
  }
  if (!data.length) return fail("notFound");

  refresh({
    companyId: data[0].company_id,
    applicationId: data[0].application_id,
    interviewId: null,
  });
  // Leave the deleted note from here: re-rendering its page now would show
  // a 404, and replacing keeps it out of the browser history.
  redirect("/notes", RedirectType.replace);
}
