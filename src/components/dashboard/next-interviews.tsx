import { CalendarDays } from "lucide-react";
import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";

import { CompanyLogo } from "@/components/companies/company-logo";
import {
  CardEmpty,
  DashboardCard,
  PrepBar,
} from "@/components/dashboard/dashboard-card";
import type { Clock, InterviewOf } from "@/lib/dashboard";

/**
 * "Next interviews" (screen 07): the few interviews after today, soonest
 * first, each with when, what kind and how much of its prep is done.
 */
export async function NextInterviews({
  items,
  clock,
}: {
  items: InterviewOf[];
  clock: Clock;
}) {
  const [t, tType, tFormat, format] = await Promise.all([
    getTranslations("dashboard.next"),
    getTranslations("enums.interviewType"),
    getTranslations("enums.interviewFormat"),
    getFormatter(),
  ]);
  const { timeZone } = clock;

  return (
    <DashboardCard
      id="next-title"
      title={t("title")}
      footer={{ href: "/calendar", label: t("calendar") }}
    >
      {items.length === 0 ? (
        <CardEmpty
          icon={
            <CalendarDays
              className="size-5 text-muted-foreground"
              aria-hidden
            />
          }
          title={t("emptyTitle")}
          body={t("emptyBody")}
        />
      ) : (
        <ul className="divide-y">
          {items.map(({ app, interview }) => {
            const at = new Date(interview.scheduledAt);
            const { pending, total } = interview.prep;
            const done = total - pending;
            return (
              <li key={interview.id}>
                <Link
                  href={`/applications/${app.id}/interviews`}
                  className="flex items-center gap-3 px-5 py-3 outline-none hover:bg-foreground/[0.03] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                >
                  <span className="grid w-10 shrink-0 justify-items-center rounded-lg border py-1 leading-none">
                    <span className="font-mono text-2xs text-muted-foreground uppercase">
                      {format.dateTime(at, { weekday: "short", timeZone })}
                    </span>
                    <span className="font-mono text-base font-medium tabular-nums">
                      {format.dateTime(at, { day: "numeric", timeZone })}
                    </span>
                  </span>
                  <CompanyLogo
                    name={app.company.name}
                    logo={app.company.logo}
                  />
                  <span className="grid min-w-0 flex-1 gap-0.5">
                    <span className="truncate text-sm">
                      <span className="font-medium">{app.company.name}</span>
                      <span className="text-muted-foreground">
                        {" · "}
                        {app.roleTitle}
                      </span>
                    </span>
                    <span className="truncate text-xs text-muted-foreground">
                      {[
                        format.dateTime(at, {
                          hour: "2-digit",
                          minute: "2-digit",
                          timeZone,
                        }),
                        interview.type && tType(interview.type),
                        interview.format && tFormat(interview.format),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                  <span className="hidden w-20 shrink-0 gap-1 sm:grid">
                    {total > 0 ? (
                      <>
                        <PrepBar
                          done={done}
                          total={total}
                          label={t("prep", { done, total })}
                        />
                        <span className="text-right font-mono text-2xs text-muted-foreground tabular-nums">
                          {t("prepShort", { done, total })}
                        </span>
                      </>
                    ) : (
                      <span className="text-right text-2xs text-muted-foreground">
                        {t("prepNone")}
                      </span>
                    )}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </DashboardCard>
  );
}
