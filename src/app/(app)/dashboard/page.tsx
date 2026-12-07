import { Plus } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { CreateFromDashboard } from "@/components/dashboard/create-from-dashboard";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { getShellUser } from "@/server/account/queries";
import { listCompanies } from "@/server/companies/queries";
import { loadDashboard } from "@/server/dashboard/queries";

/** Dashboard (screen 07): the user's week at a glance. */
export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  const [t, tNav, user, data, companies] = await Promise.all([
    getTranslations("dashboard"),
    getTranslations("nav"),
    getShellUser(),
    loadDashboard(),
    listCompanies(),
  ]);
  const firstName = user.name?.trim().split(/\s+/)[0];
  const create = (
    <CreateFromDashboard
      companies={companies
        .map(({ id, name, logo }) => ({ id, name, logo }))
        .sort((a, b) => a.name.localeCompare(b.name))}
    />
  );

  return (
    <>
      <PageHeader
        title={tNav("items.dashboard")}
        description={
          firstName
            ? t("greeting", { name: firstName })
            : t("greetingAnonymous")
        }
        actions={create}
      />
      {data.applications.length === 0 ? (
        <EmptyState
          icon={Plus}
          title={t("emptyTitle")}
          description={t("emptyBody")}
        />
      ) : (
        <DashboardView
          apps={data.applications}
          clock={{
            now: new Date(),
            timeZone: data.timeZone,
            weekStartsOn: data.weekStartsOn,
          }}
          isPro={user.isPro}
        />
      )}
    </>
  );
}

function DashboardSkeleton() {
  return (
    <>
      <div className="mb-6 flex items-center justify-between gap-4">
        <Skeleton className="h-7 w-48 rounded-lg" />
        <Skeleton className="h-8 w-36 rounded-lg" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Skeleton className="h-128 rounded-xl" />
        <Skeleton className="h-96 rounded-xl" />
      </div>
    </>
  );
}
