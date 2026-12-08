import { Suspense } from "react";

import { LinkedNotesTab } from "@/components/notes/linked-notes-tab";
import { Skeleton } from "@/components/ui/skeleton";
import { loadApplicationOr404 } from "@/server/applications/detail";

/** Notes tab of an application: its notes and those of its interviews. */
export default function ApplicationNotesPage({
  params,
}: PageProps<"/applications/[id]/notes">) {
  return (
    <Suspense fallback={<Skeleton className="h-64 rounded-xl" />}>
      <Notes params={params} />
    </Suspense>
  );
}

async function Notes({ params }: { params: Promise<{ id: string }> }) {
  const app = await loadApplicationOr404(params);
  return (
    <LinkedNotesTab
      level="application"
      id={app.id}
      links={{
        companyId: app.company.id,
        applicationId: app.id,
        interviewId: null,
      }}
    />
  );
}
