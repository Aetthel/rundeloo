import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { CalendarScreen } from "@/components/calendar/calendar-screen";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { getUserClock } from "@/server/account/clock";
import { loadCalendar } from "@/server/calendar/queries";

/** Calendar (screen 11): month or week view, picked with `?view=`. */
export default async function CalendarPage() {
  const tNav = await getTranslations("nav");

  return (
    <>
      <PageHeader title={tNav("items.calendar")} />
      <Suspense fallback={<CalendarSkeleton />}>
        <Calendar />
      </Suspense>
    </>
  );
}

async function Calendar() {
  const [applications, clock] = await Promise.all([
    loadCalendar(),
    getUserClock(),
  ]);

  return (
    <CalendarScreen
      applications={applications}
      options={applications
        .map((app) => ({
          id: app.id,
          roleTitle: app.roleTitle,
          company: { name: app.company.name, logo: app.company.logo },
          status: app.status,
        }))
        .sort(
          (a, b) =>
            a.company.name.localeCompare(b.company.name) ||
            a.roleTitle.localeCompare(b.roleTitle),
        )}
      now={new Date().toISOString()}
      timeZone={clock.timeZone}
      weekStartsOn={clock.weekStartsOn}
    />
  );
}

function CalendarSkeleton() {
  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between gap-4">
        <Skeleton className="h-8 w-72 rounded-lg" />
        <Skeleton className="h-8 w-36 rounded-lg" />
      </div>
      <Skeleton className="h-8 w-full max-w-xl rounded-lg" />
      <Skeleton className="h-160 rounded-xl" />
    </div>
  );
}
