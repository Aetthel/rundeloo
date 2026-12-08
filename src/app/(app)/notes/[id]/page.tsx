import { notFound } from "next/navigation";
import { Suspense } from "react";

import { NoteEditor } from "@/components/notes/note-editor";
import { Skeleton } from "@/components/ui/skeleton";
import { idSchema } from "@/lib/validations/company";
import { loadNote } from "@/server/notes/queries";

/** One note in the editor, beside the list. */
export default function NotePage({ params }: PageProps<"/notes/[id]">) {
  return (
    <Suspense fallback={<EditorSkeleton />}>
      <Note params={params} />
    </Suspense>
  );
}

async function Note({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  const note = await loadNote(id);
  if (!note) notFound();
  // A new editor per note: its document and autosave belong to that note.
  return <NoteEditor key={note.id} note={note} />;
}

function EditorSkeleton() {
  return (
    <div className="grid content-start gap-4 p-10">
      <Skeleton className="h-8 w-1/2 rounded-lg" />
      <Skeleton className="h-4 w-3/4 rounded-lg" />
      <Skeleton className="h-4 w-2/3 rounded-lg" />
    </div>
  );
}
