"use client";

import { ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { Fragment, useId, useState } from "react";

import { AddToPrep } from "@/components/questions/add-to-prep";
import { DIFFICULTY_CLASS } from "@/components/questions/difficulty";
import { PracticeWithAi } from "@/components/questions/practice-with-ai";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { BankQuestion } from "@/lib/questions";
import { cn } from "@/lib/utils";
import type { PrepTarget } from "@/server/questions/queries";

/**
 * Questions of a folder, or of a search. Rows open, one at a time, to show
 * the hint and what to do with the question.
 */
export function QuestionsTable({
  questions,
  showFolder,
  targets,
  timeZone,
}: {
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
  const [openId, setOpenId] = useState<string | null>(null);

  if (questions.length === 0) {
    return (
      <p className="rounded-xl border surface p-6 text-center text-sm text-muted-foreground">
        {t("noResults")}
      </p>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border surface">
      <Table aria-label={t("tableLabel")}>
        <TableHeader>
          <TableRow>
            <TableHead>{t("columns.question")}</TableHead>
            {showFolder && (
              <TableHead className="hidden lg:table-cell">
                {t("columns.folder")}
              </TableHead>
            )}
            <TableHead className="hidden md:table-cell">
              {t("columns.topic")}
            </TableHead>
            <TableHead className="hidden sm:table-cell">
              {t("columns.difficulty")}
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {questions.map((question) => {
            const open = openId === question.id;
            const difficulty = question.difficulty && (
              <span
                className={cn(
                  "font-mono text-2xs tracking-wide uppercase",
                  DIFFICULTY_CLASS[question.difficulty],
                )}
              >
                {tDifficulty(question.difficulty)}
              </span>
            );
            return (
              <Fragment key={question.id}>
                <TableRow
                  className={cn(
                    "relative",
                    open &&
                      "border-b-0 hover:bg-transparent has-aria-expanded:bg-transparent",
                  )}
                >
                  <TableCell className="whitespace-normal">
                    {/* Stretched over the row: click anywhere to open it. */}
                    <button
                      type="button"
                      aria-expanded={open}
                      aria-controls={open ? `${id}-${question.id}` : undefined}
                      onClick={() => setOpenId(open ? null : question.id)}
                      className="flex w-full items-start gap-2 text-left outline-none after:absolute after:inset-0 focus-visible:after:ring-3 focus-visible:after:ring-ring focus-visible:after:ring-inset"
                    >
                      <ChevronRight
                        className={cn(
                          "mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none",
                          open && "rotate-90",
                        )}
                        aria-hidden
                      />
                      <span className="font-medium">{question.question}</span>
                    </button>
                    {/* The columns that don't fit. */}
                    <p
                      className={cn(
                        "flex flex-wrap items-center gap-x-2 pt-1 pl-6 text-xs text-muted-foreground",
                        showFolder ? "lg:hidden" : "md:hidden",
                      )}
                    >
                      {showFolder && <span>{tFolder(question.folder)}</span>}
                      {question.topic && (
                        <span className="md:hidden">{question.topic}</span>
                      )}
                      <span className="sm:hidden">{difficulty}</span>
                    </p>
                  </TableCell>
                  {showFolder && (
                    <TableCell className="hidden text-muted-foreground lg:table-cell">
                      {tFolder(question.folder)}
                    </TableCell>
                  )}
                  <TableCell className="hidden text-muted-foreground md:table-cell">
                    {question.topic}
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    {difficulty}
                  </TableCell>
                </TableRow>
                {open && (
                  <TableRow
                    id={`${id}-${question.id}`}
                    className="hover:bg-transparent has-aria-expanded:bg-transparent"
                  >
                    <TableCell
                      colSpan={showFolder ? 4 : 3}
                      className="pt-0 pb-4 pl-8 whitespace-normal"
                    >
                      <div className="grid max-w-3xl gap-3">
                        {question.answerHint && (
                          <div className="grid gap-1">
                            <span className="font-mono text-2xs tracking-wide text-muted-foreground uppercase">
                              {t("hint")}
                            </span>
                            <p className="text-sm text-muted-foreground">
                              {question.answerHint}
                            </p>
                          </div>
                        )}
                        <div className="flex flex-wrap items-center gap-2">
                          <AddToPrep
                            questionId={question.id}
                            targets={targets}
                            timeZone={timeZone}
                          >
                            <PracticeWithAi />
                          </AddToPrep>
                        </div>
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </Fragment>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
