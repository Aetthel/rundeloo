import {
  BookOpen,
  ChevronRight,
  ExternalLink,
  Lock,
  NotebookPen,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { InterviewDetails } from "@/components/interviews/interview-details";
import { InterviewHeader } from "@/components/interviews/interview-header";
import { PrepChecklist } from "@/components/interviews/prep-checklist";
import { NewLinkedNote } from "@/components/notes/linked-notes";
import { DIFFICULTY_CLASS } from "@/components/questions/difficulty";
import { SideSection } from "@/components/shared/detail-blocks";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { practiceFolders } from "@/lib/questions";
import { cn } from "@/lib/utils";
import {
  type InterviewPrep,
  loadInterviewOr404,
} from "@/server/interviews/queries";

/**
 * Screen 15 · Interview prep. One main container (checklist, practice
 * questions, notes) and a sticky side one (details, mock interview, resources).
 */
export default function InterviewPrepPage({
  params,
}: PageProps<"/interviews/[id]/prep">) {
  return (
    <Suspense fallback={<PrepSkeleton />}>
      <Prep params={params} />
    </Suspense>
  );
}

async function Prep({ params }: { params: Promise<{ id: string }> }) {
  const [interview, t] = await Promise.all([
    loadInterviewOr404(params),
    getTranslations("interviews.prep"),
  ]);
  const { application } = interview;
  const logged = interview.status !== "scheduled";

  return (
    <div className="grid gap-6">
      <InterviewHeader
        interview={interview}
        actions={
          <Button asChild variant={logged ? "outline" : "default"}>
            <Link
              href={`/interviews/${interview.id}/log`}
              className={cn(logged && "surface")}
            >
              <NotebookPen aria-hidden />
              {logged ? t("editLog") : t("logInterview")}
            </Link>
          </Button>
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="divide-y overflow-hidden rounded-xl border surface">
          <PrepChecklist
            interviewId={interview.id}
            items={interview.checklist}
          />
          <PracticeQuestions interview={interview} />
          <section className="grid gap-3 p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-medium">{t("notes")}</h2>
              <NewLinkedNote
                links={{
                  companyId: application.company.id,
                  applicationId: application.id,
                  interviewId: interview.id,
                }}
              />
            </div>
            <InterviewNotes interview={interview} />
          </section>
        </div>

        <aside
          aria-label={t("details")}
          className="divide-y overflow-hidden rounded-xl border surface lg:sticky lg:top-20"
        >
          <InterviewDetails interview={interview} />
          <SideSection
            title={t("mockInterview")}
            action={
              <span className="inline-flex items-center gap-1 font-mono text-2xs tracking-wide text-locked uppercase">
                <Lock className="size-3" aria-hidden />
                Pro
              </span>
            }
          >
            <p className="text-sm text-muted-foreground">
              {t("mockInterviewBody")}
            </p>
            <Button
              asChild
              variant="outline"
              size="sm"
              className="justify-self-start surface"
            >
              <Link href={`/simulator/${interview.id}`}>
                <Sparkles aria-hidden />
                {t("mockInterviewCta")}
              </Link>
            </Button>
          </SideSection>
          <Resources interview={interview} />
        </aside>
      </div>
    </div>
  );
}

async function PracticeQuestions({ interview }: { interview: InterviewPrep }) {
  const [t, tFolder, tDifficulty] = await Promise.all([
    getTranslations("interviews.prep"),
    getTranslations("enums.questionFolder"),
    getTranslations("enums.difficultyLevel"),
  ]);
  const { application } = interview;
  const untagged =
    interview.type === "technical" && application.folders.length === 0;

  return (
    <section className="grid gap-3 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="grid gap-0.5">
          <h2 className="text-sm font-medium">{t("questions")}</h2>
          {interview.type && (
            <p className="text-xs text-muted-foreground">
              {untagged
                ? t("questionsUntagged")
                : t("questionsFrom", {
                    folders: practiceFolders(
                      interview.type,
                      application.folders,
                    )
                      .map((folder) => tFolder(folder))
                      .join(" · "),
                  })}
            </p>
          )}
        </div>
        <Link
          href={`/questions?application=${application.id}`}
          className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          {t("allQuestions")}
        </Link>
      </div>
      {!interview.type ? (
        <p className="text-sm text-muted-foreground">{t("questionsNoType")}</p>
      ) : interview.questions.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("questionsEmpty")}</p>
      ) : (
        <ol className="grid divide-y rounded-lg border">
          {interview.questions.map((question) => (
            <li key={question.id}>
              <details className="group">
                <summary className="flex cursor-pointer list-none items-start gap-3 px-3 py-2.5 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                  <ChevronRight
                    className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90"
                    aria-hidden
                  />
                  <span className="flex min-w-0 flex-1 flex-col gap-x-3 gap-y-1 sm:flex-row">
                    <span className="min-w-0 flex-1">{question.question}</span>
                    <span className="flex shrink-0 items-center gap-2 font-mono text-2xs tracking-wide uppercase">
                      {question.topic && (
                        <span className="text-muted-foreground">
                          {question.topic}
                        </span>
                      )}
                      {question.difficulty && (
                        <span className={DIFFICULTY_CLASS[question.difficulty]}>
                          {tDifficulty(question.difficulty)}
                        </span>
                      )}
                    </span>
                  </span>
                </summary>
                {question.answerHint && (
                  <div className="grid gap-1 px-3 pb-3 pl-10 text-sm">
                    <span className="font-mono text-2xs tracking-wide text-muted-foreground uppercase">
                      {t("showHint")}
                    </span>
                    <p className="text-muted-foreground">
                      {question.answerHint}
                    </p>
                  </div>
                )}
              </details>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

async function InterviewNotes({ interview }: { interview: InterviewPrep }) {
  const [t, format] = await Promise.all([
    getTranslations("interviews.prep"),
    getFormatter(),
  ]);
  const now = new Date();

  if (interview.notes.length === 0) {
    return <p className="text-sm text-muted-foreground">{t("notesEmpty")}</p>;
  }
  return (
    <ul className="grid divide-y rounded-lg border">
      {interview.notes.map((note) => (
        <li key={note.id}>
          <Link
            href={`/notes/${note.id}`}
            className="grid gap-0.5 px-3 py-2.5 outline-none hover:bg-foreground/[0.03] focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset"
          >
            <span className="flex items-baseline justify-between gap-3 text-sm">
              <span className="truncate font-medium">
                {note.title || t("untitled")}
              </span>
              <span className="shrink-0 text-xs text-muted-foreground">
                {format.relativeTime(new Date(note.updatedAt), now)}
              </span>
            </span>
            {note.excerpt && (
              <span className="line-clamp-2 text-sm text-muted-foreground">
                {note.excerpt}
              </span>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}

async function Resources({ interview }: { interview: InterviewPrep }) {
  const [t, tResource] = await Promise.all([
    getTranslations("interviews.prep"),
    getTranslations("enums.resourceType"),
  ]);
  const { company } = interview.application;

  return (
    <SideSection title={t("resources")}>
      {interview.resources.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t("resourcesEmpty", { company: company.name })}
        </p>
      ) : (
        <ul className="grid gap-3">
          {interview.resources.map((resource) => {
            const meta = [
              resource.type && tResource(resource.type),
              resource.topic,
            ]
              .filter(Boolean)
              .join(" · ");
            const body = (
              <>
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border">
                  <BookOpen className="size-4" aria-hidden />
                </span>
                <span className="grid min-w-0 text-sm">
                  <span className="flex items-center gap-1 truncate font-medium">
                    {resource.title}
                    {resource.url && (
                      <ExternalLink
                        className="size-3 shrink-0 text-muted-foreground"
                        aria-hidden
                      />
                    )}
                  </span>
                  {meta && (
                    <span className="truncate text-xs text-muted-foreground">
                      {meta}
                    </span>
                  )}
                </span>
              </>
            );
            return (
              <li key={resource.id}>
                {resource.url ? (
                  <a
                    href={resource.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="-m-1 flex items-center gap-3 rounded-lg p-1 outline-none hover:bg-foreground/[0.03] focus-visible:ring-3 focus-visible:ring-ring"
                  >
                    {body}
                    <span className="sr-only">{t("opensInNewTab")}</span>
                  </a>
                ) : (
                  <div className="flex items-center gap-3">{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </SideSection>
  );
}

function PrepSkeleton() {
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
        <Skeleton className="h-96 rounded-xl" />
        <Skeleton className="h-96 rounded-xl" />
      </div>
    </div>
  );
}
