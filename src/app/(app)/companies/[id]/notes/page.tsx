import { Suspense } from "react";

import { LinkedNotesTab } from "@/components/notes/linked-notes-tab";
import { Skeleton } from "@/components/ui/skeleton";
import { NO_LINKS } from "@/lib/notes";
import { loadCompanyOr404 } from "@/server/companies/load";

/** Notes tab of a company: its notes and those of its applications. */
export default function CompanyNotesPage({
  params,
}: PageProps<"/companies/[id]/notes">) {
  return (
    <Suspense fallback={<Skeleton className="h-64 rounded-xl" />}>
      <Notes params={params} />
    </Suspense>
  );
}

async function Notes({ params }: { params: Promise<{ id: string }> }) {
  const company = await loadCompanyOr404(params);
  return (
    <LinkedNotesTab
      level="company"
      id={company.id}
      links={{ ...NO_LINKS, companyId: company.id }}
    />
  );
}
