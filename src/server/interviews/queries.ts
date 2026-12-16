import "server-only";

import { getLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { cache } from "react";

import { isLocale, type Locale } from "@/i18n/config";
import type { ApplicationStatus } from "@/lib/constants";
import { PRACTICE_QUESTIONS } from "@/lib/interview-prep";
import { noteExcerpt } from "@/lib/notes";
import {
  type ApplicationFolder,
  applicationFolders,
  type BankQuestion,
  localizedQuestion,
  pickPractice,
  practiceFolders,
  QUESTION_COLUMNS,
} from "@/lib/questions";
import { createClient } from "@/lib/supabase/server";
import { idSchema } from "@/lib/validations/company";
import { previewDetailExtras } from "@/server/applications/preview-detail";
import { requireUser } from "@/server/auth/session";
import { companyLogo } from "@/server/companies/favicon";
import { previewForLocale } from "@/server/companies/queries";
import {
  previewChecklist,
  previewResources,
} from "@/server/interviews/preview-prep";
import { loadNotes } from "@/server/notes/queries";
import { servePreviewData } from "@/server/preview";
import { previewQuestions } from "@/server/questions/preview";
import type { Database } from "@/types/database";

type Enums = Database["public"]["Enums"];

export type ChecklistItem = {
  id: string;
  label: string;
  done: boolean;
  position: number;
  generatedByAi: boolean;
};

export type StudyResource = {
  id: string;
  title: string;
  url: string | null;
  type: Enums["resource_type"] | null;
  topic: string | null;
};

export type InterviewNoteItem = {
  id: string;
  title: string | null;
  excerpt: string;
  updatedAt: string;
};

/** Another interview with the same company, for the log screen's history. */
export type CompanyInterview = {
  id: string;
  type: Enums["interview_type"] | null;
  scheduledAt: string | null;
  status: Enums["interview_status"];
  /** Questions, answers or improvements were written down. */
  logged: boolean;
  application: { id: string; roleTitle: string };
};

/** Other interviews with the company shown on the log screen. */
export const COMPANY_INTERVIEWS = 5;

/** Everything screens 15 (prep) and 16 (log) show about one interview. */
export type InterviewPrep = {
  id: string;
  type: Enums["interview_type"] | null;
  format: Enums["interview_format"] | null;
  scheduledAt: string | null;
  interviewer: string | null;
  status: Enums["interview_status"];
  questionsAsked: string | null;
  myAnswers: string | null;
  improvements: string | null;
  application: {
    id: string;
    roleTitle: string;
    status: ApplicationStatus;
    /** Topics to prepare for it. */
    folders: ApplicationFolder[];
    company: {
      id: string;
      name: string;
      logo: string | null;
    };
  };
  /** In checklist order. */
  checklist: ChecklistItem[];
  /** Latest edited first. */
  notes: InterviewNoteItem[];
  /** From the folders of the bank that train for this interview. */
  questions: BankQuestion[];
  /** The company's study resources. */
  resources: StudyResource[];
  /** The company's other interviews, latest first, at most COMPANY_INTERVIEWS. */
  companyInterviews: CompanyInterview[];
  /** How many other interviews the company has in all. */
  companyInterviewsTotal: number;
};

type Prep = Omit<InterviewPrep, "application"> & {
  application: Omit<InterviewPrep["application"], "company"> & {
    company: { id: string; name: string; website: string | null };
  };
};

/**
 * One interview with its application, prep checklist, notes, practice
 * questions and the company's resources. Memoized per request. RLS limits
 * it to the user's interviews; the question bank is shared by everyone.
 */
export const getInterviewPrep = cache(
  async (id: string): Promise<InterviewPrep | null> => {
    const locale = await getLocale();
    const language = isLocale(locale) ? locale : "en";
    const prep = (await servePreviewData())
      ? await previewPrep(id, language)
      : await fetchPrep(id, language);
    if (!prep) return null;
    const { website, ...company } = prep.application.company;
    return {
      ...prep,
      application: {
        ...prep.application,
        company: { ...company, logo: await companyLogo(website) },
      },
    };
  },
);

/** For the interview routes: 404 for malformed ids and missing interviews. */
export async function loadInterviewOr404(params: Promise<{ id: string }>) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  const prep = await getInterviewPrep(id);
  if (!prep) notFound();
  return prep;
}

