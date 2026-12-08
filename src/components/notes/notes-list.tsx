"use client";

import { NotebookPen, Pin, Plus, Search, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useRef, useState, useTransition } from "react";

import { CompanyLogo } from "@/components/companies/company-logo";
import { useLinkLabels } from "@/components/notes/link-labels";
import { useNotes } from "@/components/notes/notes-context";
import { FormMessage } from "@/components/shared/form-message";
import { useErrorText } from "@/components/shared/use-error-text";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { completeLinks, NO_LINKS } from "@/lib/notes";
import { matchesQuery } from "@/lib/search";
import { cn } from "@/lib/utils";
import { createNote } from "@/server/notes/actions";
import type { NoteSummary } from "@/server/notes/queries";

/**
 * Left column of screen 18: search, "New note", pinned notes, then the
 * rest, latest edited first.
 */
export function NotesList({ openId }: { openId: string | null }) {
  const t = useTranslations("notes");
  const errorText = useErrorText("notes.errors");
  const router = useRouter();
  const { notes, options, add } = useNotes();
  const { chipsOf } = useLinkLabels(options);
  const [query, setQuery] = useState("");
  const [creating, startCreating] = useTransition();
  const [error, setError] = useState<string>();
  const list = useRef<HTMLElement>(null);
  const search = useRef<HTMLInputElement>(null);

  // Closing a note (back on mobile, or deleting it) hands focus to its row,
  // or to the search when the row is gone, instead of dropping it.
  const lastOpen = useRef(openId);
  useEffect(() => {
    const closed = lastOpen.current;
    lastOpen.current = openId;
    if (!closed || openId) return;
    const row = list.current?.querySelector<HTMLElement>(
      `[data-note-id="${closed}"]`,
    );
    (row ?? search.current)?.focus();
  }, [openId]);

  // Keyword search over the note and what it's linked to: company,
  // role and interview, so "acme frontend" finds the notes of that process.
  const searchable = (note: NoteSummary) =>
    [
      note.title,
      note.text,
      ...chipsOf(completeLinks(note.links, options)).map((chip) => chip.label),
    ]
      .filter(Boolean)
      .join(" ");

  const shown = notes
    .filter((note) => matchesQuery(searchable(note), query))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const pinned = shown
    .filter((note) => note.pinnedAt)
    .sort((a, b) => (b.pinnedAt ?? "").localeCompare(a.pinnedAt ?? ""));
  const rest = shown.filter((note) => !note.pinnedAt);

  const create = () => {
    if (creating) return;
    startCreating(async () => {
      setError(undefined);
      const result = await createNote(NO_LINKS);
      if (!result.ok) {
        setError(errorText(result.error));
        return;
      }
      add({
        id: result.data.id,
        title: null,
        excerpt: "",
        text: "",
        preview: [],
        pinnedAt: null,
        updatedAt: new Date().toISOString(),
        links: NO_LINKS,
      });
      router.push(`/notes/${result.data.id}`);
    });
  };

  return (
    <nav
      ref={list}
      aria-label={t("listLabel")}
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className="grid gap-2 border-b p-3">
        <div className="flex gap-2">
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              ref={search}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => event.key === "Escape" && setQuery("")}
              placeholder={t("search.placeholder")}
              aria-label={t("search.label")}
              className="pr-8 pl-8 [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label={t("search.clear")}
                className="absolute top-1/2 right-1.5 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-foreground/[0.06] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="size-3.5" aria-hidden />
              </button>
            )}
          </div>
          <Button
            onClick={create}
            // Not `disabled`: that would drop focus while it creates.
            aria-disabled={creating}
            aria-label={creating ? t("creating") : t("newNote")}
            className="shrink-0"
          >
            <Plus aria-hidden />
            <span className="hidden sm:inline md:hidden xl:inline">
              {creating ? t("creating") : t("newNote")}
            </span>
          </Button>
        </div>
        <FormMessage message={error} />
      </div>

      {/* Always mounted, so screen readers hear it when it fills. */}
      <p role="status" className="sr-only">
        {notes.length > 0 && shown.length === 0
          ? t("search.noResults", { query: query.trim() })
          : ""}
      </p>
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {notes.length === 0 ? (
          <div className="grid justify-items-center gap-2 px-4 py-10 text-center">
            <span className="flex size-10 items-center justify-center rounded-full bg-muted">
              <NotebookPen
                className="size-5 text-muted-foreground"
                aria-hidden
              />
            </span>
            <p className="font-medium">{t("empty.title")}</p>
            <p className="text-sm text-muted-foreground">{t("empty.body")}</p>
          </div>
        ) : shown.length === 0 ? (
          <p aria-hidden className="px-3 py-6 text-sm text-muted-foreground">
            {t("search.noResults", { query: query.trim() })}
          </p>
        ) : (
          <>
            <Section
              label={t("pinned")}
              notes={pinned}
              openId={openId}
              pinned
            />
            <Section label={t("all")} notes={rest} openId={openId} />
          </>
        )}
      </div>
    </nav>
  );
}

function Section({
  label,
  notes,
  openId,
  pinned = false,
}: {
  label: string;
  notes: NoteSummary[];
  openId: string | null;
  pinned?: boolean;
}) {
  if (notes.length === 0) return null;
  return (
    <section className="grid gap-0.5 pb-2">
      <h2 className="flex items-center gap-1.5 px-2 pt-2 pb-1 font-mono text-2xs tracking-wide text-muted-foreground uppercase">
        {pinned && <Pin className="size-3" aria-hidden />}
        {label} <span aria-hidden>·</span> {notes.length}
      </h2>
      <ul className="grid gap-0.5">
        {notes.map((note) => (
          <li key={note.id}>
            <NoteRow note={note} open={note.id === openId} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function NoteRow({ note, open }: { note: NoteSummary; open: boolean }) {
  const t = useTranslations("notes");
  const format = useFormatter();
  const { options, now } = useNotes();
  const { contextOf } = useLinkLabels(options);
  const context = contextOf(completeLinks(note.links, options));

  return (
    <Link
      href={`/notes/${note.id}`}
      data-note-id={note.id}
      aria-current={open ? "page" : undefined}
      className={cn(
        "grid gap-0.5 rounded-lg px-2.5 py-2 outline-none hover:bg-foreground/[0.04] focus-visible:ring-2 focus-visible:ring-ring",
        open && "bg-foreground/[0.06] hover:bg-foreground/[0.06]",
      )}
    >
      <span className="flex items-baseline justify-between gap-2">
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
            // Notes edited after the page loaded read "now", not "in 6 s".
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
        <span className="flex min-w-0 items-center gap-1.5 pt-0.5 text-xs text-muted-foreground">
          {context.logo && (
            <CompanyLogo
              name={context.logo.name}
              logo={context.logo.logo}
              size="xs"
            />
          )}
          <span className="truncate">{context.label}</span>
        </span>
      )}
    </Link>
  );
}
