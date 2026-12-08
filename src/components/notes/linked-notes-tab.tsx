import { NotebookPen } from "lucide-react";
import { getTranslations } from "next-intl/server";

import {
  LinkedNotesList,
  NewLinkedNote,
  NotesBoard,
} from "@/components/notes/linked-notes";
import { EmptyState } from "@/components/shared/empty-state";
import type { NoteLinks } from "@/lib/notes";
import { loadLinkedNotes } from "@/server/notes/queries";

/**
 * Notes tab of an application or company: its notes and "New note", which
 * starts one already linked to it.
 */
export async function LinkedNotesTab({
  level,
  id,
  links,
}: {
  level: "company" | "application";
  id: string;
  /** Links of a new note from this tab. */
  links: NoteLinks;
}) {
  const [{ notes, options }, t] = await Promise.all([
    loadLinkedNotes(level, id),
    getTranslations("notes"),
  ]);
  const newNote = <NewLinkedNote links={links} />;
  const now = new Date().toISOString();

  if (notes.length === 0) {
    return (
      <EmptyState
        icon={NotebookPen}
        title={t(`linked.empty.${level}.title`)}
        description={t(`linked.empty.${level}.body`)}
        action={newNote}
      />
    );
  }

  return (
    <div className="grid gap-4">
      <h2 className="sr-only">{t("linked.title")}</h2>
      <div className="flex items-start justify-between gap-4">
        <p className="pt-2 text-sm text-muted-foreground">
          {t("linked.count", { count: notes.length })}
        </p>
        {newNote}
      </div>
      {/* A company's notes are a board of sticky notes. */}
      {level === "company" ? (
        <NotesBoard notes={notes} options={options} now={now} />
      ) : (
        <LinkedNotesList
          level={level}
          notes={notes}
          options={options}
          now={now}
        />
      )}
    </div>
  );
}
