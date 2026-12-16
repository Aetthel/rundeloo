"use client";

import { ArrowLeft, Search } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useDeferredValue, useEffect, useId, useRef, useState } from "react";

import { MENU } from "@/components/applications/shared";
import { CompanyLogo } from "@/components/companies/company-logo";
import { FolderGrid } from "@/components/questions/folder-grid";
import { QuestionsTable } from "@/components/questions/questions-table";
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
  type BankQuestion,
  DIFFICULTIES,
  filterQuestions,
  foldersFor,
  type QuestionFilters,
} from "@/lib/questions";
import type { BankApplication, PrepTarget } from "@/server/questions/queries";

/**
 * Writes `?folder=` or `?application=` without asking the server again. A new
 * history entry, so the browser's back button closes a folder.
 */
function pushParam(name: "folder" | "application", value: string | null) {
  const url = new URL(window.location.href);
  if (value) url.searchParams.set(name, value);
  else url.searchParams.delete(name);
  window.history.pushState(null, "", url);
}

/**
 * Question bank (screen 17): folders that open into their questions. Choosing
 * an application leaves only the folders of its topics, plus "About you". A
 * search looks in the open folder, or in every folder shown.
 */
export function QuestionBank({
  questions,
  targets,
  applications,
  timeZone,
}: {
  questions: BankQuestion[];
  targets: PrepTarget[];
  applications: BankApplication[];
  timeZone: string;
}) {
  const t = useTranslations("questions");
  const tFolder = useTranslations("enums.questionFolder");
  const tDifficulty = useTranslations("enums.difficultyLevel");
  const id = useId();
  const params = useSearchParams();
  const [search, setSearch] = useState("");
  const [difficulty, setDifficulty] =
    useState<QuestionFilters["difficulty"]>("all");
  const query = useDeferredValue(search.trim());
  const searchRef = useRef<HTMLInputElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const application = applications.find(
    (item) => item.id === params.get("application"),
  );
  const folders = foldersFor(application?.folders ?? []);
  // A folder the application doesn't have, or a made-up one, shows them all.
  const folder = folders.find((item) => item === params.get("folder")) ?? null;
  const listing = folder !== null || query !== "";

  const visible = filterQuestions(questions, {
    query,
    folders: folder ? [folder] : folders,
    // The difficulty filter only shows next to a list.
    difficulty: listing ? difficulty : "all",
  });

  // What had focus leaves when a folder opens or closes: it moves to the
  // folder's title, and back to its card.
  const shownFolder = useRef(folder);
  useEffect(() => {
    const previous = shownFolder.current;
    shownFolder.current = folder;
    if (previous === folder) return;
    if (folder) headingRef.current?.focus();
    else if (previous) document.getElementById(`${id}-${previous}`)?.focus();
  }, [folder, id]);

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
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t("search")}
            aria-label={t("searchLabel")}
            className="surface pl-8"
          />
        </div>
        {applications.length > 0 && (
          <Select
            value={application?.id ?? "all"}
            onValueChange={(value) =>
              pushParam("application", value === "all" ? null : value)
            }
          >
            <SelectTrigger
              className="w-full surface sm:w-72"
              aria-label={t("filters.application")}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent {...MENU}>
              <SelectItem value="all">
                {t("filters.allApplications")}
              </SelectItem>
              {applications.map(({ id: value, company, roleTitle }) => (
                <SelectItem
                  key={value}
                  value={value}
                  textValue={`${company.name} ${roleTitle}`}
                >
                  <CompanyLogo
                    name={company.name}
                    logo={company.logo}
                    size="xs"
                  />
                  <span className="truncate">
                    {company.name} · {roleTitle}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {listing && (
          <Select
            value={difficulty}
            onValueChange={(value) =>
              setDifficulty(value as QuestionFilters["difficulty"])
            }
          >
            <SelectTrigger
              className="min-w-40 flex-1 surface sm:w-44 sm:flex-none"
              aria-label={t("filters.difficulty")}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent {...MENU}>
              <SelectItem value="all">
                {t("filters.allDifficulties")}
              </SelectItem>
              {DIFFICULTIES.map((value) => (
                <SelectItem key={value} value={value}>
                  {tDifficulty(value)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {listing && (search !== "" || difficulty !== "all") && (
          <Button
            variant="ghost"
            className="text-muted-foreground"
            onClick={() => {
              setSearch("");
              setDifficulty("all");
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

      {application && application.folders.length === 0 && (
        <p className="text-sm text-muted-foreground">
          {t("noTopics")}{" "}
          <Link
            href={`/applications/${application.id}`}
            className="rounded-sm text-foreground underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring"
          >
            {t("chooseTopics")}
          </Link>
        </p>
      )}

      {folder && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Button
            variant="ghost"
            size="sm"
            className="-ml-2 h-9 text-muted-foreground sm:h-7"
            onClick={() => pushParam("folder", null)}
          >
            <ArrowLeft aria-hidden />
            {t("back")}
          </Button>
          <h2
            ref={headingRef}
            tabIndex={-1}
            className="text-base font-medium outline-none"
          >
            {tFolder(folder)}
          </h2>
        </div>
      )}

      {listing ? (
        <QuestionsTable
          // A row left open in one folder doesn't carry over to another.
          key={folder ?? "search"}
          questions={visible}
          showFolder={!folder}
          targets={targets}
          timeZone={timeZone}
        />
      ) : (
        <FolderGrid
          folders={folders}
          questions={questions}
          onOpen={(item) => pushParam("folder", item)}
          cardId={(item) => `${id}-${item}`}
        />
      )}
    </div>
  );
}
