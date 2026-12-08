"use client";

import { TaskItem, TaskList } from "@tiptap/extension-list";
import { Placeholder } from "@tiptap/extensions";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { ArrowLeft, MoreHorizontal, Pin, PinOff, Trash2 } from "lucide-react";
import Link from "next/link";
import { unstable_rethrow, useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";

import { NoteLinksBar } from "@/components/notes/note-links";
import { useNotes } from "@/components/notes/notes-context";
import { slashCommand } from "@/components/notes/slash-command";
import { ConfirmDelete } from "@/components/shared/confirm-delete";
import { FormMessage } from "@/components/shared/form-message";
import { useErrorText } from "@/components/shared/use-error-text";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { isInterviewNote } from "@/lib/interview-notes";
import { emitNoteChange } from "@/lib/note-events";
import {
  completeLinks,
  type LinkLevel,
  linkTo,
  noteExcerpt,
  notePreview,
  noteText,
  TITLE_MAX,
  unlink,
} from "@/lib/notes";
import {
  deleteNote,
  saveNote,
  setNoteLinks,
  setNotePinned,
} from "@/server/notes/actions";
import type { NoteDetail } from "@/server/notes/queries";

/** Quiet time after the last keystroke before saving. */
const SAVE_DELAY_MS = 800;

type SaveStatus = "saved" | "saving" | "error";
type Draft = { title: string; content: unknown };

/** A save the server refused, with its error code. */
class SaveError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}

/**
 * Editor of one note (screen 18): what it's linked to, pin, delete, title
 * and a TipTap document with a "/" menu. Saves itself while the user types.
 */
