"use client";

import { ArrowLeft, Search } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useDeferredValue, useEffect, useId, useRef, useState } from "react";

import { MENU } from "@/components/applications/shared";
import { CompanyLogo } from "@/components/companies/company-logo";
import { FolderGrid } from "@/components/questions/folder-grid";
import { QuestionReader } from "@/components/questions/question-reader";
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
  filterQuestions,
  foldersFor,
} from "@/lib/questions";
import type { BankApplication, PrepTarget } from "@/server/questions/queries";

/**
 * Writes `?folder=` and `?application=` without asking the server again. A new
 * history entry, so the browser's back button closes a folder.
 */
function pushParams(
  params: Partial<Record<"folder" | "application", string | null>>,
) {
  const url = new URL(window.location.href);
  for (const [name, value] of Object.entries(params)) {
    if (value) url.searchParams.set(name, value);
    else url.searchParams.delete(name);
  }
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
  const id = useId();
  const params = useSearchParams();
  const [search, setSearch] = useState("");
  const query = useDeferredValue(search.trim());
  const headingRef = useRef<HTMLHeadingElement>(null);

  const application = applications.find(
    (item) => item.id === params.get("application"),
  );
  // A rejected one only shows when its own page links here.
  const selectable = applications.filter(
    (item) => !item.rejected || item === application,
  );
  const folders = foldersFor(application?.folders ?? []);
  // A folder the application doesn't have, or a made-up one, shows them all.
  const folder = folders.find((item) => item === params.get("folder")) ?? null;
  const listing = folder !== null || query !== "";

  const visible = filterQuestions(questions, {
    query,
    folders: folder ? [folder] : folders,
  });

  // Closing a folder, also with the browser's back button, shows the folders
  // again: a search made inside it would leave its results there instead.
  const [lastFolder, setLastFolder] = useState(folder);
  if (folder !== lastFolder) {
    setLastFolder(folder);
    if (!folder) setSearch("");
  }

  // What had focus leaves when a folder opens or closes: it moves to the
  // folder's title, and back to its card once the folders are on screen.
  const shownFolder = useRef(folder);
  useEffect(() => {
    const previous = shownFolder.current;
    if (previous === folder || (!folder && listing)) return;
    shownFolder.current = folder;
    if (folder) headingRef.current?.focus();
    else document.getElementById(`${id}-${previous}`)?.focus();
  }, [folder, listing, id]);

  const chooseApplication = (value: string) => {
    const next = applications.find((item) => item.id === value);
    pushParams({
      application: next?.id ?? null,
      // A folder it doesn't have would open by itself later on.
      ...(folder &&
        !foldersFor(next?.folders ?? []).includes(folder) && { folder: null }),
    });
  };

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-64">
          <Search
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            type="search"
            autoComplete="off"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t("search")}
            aria-label={t("searchLabel")}
            className="surface pl-8 pointer-coarse:h-11"
          />
        </div>
        {selectable.length > 0 && (
          <Select
            value={application?.id ?? "all"}
            onValueChange={chooseApplication}
          >
            <SelectTrigger
              className="w-full surface sm:w-72 pointer-coarse:min-h-11"
              aria-label={t("filters.application")}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent {...MENU}>
              <SelectItem value="all">
                {t("filters.allApplications")}
              </SelectItem>
              {selectable.map(({ id: value, company, roleTitle }) => (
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
            className="-ml-2 h-9 text-muted-foreground sm:h-7 pointer-coarse:h-11"
            onClick={() => pushParams({ folder: null })}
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
        <QuestionReader
          // Each folder starts on its first question.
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
          onOpen={(item) => pushParams({ folder: item })}
          cardId={(item) => `${id}-${item}`}
        />
      )}
    </div>
  );
}
