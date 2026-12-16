"use client";

import { ChevronRight, Search } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Fragment, useDeferredValue, useId, useRef, useState } from "react";

import { MENU } from "@/components/applications/shared";
import { AddToPrep } from "@/components/questions/add-to-prep";
import { DIFFICULTY_CLASS } from "@/components/questions/difficulty";
import { PracticeWithAi } from "@/components/questions/practice-with-ai";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  type BankQuestion,
  DIFFICULTIES,
  filterQuestions,
  QUESTION_TYPES,
  type QuestionFilters,
  topicsOf,
} from "@/lib/questions";
import { cn } from "@/lib/utils";
import type { PrepTarget } from "@/server/questions/queries";

const NO_FILTERS: QuestionFilters = {
  query: "",
  type: "all",
  topic: "all",
  difficulty: "all",
};

/**
 * Question bank (screen 17): filters in the browser over the whole bank, and
 * a table whose rows open to show the hint and what to do with the question.
 */
export function QuestionBank({
  questions,
  targets,
  timeZone,
}: {
  questions: BankQuestion[];
  targets: PrepTarget[];
  timeZone: string;
}) {
  const t = useTranslations("questions");
  const tType = useTranslations("enums.questionType");
  const tDifficulty = useTranslations("enums.difficultyLevel");
  const locale = useLocale();
  const id = useId();
  const [filters, setFilters] = useState(NO_FILTERS);
  const [openId, setOpenId] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const query = useDeferredValue(filters.query);

  const topics = topicsOf(questions, filters.type, locale);
  // Topics are text in the UI language: after switching it, the chosen one no
  // longer exists and counts as "all".
  const topic = topics.includes(filters.topic) ? filters.topic : "all";
  const visible = filterQuestions(questions, { ...filters, topic, query });
  const filtering =
    filters.query.trim() !== "" ||
    filters.type !== "all" ||
    topic !== "all" ||
    filters.difficulty !== "all";

  const setType = (type: QuestionFilters["type"]) =>
    setFilters((last) => ({
      ...last,
      type,
      // A topic the new type doesn't have would leave the table empty.
      topic: topicsOf(questions, type, locale).includes(last.topic)
        ? last.topic
        : "all",
    }));

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-64">
          <Search
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            ref={searchRef}
            type="search"
            autoComplete="off"
            value={filters.query}
            onChange={(event) =>
              setFilters((last) => ({ ...last, query: event.target.value }))
            }
            placeholder={t("search")}
            aria-label={t("searchLabel")}
            className="surface pl-8"
          />
        </div>
        <Select
          value={filters.type}
          onValueChange={(value) => setType(value as QuestionFilters["type"])}
        >
          <SelectTrigger
            className="min-w-40 flex-1 surface sm:w-44 sm:flex-none"
            aria-label={t("filters.type")}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent {...MENU}>
            <SelectItem value="all">{t("filters.allTypes")}</SelectItem>
            {QUESTION_TYPES.map((value) => (
              <SelectItem key={value} value={value}>
                {tType(value)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={topic}
          onValueChange={(value) =>
            setFilters((last) => ({ ...last, topic: value }))
          }
        >
          <SelectTrigger
            className="min-w-40 flex-1 surface sm:w-48 sm:flex-none"
            aria-label={t("filters.topic")}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent {...MENU}>
            <SelectItem value="all">{t("filters.allTopics")}</SelectItem>
            {topics.map((name) => (
              <SelectItem key={name} value={name}>
                {name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={filters.difficulty}
          onValueChange={(value) =>
            setFilters((last) => ({
              ...last,
              difficulty: value as QuestionFilters["difficulty"],
            }))
          }
        >
          <SelectTrigger
            className="min-w-40 flex-1 surface sm:w-44 sm:flex-none"
            aria-label={t("filters.difficulty")}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent {...MENU}>
            <SelectItem value="all">{t("filters.allDifficulties")}</SelectItem>
            {DIFFICULTIES.map((value) => (
              <SelectItem key={value} value={value}>
                {tDifficulty(value)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {filtering && (
          <Button
            variant="ghost"
            className="text-muted-foreground"
            onClick={() => {
              setFilters(NO_FILTERS);
              // This button goes away: focus moves to the search.
              searchRef.current?.focus();
            }}
          >
            {t("clear")}
          </Button>
        )}
        {/* Always mounted, so screen readers hear the count change. */}
        <p
          role="status"
          className="ml-auto font-mono text-xs text-muted-foreground"
        >
          {t("count", { count: visible.length })}
        </p>
      </div>

      <div className="overflow-hidden rounded-xl border surface">
        <Table aria-label={t("tableLabel")}>
          <TableHeader>
            <TableRow>
              <TableHead>{t("columns.question")}</TableHead>
              <TableHead className="hidden md:table-cell">
                {t("columns.topic")}
              </TableHead>
              <TableHead className="hidden lg:table-cell">
                {t("columns.type")}
              </TableHead>
              <TableHead className="hidden sm:table-cell">
                {t("columns.difficulty")}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visible.map((question) => {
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
                        aria-controls={
                          open ? `${id}-${question.id}` : undefined
                        }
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
                      {/* The columns hidden on small screens. */}
                      <p className="flex flex-wrap items-center gap-x-2 pt-1 pl-6 text-xs text-muted-foreground lg:hidden">
                        <span>{tType(question.type)}</span>
                        {question.topic && (
                          <span className="md:hidden">{question.topic}</span>
                        )}
                        <span className="sm:hidden">{difficulty}</span>
                      </p>
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground md:table-cell">
                      {question.topic}
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground lg:table-cell">
                      {tType(question.type)}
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
                        colSpan={4}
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
        {visible.length === 0 && (
          <p className="p-6 text-center text-sm text-muted-foreground">
            {t("noResults")}
          </p>
        )}
      </div>
    </div>
  );
}
