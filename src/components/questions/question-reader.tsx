"use client";

import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Lightbulb,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useRef, useState } from "react";

import { AddToPrep } from "@/components/questions/add-to-prep";
import { DIFFICULTY_CLASS } from "@/components/questions/difficulty";
import { PracticeWithAi } from "@/components/questions/practice-with-ai";
import { Button } from "@/components/ui/button";
import { useMediaQuery } from "@/hooks/use-mobile";
import { type BankQuestion, byDifficulty } from "@/lib/questions";
import { cn } from "@/lib/utils";
import type { PrepTarget } from "@/server/questions/queries";

/**
 * Questions of a folder, or of a search, made to be read one at a time: a
 * quiet list grouped by difficulty and, next to it, the chosen question in
 * large text. Without room for both, a question opens under its own title.
 */
export function QuestionReader({
  questions,
  showFolder,
  targets,
  timeZone,
}: {
  /** From easy to hard, as the list and "Next" follow them. */
  questions: BankQuestion[];
  /** In a search, which mixes folders. */
  showFolder: boolean;
  targets: PrepTarget[];
  timeZone: string;
}) {
  const t = useTranslations("questions");
  const tFolder = useTranslations("enums.questionFolder");
  const tDifficulty = useTranslations("enums.difficultyLevel");
  const id = useId();
  // The exact opposite of `lg:`, in rem: with larger browser text the two
  // must still change at the same width.
  const narrow = useMediaQuery("(width < 64rem)");
  const [openId, setOpenId] = useState<string | null>(null);
  // Read out when "Previous" or "Next" change the question.
  const [announced, setAnnounced] = useState("");
  const titleRef = useRef<HTMLHeadingElement>(null);

  if (questions.length === 0) {
    return (
      <p className="rounded-xl border surface p-6 text-center text-sm text-muted-foreground">
        {t("noResults")}
      </p>
    );
  }

  // Side by side there is always a question to read: the first one, until
  // another is chosen.
  const chosen = questions.findIndex((item) => item.id === openId);
  const index = Math.max(0, chosen);
  const current = questions[index]!;
  const step = (to: number) => {
    const question = questions[to];
    if (!question) return;
    setOpenId(question.id);
    const position = t("position", {
      current: to + 1,
      total: questions.length,
    });
    setAnnounced(`${position}. ${question.question}`);
  };
  const Heading = showFolder ? "h2" : "h3";

  const details = (question: BankQuestion) => (
    <>
      {question.answerHint && (
        // Hidden again in every question.
        <AnswerHint key={`hint-${question.id}`} hint={question.answerHint} />
      )}
      <div className="flex flex-wrap items-center gap-2">
        <AddToPrep
          // Its messages belong to one question.
          key={question.id}
          questionId={question.id}
          targets={targets}
          timeZone={timeZone}
        >
          <PracticeWithAi />
        </AddToPrep>
      </div>
    </>
  );

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <div className="grid gap-8">
        {byDifficulty(questions).map(({ difficulty, items }) => (
          <section
            key={difficulty ?? "none"}
            aria-labelledby={`${id}-${difficulty}`}
            className="grid gap-2"
          >
            <Heading
              id={`${id}-${difficulty}`}
              className={cn(
                "px-3 text-sm font-medium",
                difficulty
                  ? DIFFICULTY_CLASS[difficulty]
                  : "text-muted-foreground",
              )}
            >
              {difficulty ? tDifficulty(difficulty) : t("noDifficulty")}
            </Heading>
            <ul className="grid gap-1">
              {items.map((question) => {
                const open = narrow
                  ? question.id === openId
                  : question.id === current.id;
                return (
                  <li
                    key={question.id}
                    className={cn(
                      "relative rounded-lg",
                      open &&
                        "surface before:absolute before:inset-y-2 before:left-0 before:border-l-2 before:border-foreground",
                    )}
                  >
                    <button
                      type="button"
                      aria-expanded={narrow ? open : undefined}
                      aria-controls={
                        narrow && open ? `${id}-${question.id}` : undefined
                      }
                      aria-current={(!narrow && open) || undefined}
                      onClick={() => {
                        setOpenId(narrow && open ? null : question.id);
                        setAnnounced("");
                        // The question is read next to the list: go there.
                        if (!narrow) {
                          titleRef.current?.focus({ preventScroll: true });
                        }
                      }}
                      className={cn(
                        "flex w-full items-start gap-3 rounded-lg px-3 py-3 text-left leading-relaxed outline-hidden hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring",
                        open ? "text-foreground" : "text-muted-foreground",
                      )}
                    >
                      <span className="grid min-w-0 flex-1 gap-0.5">
                        {question.question}
                        {showFolder && (
                          <span className="text-xs text-muted-foreground">
                            {tFolder(question.folder)}
                          </span>
                        )}
                      </span>
                      <ChevronDown
                        className={cn(
                          "mt-1 size-4 shrink-0 transition-transform motion-reduce:transition-none lg:hidden",
                          open && "rotate-180",
                        )}
                        aria-hidden
                      />
                    </button>
                    {narrow && open && (
                      <div
                        id={`${id}-${question.id}`}
                        className="grid gap-5 px-3 pt-2 pb-5"
                      >
                        {details(question)}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>

      {!narrow && (
        <article
          aria-labelledby={`${id}-title`}
          className="hidden min-h-112 flex-col gap-8 rounded-xl border surface p-8 lg:sticky lg:top-20 lg:flex"
        >
          <div className="grid gap-3">
            <p className="flex flex-wrap gap-x-3 text-sm text-muted-foreground">
              {showFolder && <span>{tFolder(current.folder)}</span>}
              {current.topic && <span>{current.topic}</span>}
              {current.difficulty && (
                <span className={DIFFICULTY_CLASS[current.difficulty]}>
                  {tDifficulty(current.difficulty)}
                </span>
              )}
            </p>
            <Heading
              id={`${id}-title`}
              ref={titleRef}
              tabIndex={-1}
              className="max-w-prose text-2xl leading-snug font-medium text-balance outline-none"
            >
              {current.question}
            </Heading>
          </div>
          {details(current)}
          <div className="mt-auto flex items-center justify-between gap-2 border-t pt-4">
            <Button
              variant="ghost"
              size="sm"
              className="aria-disabled:opacity-50 pointer-coarse:h-11"
              // Not `disabled`: it would drop the focus on the first one.
              aria-disabled={index === 0 || undefined}
              onClick={() => step(index - 1)}
            >
              <ChevronLeft aria-hidden />
              {t("previous")}
            </Button>
            <p className="font-mono text-xs text-muted-foreground">
              {t("position", { current: index + 1, total: questions.length })}
            </p>
            <p role="status" className="sr-only">
              {announced}
            </p>
            <Button
              variant="ghost"
              size="sm"
              className="aria-disabled:opacity-50 pointer-coarse:h-11"
              aria-disabled={index === questions.length - 1 || undefined}
              onClick={() => step(index + 1)}
            >
              {t("next")}
              <ChevronRight aria-hidden />
            </Button>
          </div>
        </article>
      )}
    </div>
  );
}

/** The hint waits behind a button, so the user thinks of an answer first. */
function AnswerHint({ hint }: { hint: string }) {
  const t = useTranslations("questions");
  const id = useId();
  const [shown, setShown] = useState(false);
  return (
    <div className="grid justify-items-start gap-2">
      <Button
        variant="ghost"
        size="sm"
        className="-ml-2.5 h-9 text-muted-foreground sm:h-7 pointer-coarse:h-11"
        aria-expanded={shown}
        aria-controls={shown ? id : undefined}
        onClick={() => setShown(!shown)}
      >
        <Lightbulb aria-hidden />
        {shown ? t("hideHint") : t("showHint")}
      </Button>
      {shown && (
        <p
          id={id}
          className="max-w-prose text-base leading-relaxed text-muted-foreground"
        >
          {hint}
        </p>
      )}
    </div>
  );
}
