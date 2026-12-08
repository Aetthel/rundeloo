import { getTranslations } from "next-intl/server";
import { type ReactNode, Suspense } from "react";

import { NotesProvider } from "@/components/notes/notes-context";
import { NotesShell } from "@/components/notes/notes-shell";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { loadLinkOptions, loadNotes } from "@/server/notes/queries";

/** Screen 18: the notes list stays mounted while notes open beside it. */
export default async function NotesLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  const tNav = await getTranslations("nav");

  return (
    <>
      <PageHeader title={tNav("items.notes")} />
      <Suspense fallback={<NotesSkeleton />}>
        <Notes>{children}</Notes>
      </Suspense>
    </>
  );
}

async function Notes({ children }: { children: ReactNode }) {
  const [notes, options] = await Promise.all([loadNotes(), loadLinkOptions()]);

  return (
    <NotesProvider
      notes={notes}
      options={options}
      now={new Date().toISOString()}
    >
      <NotesShell>{children}</NotesShell>
    </NotesProvider>
  );
}

function NotesSkeleton() {
  return (
    <div className="grid overflow-hidden rounded-xl border surface md:h-[calc(100svh-6.5rem)] md:grid-cols-[18rem_minmax(0,1fr)] xl:grid-cols-[20rem_minmax(0,1fr)]">
      <div className="grid content-start gap-3 p-3 md:border-r">
        <Skeleton className="h-8 rounded-lg" />
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-14 rounded-lg" />
        ))}
      </div>
      <div className="hidden gap-4 p-10 md:grid md:content-start">
        <Skeleton className="h-8 w-1/2 rounded-lg" />
        <Skeleton className="h-4 w-3/4 rounded-lg" />
        <Skeleton className="h-4 w-2/3 rounded-lg" />
      </div>
    </div>
  );
}
