import "server-only";

import { getLocale } from "next-intl/server";

import { isLocale } from "@/i18n/config";
import type { CalendarApplication } from "@/lib/calendar";
import {
  type BankQuestion,
  isInChecklist,
  localizedQuestion,
  QUESTION_COLUMNS,
} from "@/lib/questions";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/server/auth/session";
import { loadCalendar } from "@/server/calendar/queries";
import { servePreviewData } from "@/server/preview";
import { PREVIEW_ROWS } from "@/server/questions/preview";

/** An interview ahead whose prep can take a question. */
export type PrepTarget = {
  id: string;
  type: CalendarApplication["interviews"][number]["type"];
  scheduledAt: string | null;
  company: CalendarApplication["company"];
  roleTitle: string;
  /** Questions its checklist already has. */
  questionIds: string[];
};

/** An application, to see the bank as it needs it. */
export type BankApplication = Pick<
  CalendarApplication,
  "id" | "roleTitle" | "company" | "folders"
> & { rejected: boolean };

/**
 * Screen 17: the whole bank (shared by everyone) in the user's language, and
 * the user's interviews ahead (soonest first, undated last) and applications
 * by company.
 */
export async function loadQuestionBank(): Promise<{
  questions: BankQuestion[];
  targets: PrepTarget[];
  applications: BankApplication[];
}> {
  const [rows, all, current] = await Promise.all([
    fetchRows(),
    loadCalendar(),
    getLocale(),
  ]);
  const locale = isLocale(current) ? current : "en";
  const now = new Date();

  const targets = all
    .flatMap((app) =>
      app.interviews
        .filter(
          (interview) =>
            interview.status === "scheduled" &&
            (!interview.scheduledAt || new Date(interview.scheduledAt) > now),
        )
        .map((interview) => {
          const labels = interview.checklist.map((item) => item.label);
          return {
            id: interview.id,
            type: interview.type,
            scheduledAt: interview.scheduledAt,
            company: app.company,
            roleTitle: app.roleTitle,
            questionIds: rows
              .filter((row) => isInChecklist(row, labels))
              .map((row) => row.id),
          };
        }),
    )
    .sort(
      (a, b) =>
        (a.scheduledAt ? Date.parse(a.scheduledAt) : Infinity) -
          (b.scheduledAt ? Date.parse(b.scheduledAt) : Infinity) || 0,
    );

  return {
    questions: rows.map((row) => localizedQuestion(row, locale)),
    targets,
    applications: all
      .map(({ id, roleTitle, company, folders, status }) => ({
        id,
        roleTitle,
        company,
        folders,
        rejected: status === "rejected",
      }))
      .sort((a, b) => a.company.name.localeCompare(b.company.name, locale)),
  };
}

async function fetchRows() {
  if (await servePreviewData()) return PREVIEW_ROWS;
  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("question_bank")
    .select(QUESTION_COLUMNS)
    .order("created_at")
    .order("id");
  if (error) throw new Error("Could not load the questions", { cause: error });
  return data;
}