async function fetchPrep(id: string, locale: Locale): Promise<Prep | null> {
  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("interviews")
    .select(
      "id, interview_type, format, scheduled_at, interviewer_name, status, questions_asked, my_answers, improvements, application:applications!inner(id, role_title, status, question_folders, company:companies!inner(id, name, website, study_resources(id, title, url, resource_type, topic))), checklist_items(id, label, is_completed, position, generated_by_ai), notes(id, title, content, updated_at)",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("Could not load the interview", { cause: error });
  if (!data) return null;

  const topics = applicationFolders(data.application.question_folders);
  const folders = data.interview_type
    ? practiceFolders(data.interview_type, topics)
    : [];
  const questions = folders.length
    ? await supabase
        .from("question_bank")
        .select(QUESTION_COLUMNS)
        .in("folder", folders)
        // Stable: the same questions on every visit.
        .order("created_at")
        .order("id")
    : { data: [], error: null };
  if (questions.error) {
    throw new Error("Could not load the questions", {
      cause: questions.error,
    });
  }

  const others = await supabase
    .from("interviews")
    .select(
      "id, interview_type, scheduled_at, status, questions_asked, my_answers, improvements, application:applications!inner(id, role_title, company_id)",
      { count: "exact" },
    )
    .eq("application.company_id", data.application.company.id)
    .neq("id", id)
    .order("scheduled_at", { ascending: false, nullsFirst: false })
    .limit(COMPANY_INTERVIEWS);
  if (others.error) {
    throw new Error("Could not load the company's interviews", {
      cause: others.error,
    });
  }

  const { study_resources: resources, ...company } = data.application.company;
  return {
    id: data.id,
    type: data.interview_type,
    format: data.format,
    scheduledAt: data.scheduled_at,
    interviewer: data.interviewer_name,
    status: data.status,
    questionsAsked: data.questions_asked,
    myAnswers: data.my_answers,
    improvements: data.improvements,
    application: {
      id: data.application.id,
      roleTitle: data.application.role_title,
      status: data.application.status,
      folders: topics,
      company,
    },
    checklist: [...data.checklist_items]
      .sort((a, b) => a.position - b.position)
      .map((item) => ({
        id: item.id,
        label: item.label,
        done: item.is_completed,
        position: item.position,
        generatedByAi: item.generated_by_ai,
      })),
    notes: [...data.notes]
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
      .map((note) => ({
        id: note.id,
        title: note.title,
        excerpt: noteExcerpt(note.content),
        updatedAt: note.updated_at,
      })),
    questions: pickPractice(
      questions.data.map((row) => localizedQuestion(row, locale)),
      folders,
      PRACTICE_QUESTIONS,
    ),
    resources: resources.map((row) => ({
      id: row.id,
      title: row.title,
      url: row.url,
      type: row.resource_type,
      topic: row.topic,
    })),
    companyInterviews: others.data.map((row) => ({
      id: row.id,
      type: row.interview_type,
      scheduledAt: row.scheduled_at,
      status: row.status,
      logged: Boolean(
        row.questions_asked || row.my_answers || row.improvements,
      ),
      application: {
        id: row.application.id,
        roleTitle: row.application.role_title,
      },
    })),
    companyInterviewsTotal: others.count ?? others.data.length,
  };
}

async function previewPrep(id: string, locale: Locale): Promise<Prep | null> {
  const companies = await previewForLocale();
  for (const company of companies) {
    for (const app of company.applications) {
      const { interviews } = previewDetailExtras(
        {
          id: app.id,
          status: app.status,
          statusChangedAt: app.status_changed_at,
          appliedAt: app.applied_at,
        },
        company.contacts,
        locale,
      );
      const interview = interviews.find((item) => item.id === id);
      if (!interview) continue;

      const n = Number.parseInt(app.id.slice(-2), 10);
      const others = company.applications
        .flatMap((other) =>
          previewDetailExtras(
            {
              id: other.id,
              status: other.status,
              statusChangedAt: other.status_changed_at,
              appliedAt: other.applied_at,
            },
            company.contacts,
            locale,
          ).interviews.map((item) => ({
            id: item.id,
            type: item.type,
            scheduledAt: item.scheduledAt,
            status: item.status,
            logged: item.status === "done",
            application: { id: other.id, roleTitle: other.role_title },
          })),
        )
        .filter((item) => item.id !== id)
        .sort((a, b) =>
          (b.scheduledAt ?? "").localeCompare(a.scheduledAt ?? ""),
        );
      const topics = applicationFolders(app.question_folders);
      const notes = (await loadNotes()).filter(
        (note) => note.links.interviewId === id,
      );
      return {
        id: interview.id,
        type: interview.type,
        format: interview.format,
        scheduledAt: interview.scheduledAt,
        interviewer: interview.interviewer,
        status: interview.status,
        questionsAsked: null,
        myAnswers: null,
        improvements: null,
        application: {
          id: app.id,
          roleTitle: app.role_title,
          status: app.status,
          folders: topics,
          company: {
            id: company.id,
            name: company.name,
            website: company.website,
          },
        },
        // Ids stay valid UUIDs, as the actions check them.
        checklist: previewChecklist(interview, n, locale === "es").map(
          (item, i) => ({
            ...item,
            // "c" never appears in sample ids, so no clash with the interview.
            id: `${interview.id.slice(0, -3)}c${String(i).padStart(2, "0")}`,
            position: i,
            generatedByAi: false,
          }),
        ),
        notes: notes.map((note) => ({
          id: note.id,
          title: note.title,
          excerpt: note.excerpt,
          updatedAt: note.updatedAt,
        })),
        questions: interview.type
          ? pickPractice(
              previewQuestions(locale),
              practiceFolders(interview.type, topics),
              PRACTICE_QUESTIONS,
            )
          : [],
        resources: previewResources(locale),
        companyInterviews: others.slice(0, COMPANY_INTERVIEWS),
        companyInterviewsTotal: others.length,
      };
    }
  }
  return null;
}