export function NoteEditor({ note }: { note: NoteDetail }) {
  const t = useTranslations("notes");
  const errorText = useErrorText("notes.errors");
  const format = useFormatter();
  const router = useRouter();
  const { options, now, update, remove } = useNotes();

  const [title, setTitle] = useState(note.title ?? "");
  // Short notes of an interview are saved with only the interview.
  const [links, setLinks] = useState(() => completeLinks(note.links, options));
  // Their interview link is fixed: the Interviews tab finds them by it.
  const linksLocked = isInterviewNote(note.content);
  const [pinnedAt, setPinnedAt] = useState(note.pinnedAt);
  const [updatedAt, setUpdatedAt] = useState(note.updatedAt);
  const [status, setStatus] = useState<SaveStatus>("saved");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const menuTrigger = useRef<HTMLButtonElement>(null);
  const titleField = useRef<HTMLTextAreaElement>(null);

  // A new note starts on its title. On mobile the list hides when a note
  // opens, so focus moves here instead of getting lost.
  useEffect(() => {
    const empty = !note.title && !noteText(note.content);
    if (empty || window.matchMedia("(max-width: 767px)").matches) {
      titleField.current?.focus();
    }
  }, [note]);

  // Autosave: the latest unsaved draft, the timer and whether a save runs.
  const draft = useRef<Draft | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const inFlight = useRef(false);

  // Sends drafts one at a time until none is left: edits made while a
  // save runs go out right after it.
  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    if (inFlight.current) return;
    inFlight.current = true;
    let sending: Draft | null = null;
    try {
      while (draft.current) {
        sending = draft.current;
        draft.current = null;
        const result = await saveNote(note.id, sending);
        if (!result.ok) throw new SaveError(result.error);
        sending = null;
        setUpdatedAt(result.data.updatedAt);
        update(note.id, { updatedAt: result.data.updatedAt });
      }
      setStatus("saved");
      setError(undefined);
    } catch (cause) {
      // Keep it for "Try again", unless newer edits replaced it. A thrown
      // action (offline, server restarting) fails the same way.
      draft.current ??= sending;
      setStatus("error");
      setError(
        errorText(cause instanceof SaveError ? cause.code : "saveFailed"),
      );
    } finally {
      inFlight.current = false;
    }
  }, [note.id, update, errorText]);

  const schedule = useCallback(
    (next: Draft) => {
      draft.current = next;
      setStatus("saving");
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), SAVE_DELAY_MS);
    },
    [flush],
  );

  const titleRef = useRef(title);
  const editor = useEditor({
    immediatelyRender: false,
    content: note.content as object,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        link: { openOnClick: false, autolink: true },
      }),
      TaskList,
      TaskItem.configure({
        nested: true,
        a11y: {
          checkboxLabel: (node) =>
            t("editor.task", {
              text: node.textContent || t("editor.emptyTask"),
            }),
        },
      }),
      Placeholder.configure({ placeholder: t("editor.bodyPlaceholder") }),
      slashCommand({
        label: t("slash.label"),
        noMatches: t("slash.noMatches"),
        paragraph: t("slash.paragraph"),
        heading2: t("slash.heading2"),
        heading3: t("slash.heading3"),
        bulletList: t("slash.bulletList"),
        orderedList: t("slash.orderedList"),
        taskList: t("slash.taskList"),
        blockquote: t("slash.blockquote"),
        codeBlock: t("slash.codeBlock"),
        divider: t("slash.divider"),
        position: (label, position, total) =>
          t("slash.position", { label, position, total }),
      }),
    ],
    editorProps: {
      attributes: {
        class: "note-content min-h-64 outline-none",
        "aria-label": t("editor.body"),
        "aria-multiline": "true",
        role: "textbox",
      },
    },
    onUpdate: ({ editor: current }) => {
      const content = current.getJSON();
      update(note.id, {
        excerpt: noteExcerpt(content),
        text: noteText(content),
        preview: notePreview(content),
      });
      schedule({ title: titleRef.current, content });
    },
  });

  // Leaving the note saves what's pending; closing the tab with unsaved
  // changes asks first.
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (draft.current || inFlight.current) event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      clearTimeout(timer.current);
      if (draft.current) {
        // Taken, so a save still running doesn't send it a second time.
        const pending = draft.current;
        draft.current = null;
        saveNote(note.id, pending).catch(() => undefined);
      }
    };
  }, [note.id]);

  const changeTitle = (value: string) => {
    setTitle(value);
    titleRef.current = value;
    update(note.id, { title: value.trim() || null });
    // Before TipTap mounts, the body is still the loaded one.
    schedule({ title: value, content: editor?.getJSON() ?? note.content });
  };

  const togglePin = async () => {
    if (busy) return;
    setBusy(true);
    setError(undefined);
    try {
      // Saved first, so the page the server sends back has the latest title.
      if (draft.current) await flush();
      const result = await setNotePinned(note.id, !pinnedAt);
      if (!result.ok) return setError(errorText(result.error));
      setPinnedAt(result.data.pinnedAt);
      // With the title, so the sidebar can list a note it hadn't.
      update(note.id, {
        pinnedAt: result.data.pinnedAt,
        title: title.trim() || null,
      });
    } catch {
      setError(errorText("saveFailed"));
    } finally {
      setBusy(false);
    }
  };

  const changeLinks = async (next: typeof links | null) => {
    if (busy) return;
    if (!next) return setError(errorText("invalidLinks"));
    const previous = links;
    const undo = (code: string) => {
      setLinks(previous);
      update(note.id, { links: previous });
      setError(errorText(code));
    };
    setLinks(next);
    update(note.id, { links: next });
    setBusy(true);
    setError(undefined);
    try {
      if (draft.current) await flush();
      const result = await setNoteLinks(note.id, next);
      if (!result.ok) undo(result.error);
    } catch {
      undo("saveFailed");
    } finally {
      setBusy(false);
    }
  };
  const link = (level: LinkLevel, id: string) =>
    changeLinks(linkTo(links, level, id, options));
  const unlinkLevel = (level: LinkLevel) => changeLinks(unlink(links, level));

  return (
    <article className="flex min-h-full flex-col">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-4 py-2.5 md:px-6">
        <Link
          href="/notes"
          className="flex items-center gap-1 text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring md:hidden"
        >
          <ArrowLeft className="size-4" aria-hidden />
          {t("back")}
        </Link>
        {/* Below the back link and actions on mobile, between them from md. */}
        <div className="order-last w-full min-w-0 md:order-0 md:w-auto md:flex-1">
          <NoteLinksBar
            links={links}
            onLink={link}
            onUnlink={unlinkLevel}
            disabled={busy}
            locked={linksLocked}
          />
        </div>
        <div className="ml-auto flex items-center gap-1">
          {/* Not live: it changes on every pause. Errors are read by the
              alert below. */}
          <span className="mr-1 font-mono text-2xs text-muted-foreground">
            {status === "saving"
              ? t("editor.saving")
              : status === "error"
                ? t("editor.notSaved")
                : t("editor.saved")}
          </span>
          {status === "error" && (
            <Button size="sm" variant="ghost" onClick={() => void flush()}>
              {t("editor.retry")}
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={togglePin}
            // Not `disabled`: that would drop focus while it saves.
            aria-disabled={busy}
            aria-pressed={Boolean(pinnedAt)}
            aria-label={t("editor.pin")}
            className={pinnedAt ? "text-foreground" : "text-muted-foreground"}
          >
            {pinnedAt ? <PinOff aria-hidden /> : <Pin aria-hidden />}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                ref={menuTrigger}
                variant="ghost"
                size="icon-sm"
                aria-label={t("editor.more")}
                className="text-muted-foreground"
              >
                <MoreHorizontal aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                variant="destructive"
                onSelect={() => setConfirming(true)}
              >
                <Trash2 aria-hidden />
                {t("editor.delete")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className="mx-auto grid w-full max-w-3xl flex-1 content-start gap-2 px-4 py-8 md:px-10">
        <FormMessage message={error} />
        <textarea
          ref={titleField}
          rows={1}
          value={title}
          // One line of text: pasted line breaks become spaces.
          onChange={(event) =>
            changeTitle(event.target.value.replace(/\r?\n/g, " "))
          }
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              editor?.commands.focus("start");
            }
          }}
          maxLength={TITLE_MAX}
          placeholder={t("editor.titlePlaceholder")}
          aria-label={t("editor.title")}
          className="field-sizing-content w-full resize-none bg-transparent text-xl font-semibold tracking-tight outline-none placeholder:text-muted-foreground md:text-2xl"
        />
        <p className="font-mono text-2xs text-muted-foreground">
          {t("editor.updated", {
            time: format.relativeTime(new Date(updatedAt), {
              now: new Date(Math.max(Date.parse(now), Date.parse(updatedAt))),
            }),
          })}
        </p>
        <EditorContent editor={editor} className="pt-4" />
      </div>

      <ConfirmDelete
        open={confirming}
        onOpenChange={setConfirming}
        returnFocusTo={menuTrigger}
        title={t("editor.deleteTitle")}
        description={t("editor.deleteBody", {
          title: title.trim() || t("untitled"),
        })}
        confirmLabel={t("editor.delete")}
        pendingLabel={t("editor.deleting")}
        cancelLabel={t("editor.cancel")}
        onConfirm={async () => {
          // No autosave may race the delete; restored if it fails.
          clearTimeout(timer.current);
          const pending = draft.current;
          draft.current = null;
          // Out of the sidebar now: on success the action redirects and
          // this code doesn't run again. Put back if it fails.
          emitNoteChange({ id: note.id, deleted: true });
          let result: Awaited<ReturnType<typeof deleteNote>>;
          try {
            result = await deleteNote(note.id);
          } catch (cause) {
            // The success redirect arrives as a thrown navigation: let it go.
            unstable_rethrow(cause);
            result = { ok: false, error: "deleteFailed" };
          }
          if (!result.ok) {
            emitNoteChange({
              id: note.id,
              title: title.trim() || null,
              pinnedAt,
            });
            if (pending) schedule(pending);
            return errorText(result.error);
          }
          // Preview mode doesn't write, so it doesn't redirect either.
          remove(note.id);
          router.replace("/notes");
          return undefined;
        }}
      />
    </article>
  );
}
