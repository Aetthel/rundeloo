import {
  Braces,
  Database,
  FlaskConical,
  LayoutTemplate,
  type LucideIcon,
  Network,
  Server,
  UserRound,
} from "lucide-react";
import { useTranslations } from "next-intl";

import { DIFFICULTY_CLASS } from "@/components/questions/difficulty";
import {
  type BankQuestion,
  DIFFICULTIES,
  type QuestionFolder,
  topicsOf,
} from "@/lib/questions";
import { cn } from "@/lib/utils";

const ICONS: Record<QuestionFolder, LucideIcon> = {
  frontend: LayoutTemplate,
  javascript: Braces,
  backend: Server,
  databases: Database,
  testing: FlaskConical,
  system_design: Network,
  about_you: UserRound,
};

/** Columns by number of folders: with the last one wider, no row has a gap. */
const COLUMNS: Record<number, string> = {
  2: "lg:grid-cols-2",
  5: "lg:grid-cols-3",
  6: "lg:grid-cols-3",
};

/** The folders of the bank (screen 17); each opens its questions. */
export function FolderGrid({
  folders,
  questions,
  onOpen,
  cardId,
}: {
  folders: QuestionFolder[];
  questions: BankQuestion[];
  onOpen: (folder: QuestionFolder) => void;
  /** Id of a folder's button, so focus can come back to it. */
  cardId: (folder: QuestionFolder) => string;
}) {
  const t = useTranslations("questions");
  const tFolder = useTranslations("enums.questionFolder");
  const tDifficulty = useTranslations("enums.difficultyLevel");

  return (
    <ul
      aria-label={t("foldersLabel")}
      className={cn(
        "grid gap-4 sm:grid-cols-2",
        COLUMNS[folders.length] ?? "xl:grid-cols-4",
      )}
    >
      {folders.map((folder, index) => {
        const inside = questions.filter((item) => item.folder === folder);
        const Icon = ICONS[folder];
        return (
          <li
            key={folder}
            className={cn(
              "flex flex-col",
              folders.length % 2 === 1 &&
                index === folders.length - 1 &&
                "sm:col-span-2",
            )}
          >
            {/* The folder's tab. */}
            <span
              className="ml-3 h-2 w-16 rounded-t-md border border-b-0 surface"
              aria-hidden
            />
            <button
              type="button"
              id={cardId(folder)}
              onClick={() => onOpen(folder)}
              className="flex flex-1 flex-col gap-3 rounded-xl border surface p-4 text-left outline-hidden hover:border-foreground/40 focus-visible:ring-3 focus-visible:ring-ring"
            >
              <span className="flex items-center gap-3">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border">
                  <Icon className="size-4" aria-hidden />
                </span>
                <span className="min-w-0 flex-1 font-medium">
                  {tFolder(folder)}
                </span>
              </span>
              <span className="text-sm text-muted-foreground">
                {topicsOf(inside).join(" · ")}
              </span>
              <span className="mt-auto grid gap-1.5 font-mono text-2xs tracking-wide uppercase">
                <span className="text-muted-foreground">
                  {t("count", { count: inside.length })}
                </span>
                <span className="flex flex-wrap gap-x-3 gap-y-1">
                  {DIFFICULTIES.map((level) => {
                    const count = inside.filter(
                      (item) => item.difficulty === level,
                    ).length;
                    return (
                      count > 0 && (
                        <span key={level} className={DIFFICULTY_CLASS[level]}>
                          {`${count} ${tDifficulty(level)}`}
                        </span>
                      )
                    );
                  })}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
