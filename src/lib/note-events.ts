/**
 * Live note changes outside the notes screen. The sidebar's pinned notes
 * live in the app layout, which doesn't reload while the user edits.
 */
export const NOTE_CHANGED = "rundeloo:note-changed";

export type NoteChange = {
  id: string;
  /** Missing: unchanged. */
  title?: string | null;
  /** Missing: unchanged; null: unpinned. */
  pinnedAt?: string | null;
  deleted?: true;
};

export function emitNoteChange(change: NoteChange) {
  window.dispatchEvent(new CustomEvent(NOTE_CHANGED, { detail: change }));
}
