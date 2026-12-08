"use client";

import { useSelectedLayoutSegment } from "next/navigation";
import type { ReactNode } from "react";

import { NotesList } from "@/components/notes/notes-list";
import { cn } from "@/lib/utils";

/**
 * Screen 18: the list and the open note in one container. On wide screens
 * it takes exactly the window's height, so the page itself never scrolls
 * and each column scrolls on its own. Phones show one at a time.
 */
export function NotesShell({ children }: { children: ReactNode }) {
  const openId = useSelectedLayoutSegment();

  return (
    <div className="grid overflow-hidden rounded-xl border surface md:h-[calc(100svh-6.5rem)] md:grid-cols-[18rem_minmax(0,1fr)] xl:grid-cols-[20rem_minmax(0,1fr)]">
      <div
        className={cn(
          "min-h-0 flex-col md:flex md:border-r",
          openId ? "hidden" : "flex",
        )}
      >
        <NotesList openId={openId} />
      </div>
      <div
        className={cn(
          "min-h-0 md:block md:overflow-y-auto",
          openId ? "block" : "hidden",
        )}
      >
        {children}
      </div>
    </div>
  );
}
