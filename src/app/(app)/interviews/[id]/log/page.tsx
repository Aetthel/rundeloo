import { Check, Clock } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { PrepBar } from "@/components/dashboard/dashboard-card";
import { CompanyInterviews } from "@/components/interviews/company-interviews";
import { InterviewDetails } from "@/components/interviews/interview-details";
import { InterviewHeader } from "@/components/interviews/interview-header";
import { InterviewLogForm } from "@/components/interviews/interview-log-form";
import { SideSection } from "@/components/shared/detail-blocks";
import { Skeleton } from "@/components/ui/skeleton";
import { canMarkDone, prepProgress } from "@/lib/interview-prep";
import { cn } from "@/lib/utils";
import { loadInterviewOr404 } from "@/server/interviews/queries";

/**
 * Screen 16 · Post-interview log. The form in the main container; the side
 * one holds the interview's details, a tip and a recap of the prep.
 */
export default function InterviewLogPage({
  params,
}: PageProps<"/interviews/[id]/log">) {
  return (
    <Suspense fallback={<LogSkeleton />}>
      <Log params={params} />
    </Suspense>
  );
}

async function Log({ params }: { params: Promise<{ id: string }> }) {
  const [interview, t, tPrep] = await Promise.all([
    loadInterviewOr404(params),
    getTranslations("interviews.log"),
    getTranslations("interviews.prep"),
  ]);
  const { done, total } = prepProgress(interview.checklist);

  return (
    <div className="grid gap-6">
      <InterviewHeader interview={interview} title={t("title")} />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        {/* The form and the company's interviews are separate containers. */}
        <div className="grid gap-6">
          <section
            aria-label={t("title")}
            className="overflow-hidden rounded-xl border surface"
          >
            <InterviewLogForm
              interviewId={interview.id}
              status={interview.status}
              canMarkDone={canMarkDone(interview.scheduledAt, new Date())}
              applicationStatus={interview.application.status}
              log={{
                questions: interview.questionsAsked,
                answers: interview.myAnswers,
                improvements: interview.improvements,
              }}
            />
          </section>
          <div className="overflow-hidden rounded-xl border surface">
            <CompanyInterviews interview={interview} />
          </div>
        </div>

        <aside
          aria-label={tPrep("details")}
          className="divide-y overflow-hidden rounded-xl border surface lg:sticky lg:top-20"
        >
          <div className="flex gap-3 bg-foreground/[0.03] p-4">
            <Clock
              className="mt-0.5 size-4 shrink-0 text-status-interview"
              aria-hidden
            />
            <div className="grid gap-1 text-sm">
              <p className="font-medium">{t("tipTitle")}</p>
              <p className="text-muted-foreground">{t("tipBody")}</p>
            </div>
          </div>
          <InterviewDetails interview={interview} />
          <SideSection
            title={t("prepRecap")}
            action={
              <Link
                href={`/interviews/${interview.id}/prep`}
                className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              >
                {t("viewPrep")}
              </Link>
            }
          >
            {total === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t("prepRecapEmpty")}
              </p>
            ) : (
              <>
                <div className="grid gap-1.5">
                  <span className="font-mono text-xs text-muted-foreground tabular-nums">
                    {tPrep("progress", { done, total })}
                  </span>
                  <PrepBar
                    done={done}
                    total={total}
                    label={tPrep("progressLabel")}
                  />
                </div>
                <ul className="grid gap-1.5 text-sm">
                  {interview.checklist.map((item) => (
                    <li key={item.id} className="flex items-start gap-2">
                      <Check
                        className={cn(
                          "mt-0.5 size-3.5 shrink-0",
                          item.done ? "text-status-offer" : "opacity-0",
                        )}
                        aria-hidden
                      />
                      <span
                        className={cn(!item.done && "text-muted-foreground")}
                      >
                        {item.label}
                        <span className="sr-only">
                          {item.done ? ` · ${tPrep("statusDone")}` : ""}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </SideSection>
        </aside>
      </div>
    </div>
  );
}

function LogSkeleton() {
  return (
    <div className="grid gap-6">
      <div className="flex items-center gap-4">
        <Skeleton className="size-14 rounded-lg" />
        <div className="grid gap-2">
          <Skeleton className="h-7 w-56" />
          <Skeleton className="h-4 w-72" />
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Skeleton className="h-128 rounded-xl" />
        <Skeleton className="h-96 rounded-xl" />
      </div>
    </div>
  );
}
