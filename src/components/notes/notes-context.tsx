"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";

import { emitNoteChange } from "@/lib/note-events";
import type { LinkOptions, NoteSummary } from "@/server/notes/queries";

type NotesContextValue = {
  notes: NoteSummary[];
  options: LinkOptions;
  /** Server time of the page load, so relative dates match on both sides. */
  now: string;
  /** Updates a note in the list as the user edits it. */
  update: (id: string, patch: Partial<NoteSummary>) => void;
  add: (note: NoteSummary) => void;
  remove: (id: string) => void;
};

const NotesContext = createContext<NotesContextValue | null>(null);

/**
 * The notes list as the user sees it. Starts from the server and is edited
 * in place while typing, because autosave doesn't reload the page. Fresh
 * server data (after pinning, linking, creating) replaces it.
 */
export function NotesProvider({
  notes: initial,
  options,
  now,
  children,
}: {
  notes: NoteSummary[];
  options: LinkOptions;
  now: string;
  children: ReactNode;
}) {
  const [base, setBase] = useState(initial);
  const [notes, setNotes] = useState(initial);
  if (base !== initial) {
    setBase(initial);
    setNotes(initial);
  }

  const update = useCallback((id: string, patch: Partial<NoteSummary>) => {
    // The sidebar shows pinned notes by title.
    if ("title" in patch || "pinnedAt" in patch) {
      emitNoteChange({ id, title: patch.title, pinnedAt: patch.pinnedAt });
    }
    setNotes((current) =>
      current.map((note) => (note.id === id ? { ...note, ...patch } : note)),
    );
  }, []);
  const add = useCallback((note: NoteSummary) => {
    setNotes((current) =>
      current.some((item) => item.id === note.id)
        ? current
        : [note, ...current],
    );
  }, []);
  const remove = useCallback((id: string) => {
    emitNoteChange({ id, deleted: true });
    setNotes((current) => current.filter((note) => note.id !== id));
  }, []);

  const value = useMemo(
    () => ({ notes, options, now, update, add, remove }),
    [notes, options, now, update, add, remove],
  );
  return (
    <NotesContext.Provider value={value}>{children}</NotesContext.Provider>
  );
}

export function useNotes() {
  const value = useContext(NotesContext);
  if (!value) throw new Error("useNotes needs a NotesProvider");
  return value;
}
