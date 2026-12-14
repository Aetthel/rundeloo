import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { CompanyLogo } from "@/components/companies/company-logo";
import { LocalDateTime } from "@/components/shared/local-date-time";
import { cn } from "@/lib/utils";
import type { InterviewPrep } from "@/server/interviews/queries";

/**
 * Header of screens 15 and 16: way back to the application, the interview's
 * type, where it is, when, its format and how long until it starts.
 */
export async function InterviewHeader({
  interview,
  title,
  actions,
}: {
  interview: InterviewPrep;
  /** Overrides the type as the title (the log screen). */
  title?: string;
  actions?: ReactNode;
}) {
  const [t, tType, tFormat, format] = await Promise.all([
    getTranslations("interviews.prep"),
    getTranslations("enums.interviewType"),
    getTranslations("enums.interviewFormat"),
    getFormatter(),
  ]);
  const { application } = interview;
  const now = new Date();
  const at = interview.scheduledAt ? new Date(interview.scheduledAt) : null;
  const ahead = at !== null && at > now;

  return (
    <div className="grid gap-4">
      <Link
        href={`/applications/${application.id}/interviews`}
        className="inline-flex items-center gap-1.5 justify-self-start text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden />
        {t("back", { role: application.roleTitle })}
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <CompanyLogo
            name={application.company.name}
            logo={application.company.logo}
            size="lg"
          />
          <div className="grid min-w-0 gap-1">
            <h1 className="truncate text-2xl font-semibold tracking-tight">
              {title ??
                (interview.type
                  ? t("title", { type: tType(interview.type) })
                  : t("titleUntyped"))}
            </h1>
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
              <Link
                href={`/applications/${application.id}`}
                className="font-medium text-foreground underline-offset-4 hover:underline"
              >
                {t("at", {
                  company: application.company.name,
                  role: application.roleTitle,
                })}
              </Link>
              {interview.scheduledAt && (
                <>
                  <span aria-hidden>·</span>
                  <LocalDateTime
                    value={interview.scheduledAt}
                    options={{
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    }}
                  />
                </>
              )}
              {interview.format && (
                <>
                  <span aria-hidden>·</span>
                  {tFormat(interview.format)}
                </>
              )}
              {interview.status !== "scheduled" ? (
                <>
                  <span aria-hidden>·</span>
                  <span
                    className={cn(
                      interview.status === "done"
                        ? "text-status-offer"
                        : "text-muted-foreground line-through",
                    )}
                  >
                    {interview.status === "done"
                      ? t("statusDone")
                      : t("statusCancelled")}
                  </span>
                </>
              ) : (
                at && (
                  <>
                    <span aria-hidden>·</span>
                    {/* Countdown as plain colored text, never a chip. */}
                    <span
                      className={cn(
                        "font-medium",
                        ahead ? "text-status-interview" : "text-destructive",
                      )}
                    >
                      {ahead
                        ? format.relativeTime(at, now)
                        : t("countdownPast", {
                            when: format.relativeTime(at, now),
                          })}
                    </span>
                  </>
                )
              )}
            </p>
          </div>
        </div>
        {actions}
      </div>
    </div>
  );
}
