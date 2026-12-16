import { ExternalLink, MapPin } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { ApplicationHeaderActions } from "@/components/applications/application-header-actions";
import { CompanyLogo } from "@/components/companies/company-logo";
import { DetailTabs } from "@/components/shared/detail-tabs";
import { isLinkedinUrl, LinkedinIcon } from "@/components/shared/linkedin-icon";
import { Skeleton } from "@/components/ui/skeleton";
import type { ApplicationStatus } from "@/lib/constants";
import { cn } from "@/lib/utils";
import {
  type ApplicationDetail,
  loadApplicationOr404,
} from "@/server/applications/detail";
import { listCompanies } from "@/server/companies/queries";
import { countLinkedNotes } from "@/server/notes/queries";

/** Screen 10 header and tabs, shared by Overview, Interviews, Study path and Notes. */
export default function ApplicationDetailLayout({
  children,
  params,
}: LayoutProps<"/applications/[id]">) {
  return (
    <div className="grid gap-6">
      <Suspense fallback={<HeaderSkeleton />}>
        <ApplicationHeader params={params} />
      </Suspense>
      {children}
    </div>
  );
}

async function ApplicationHeader({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [app, companies, t, notesCount] = await Promise.all([
    loadApplicationOr404(params),
    listCompanies(),
    getTranslations("applications.detail"),
    params.then(({ id }) => countLinkedNotes("application", id)),
  ]);
  const base = `/applications/${app.id}`;

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <CompanyLogo
            name={app.company.name}
            logo={app.company.logo}
            size="lg"
          />
          <div className="grid min-w-0 gap-1">
            <h1 className="truncate text-2xl font-semibold tracking-tight">
              {app.roleTitle}
            </h1>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              <Link
                href={`/companies/${app.company.id}`}
                className="font-medium text-foreground underline-offset-4 hover:underline"
              >
                {app.company.name}
              </Link>
              {app.company.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-3" aria-hidden />
                  {app.company.location}
                </span>
              )}
              {app.jobUrl && (
                <a
                  href={app.jobUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  // Icon only: the posting opens from the LinkedIn mark.
                  aria-label={`${t("viewJob")} ${t("opensInNewTab")}`}
                  title={t("viewJob")}
                  className="-m-1 inline-flex rounded-md p-1 transition-colors hover:bg-foreground/10 hover:text-foreground"
                >
                  {isLinkedinUrl(app.jobUrl) ? (
                    <LinkedinIcon className="size-4" />
                  ) : (
                    <ExternalLink className="size-4" aria-hidden />
                  )}
                </a>
              )}
            </p>
          </div>
        </div>
        <ApplicationHeaderActions
          card={{
            id: app.id,
            roleTitle: app.roleTitle,
            status: app.status,
            statusChangedAt: app.statusChangedAt,
            jobUrl: app.jobUrl,
            workMode: app.workMode,
            appliedAt: app.appliedAt,
            deadline: app.deadline,
            folders: app.folders,
            nextInterviewAt: null,
            company: {
              id: app.company.id,
              name: app.company.name,
              logo: app.company.logo,
            },
          }}
          companies={companies.map(({ id, name, logo }) => ({
            id,
            name,
            logo,
          }))}
        />
      </div>

      <Progress app={app} />

      <DetailTabs
        label={t("tabsLabel")}
        lockedLabel={t("proLocked")}
        tabs={[
          { href: base, label: t("tabs.overview") },
          {
            href: `${base}/interviews`,
            label: t("tabs.interviews"),
            count: app.interviews.length,
          },
          {
            href: `${base}/study-path`,
            label: t("tabs.studyPath"),
            locked: true,
          },
          {
            href: `${base}/notes`,
            label: t("tabs.notes"),
            count: notesCount,
          },
        ]}
      />
    </div>
  );
}

const STEPS: readonly ApplicationStatus[] = [
  "saved",
  "applied",
  "interview",
  "offer",
];

// Full class names so Tailwind can see them.
const BAR_CLASS: Record<ApplicationStatus, string> = {
  saved: "bg-status-saved",
  applied: "bg-status-applied",
  interview: "bg-status-interview",
  offer: "bg-status-offer",
  on_hold: "bg-status-on-hold",
  rejected: "bg-status-rejected",
};

/**
 * Saved → Applied → Interviewing → Offer. Steps reached so far are filled;
 * an application on hold or rejected keeps the steps it reached, in that
 * status's colour, and says where it stopped.
 */
async function Progress({ app }: { app: ApplicationDetail }) {
  const [t, tStatus] = await Promise.all([
    getTranslations("applications.detail"),
    getTranslations("enums.applicationStatus"),
  ]);
  const reached = Math.max(
    0,
    ...[app.status, ...app.history.map((change) => change.to)].map((status) =>
      STEPS.indexOf(status),
    ),
  );
  const stopped = !STEPS.includes(app.status);
  const fill = BAR_CLASS[stopped ? app.status : STEPS[reached]];

  return (
    <div className="grid gap-2">
      <ol aria-label={t("progressLabel")} className="grid grid-cols-4 gap-1.5">
        {STEPS.map((step, index) => {
          const done = index <= reached;
          const current = index === reached && !stopped;
          return (
            <li key={step} className="grid gap-1.5">
              <span
                className={cn(
                  "h-1.5 rounded-full",
                  done ? fill : "bg-foreground/10",
                )}
                aria-hidden
              />
              <span
                className={cn(
                  "text-xs",
                  done ? "text-foreground" : "text-muted-foreground",
                  current && "font-medium",
                )}
              >
                {tStatus(step)}
                <span className="sr-only">
                  {current
                    ? t("progressCurrent")
                    : done
                      ? t("progressDone")
                      : t("progressPending")}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
      {stopped && (
        <p className="text-xs text-muted-foreground">
          {t("progressStopped", {
            status: tStatus(app.status),
            step: tStatus(STEPS[reached]),
          })}
        </p>
      )}
    </div>
  );
}

function HeaderSkeleton() {
  return (
    <div className="grid gap-5">
      <div className="flex items-center gap-4">
        <Skeleton className="size-14 rounded-lg" />
        <div className="grid gap-2">
          <Skeleton className="h-7 w-56" />
          <Skeleton className="h-4 w-72" />
        </div>
      </div>
      <Skeleton className="h-6 w-full" />
      <Skeleton className="h-9 w-96" />
    </div>
  );
}
