"use client";

import { Check, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { useState, useTransition } from "react";

import { useLinkLabels } from "@/components/notes/link-labels";
import { FormMessage } from "@/components/shared/form-message";
import { useErrorText } from "@/components/shared/use-error-text";
import { Button } from "@/components/ui/button";
import { completeLinks, type NoteLinks, type PreviewBlock } from "@/lib/notes";
import { createNote } from "@/server/notes/actions";
import { cn } from "@/lib/utils";
import type { LinkOptions, NoteSummary } from "@/server/notes/queries";

/**
 * "New note" of a Notes tab: creates the note already linked to the
 * application or company and opens it in the editor.
 */
export function NewLinkedNote({ links }: { links: NoteLinks }) {
  const t = useTranslations("notes");
  const errorText = useErrorText("notes.errors");
  const router = useRouter();
  const [creating, startCreating] = useTransition();
  const [error, setError] = useState<string>();

  const create = () => {
    if (creating) return;
    startCreating(async () => {
      setError(undefined);
      const result = await createNote(links);
      if (!result.ok) return setError(errorText(result.error));
      router.push(`/notes/${result.data.id}`);
    });
  };

  return (
    <div className="grid justify-items-end gap-2">
      {/* Not `disabled`: that would drop focus while it creates. */}
      <Button
        onClick={create}
        aria-disabled={creating || undefined}
        aria-busy={creating || undefined}
        className="aria-disabled:opacity-50"
      >
        <Plus aria-hidden />
        {creating ? t("creating") : t("newNote")}
      </Button>
      <FormMessage message={error} />
    </div>
  );
}

/**
 * Notes of an application or company, latest edited first. Each row says
 * what else the note is linked to, leaving out the page it's on.
 */
export function LinkedNotesList({
  level,
  notes,
  options,
  now,
}: {
  level: "company" | "application";
  notes: NoteSummary[];
  options: LinkOptions;
  now: string;
}) {
  const t = useTranslations("notes");
  const format = useFormatter();
  const { chipsOf } = useLinkLabels(options);
  // The page already says the company, and the application on its own tab.
  const shown =
    level === "company" ? ["application", "interview"] : ["interview"];

  return (
    <ul className="divide-y overflow-hidden rounded-xl border surface">
      {notes.map((note) => {
        const context = chipsOf(completeLinks(note.links, options))
          .filter((chip) => shown.includes(chip.level))
          .map((chip) => chip.label)
          .join(" · ");
        return (
          <li key={note.id}>
            <Link
              href={`/notes/${note.id}`}
              className="grid gap-0.5 px-4 py-3 outline-none hover:bg-foreground/[0.03] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
            >
              <span className="flex items-baseline justify-between gap-3">
                <span
                  className={cn(
                    "truncate text-sm font-medium",
                    !note.title && "text-muted-foreground",
                  )}
                >
                  {note.title || t("untitled")}
                </span>
                <span className="shrink-0 font-mono text-2xs text-muted-foreground">
                  {format.relativeTime(new Date(note.updatedAt), {
                    now: new Date(
                      Math.max(Date.parse(now), Date.parse(note.updatedAt)),
                    ),
                    style: "short",
                  })}
                </span>
              </span>
              {note.excerpt && (
                <span className="truncate text-xs text-muted-foreground">
                  {note.excerpt}
                </span>
              )}
              {context && (
                <span className="truncate text-xs text-muted-foreground">
                  {context}
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** A slight tilt per column, like notes stuck by hand. */
const TILT = ["-rotate-1", "rotate-1", "rotate-0"];

/**
 * A company's notes as sticky notes, three per row: title, the start of
 * the note in miniature (lists and checklist kept) and what it's linked
 * to, so the right one is easy to pick. Opens the note.
 */
export function NotesBoard({
  notes,
  options,
  now,
}: {
  notes: NoteSummary[];
  options: LinkOptions;
  now: string;
}) {
  const t = useTranslations("notes");
  const format = useFormatter();
  const { chipsOf } = useLinkLabels(options);

  return (
    <ul className="grid gap-x-8 gap-y-10 pt-3 sm:grid-cols-2 lg:grid-cols-3">
      {notes.map((note, index) => {
        // The company is the page itself: show the role and interview.
        const context = chipsOf(completeLinks(note.links, options))
          .filter((chip) => chip.level !== "company")
          .map((chip) => chip.label)
          .join(" · ");
        return (
          <li key={note.id}>
            <Link
              href={`/notes/${note.id}`}
              className={cn(
                "postit relative block rounded-xs text-postit-foreground outline-none hover:-translate-y-1 hover:rotate-0 focus-visible:rotate-0 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background motion-reduce:hover:translate-y-0",
                TILT[index % TILT.length],
              )}
            >
              <span className="postit-paper flex aspect-4/3 flex-col gap-2 px-5 pt-6 pb-4">
                <span
                  className={cn(
                    "line-clamp-2 font-semibold",
                    !note.title && "text-postit-muted",
                  )}
                >
                  {note.title || t("untitled")}
                </span>
                <NotePreview blocks={note.preview} />
                <span className="flex items-baseline justify-between gap-3 pr-6 text-xs text-postit-muted">
                  <span className="truncate">{context}</span>
                  <span className="shrink-0 font-mono text-2xs">
                    {format.relativeTime(new Date(note.updatedAt), {
                      now: new Date(
                        Math.max(Date.parse(now), Date.parse(note.updatedAt)),
                      ),
                      style: "short",
                    })}
                  </span>
                </span>
              </span>
              {/* A strip of tape holding it up, outside the paper's clip. */}
              <span
                aria-hidden
                className="absolute -top-2 left-1/2 h-4 w-16 -translate-x-1/2 -rotate-2 rounded-xs bg-postit-tape"
              />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Left indent of nested list items in the miniature. */
const INDENT = ["", "pl-3", "pl-6"];

/**
 * The start of a note in miniature: headings, text, bullets, numbers,
 * checklist with its boxes, quotes, code and dividers. Fades out at the
 * bottom when there's more than fits.
 */
function NotePreview({ blocks }: { blocks: PreviewBlock[] }) {
  return (
    <span className="grid min-h-0 flex-1 content-start gap-0.5 overflow-hidden mask-b-from-85% text-xs text-postit-muted">
      {blocks.map((block, index) => {
        const indent = INDENT[block.depth ?? 0];
        switch (block.kind) {
          case "heading":
            return (
              <span
                key={index}
                className="truncate pt-0.5 font-semibold text-postit-foreground"
              >
                {block.text}
              </span>
            );
          case "bullet":
          case "number":
            return (
              <span key={index} className={cn("flex gap-1.5", indent)}>
                <span aria-hidden className="shrink-0 font-mono">
                  {block.kind === "bullet" ? "•" : `${block.number}.`}
                </span>
                <span className="truncate">{block.text}</span>
              </span>
            );
          case "task":
            return (
              <span
                key={index}
                className={cn("flex items-center gap-1.5", indent)}
              >
                <span
                  aria-hidden
                  className={cn(
                    "flex size-3 shrink-0 items-center justify-center rounded-xs border border-postit-muted",
                    block.checked && "bg-postit-muted text-postit",
                  )}
                >
                  {block.checked && <Check className="size-2.5" />}
                </span>
                <span
                  className={cn("truncate", block.checked && "line-through")}
                >
                  {block.text}
                </span>
              </span>
            );
          case "quote":
            return (
              <span
                key={index}
                className="truncate border-l-2 border-postit-muted pl-2 italic"
              >
                {block.text}
              </span>
            );
          case "code":
            return (
              <span key={index} className="truncate font-mono">
                {block.text}
              </span>
            );
          case "divider":
            return (
              <span
                key={index}
                aria-hidden
                className="my-1 border-t border-postit-muted/40"
              />
            );
          default:
            return (
              <span key={index} className="line-clamp-2">
                {block.text}
              </span>
            );
        }
      })}
    </span>
  );
}
