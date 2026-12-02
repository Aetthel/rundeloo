import { Suspense } from "react";

import { InterviewsTab } from "@/components/interviews/interviews-tab";
import { Skeleton } from "@/components/ui/skeleton";
import { loadApplicationOr404 } from "@/server/applications/detail";

/** Interviews tab of an application (screen 10). */
export default function ApplicationInterviewsPage({
  params,
}: PageProps<"/applications/[id]/interviews">) {
  return (
    <Suspense fallback={<Skeleton className="h-72 rounded-xl" />}>
      <Interviews params={params} />
    </Suspense>
  );
}

async function Interviews({ params }: { params: Promise<{ id: string }> }) {
  const app = await loadApplicationOr404(params);
  return (
    <InterviewsTab
      applicationId={app.id}
      interviews={app.interviews}
      // Only the names cross to the client.
      contacts={app.contacts.map((contact) => contact.full_name)}
      now={new Date().toISOString()}
    />
  );
}
