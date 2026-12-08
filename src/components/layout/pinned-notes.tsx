"use client";

import { FileText } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { NOTE_CHANGED, type NoteChange } from "@/lib/note-events";
import { cn } from "@/lib/utils";
import type { PinnedNote } from "@/server/notes/queries";

/** Pinned notes listed in the sidebar; the rest are behind "View all". */
const SHOWN = 3;

/** What a change from the notes screen does to the pinned list. */
function apply(notes: PinnedNote[], change: NoteChange): PinnedNote[] {
  const others = notes.filter((note) => note.id !== change.id);
  if (change.deleted || change.pinnedAt === null) return others;
  const current = notes.find((note) => note.id === change.id);
  if (change.pinnedAt) {
    const title =
      change.title !== undefined ? change.title : (current?.title ?? null);
    return [
      ...others,
      { id: change.id, title, pinnedAt: change.pinnedAt },
    ].sort((a, b) => b.pinnedAt.localeCompare(a.pinnedAt));
  }
  if (!current || change.title === undefined) return notes;
  return notes.map((note) =>
    note.id === change.id ? { ...note, title: change.title ?? null } : note,
  );
}

/**
 * "Pinned" group of the sidebar: the latest pinned notes and "View all".
 * Follows pins, renames and deletes live, since the layout doesn't reload
 * while the user edits.
 */
export function PinnedNotes({ notes: initial }: { notes: PinnedNote[] }) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();
  const [source, setSource] = useState(initial);
  const [notes, setNotes] = useState(initial);
  if (source !== initial) {
    setSource(initial);
    setNotes(initial);
  }

  useEffect(() => {
    const onChange = (event: Event) => {
      const change = (event as CustomEvent<NoteChange>).detail;
      setNotes((current) => apply(current, change));
    };
    window.addEventListener(NOTE_CHANGED, onChange);
    return () => window.removeEventListener(NOTE_CHANGED, onChange);
  }, []);

  if (notes.length === 0) return null;

  return (
    // Titles don't fit as icons: hidden while the sidebar is collapsed.
    <SidebarGroup className="group-data-[collapsible=icon]:hidden">
      <SidebarGroupLabel className="text-2xs tracking-wide uppercase">
        {t("pinned")}
      </SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {notes.slice(0, SHOWN).map((note) => {
            const href = `/notes/${note.id}`;
            const active = pathname === href;
            return (
              <SidebarMenuItem key={note.id}>
                <SidebarMenuButton asChild isActive={active}>
                  <Link
                    href={href}
                    // Long titles are cut: the whole one on hover.
                    title={note.title || t("untitledNote")}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setOpenMobile(false)}
                  >
                    <FileText aria-hidden />
                    <span
                      className={cn(!note.title && "text-muted-foreground")}
                    >
                      {note.title || t("untitledNote")}
                    </span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          })}
          {notes.length > SHOWN && (
            <SidebarMenuItem>
              <SidebarMenuButton
                asChild
                className="text-muted-foreground hover:text-foreground"
              >
                <Link href="/notes" onClick={() => setOpenMobile(false)}>
                  <span className="pl-6">
                    {t("allPinned", { count: notes.length })}
                  </span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          )}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}
