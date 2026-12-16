import "server-only";

import { getLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { cache } from "react";

import { isLocale } from "@/i18n/config";
import type { ApplicationStatus, WorkMode } from "@/lib/constants";
import {
  formattedInterviewNotes,
  type InterviewNotes,
  type NoteMoment,
  readInterviewNotes,
} from "@/lib/interview-notes";
import { type ApplicationFolder, applicationFolders } from "@/lib/questions";
import { createClient } from "@/lib/supabase/server";
import { idSchema } from "@/lib/validations/company";
import { requireUser } from "@/server/auth/session";
import { companyLogo } from "@/server/companies/favicon";
import type { ContactRow } from "@/server/companies/queries";
import { previewForLocale } from "@/server/companies/queries";
import { previewDetailExtras } from "@/server/applications/preview-detail";
import { servePreviewData } from "@/server/preview";
import type { Database } from "@/types/database";

type Enums = Database["public"]["Enums"];

export type StatusChange = {
  id: string;
  from: ApplicationStatus | null;
  to: ApplicationStatus;
  at: string;
};

export type InterviewSummary = {
  id: string;
  type: Enums["interview_type"] | null;
  format: Enums["interview_format"] | null;
  scheduledAt: string | null;
  interviewer: string | null;
  status: Enums["interview_status"];
  notes: InterviewNotes;
  /** Short notes with formatting, edited in Notes only: note id by moment. */
  formattedNotes: Partial<Record<NoteMoment, string>>;
};

export type ApplicationDetail = {
  id: string;
  roleTitle: string;
  status: ApplicationStatus;
  statusChangedAt: string | null;
  jobUrl: string | null;
  workMode: WorkMode | null;
  appliedAt: string | null;
  deadline: string | null;
  /** Topics to prepare for it. */
  folders: ApplicationFolder[];
  firstResponseAt: string | null;
  notes: string | null;
  createdAt: string;
  company: {
    id: string;
    name: string;
    website: string | null;
    location: string | null;
    logo: string | null;
  };
  contacts: ContactRow[];
  /** Newest first. */
  history: StatusChange[];
  /** Soonest first. */
  interviews: InterviewSummary[];
};

/**
 * One application with its company, the company's contacts, its status
 * history and interviews (screen 10). Memoized per request, so the layout
 * and the tab share one query. RLS limits it to the user's applications.
 */
export const getApplication = cache(
  async (id: string): Promise<ApplicationDetail | null> => {
    const detail = (await servePreviewData())
      ? await previewDetail(id)
      : await fetchDetail(id);
    if (!detail) return null;

    return {
      ...detail,
      company: {
        ...detail.company,
        logo: await companyLogo(detail.company.website),
      },
      history: [...detail.history].sort((a, b) => b.at.localeCompare(a.at)),
      interviews: [...detail.interviews].sort((a, b) =>
        (a.scheduledAt ?? "").localeCompare(b.scheduledAt ?? ""),
      ),
    };
  },
);

/** For the detail routes: 404 for malformed ids and for missing applications. */
export async function loadApplicationOr404(params: Promise<{ id: string }>) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  const application = await getApplication(id);
  if (!application) notFound();
  return application;
}

type Detail = Omit<ApplicationDetail, "company"> & {
  company: Omit<ApplicationDetail["company"], "logo">;
};

async function fetchDetail(id: string): Promise<Detail | null> {
  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("applications")
    .select(
      "*, company:companies!inner(id, name, website, location, contacts(*)), application_status_history(id, from_status, to_status, changed_at), interviews(id, interview_type, format, scheduled_at, interviewer_name, status, notes(id, content))",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;

  const { contacts, ...company } = data.company;
  return {
    id: data.id,
    roleTitle: data.role_title,
    status: data.status,
    statusChangedAt: data.status_changed_at,
    jobUrl: data.job_url,
    workMode: data.work_mode,
    appliedAt: data.applied_at,
    deadline: data.deadline,
    folders: applicationFolders(data.question_folders),
    firstResponseAt: data.first_response_at,
    notes: data.notes,
    createdAt: data.created_at,
    company,
    contacts,
    history: data.application_status_history.map((row) => ({
      id: row.id,
      from: row.from_status,
      to: row.to_status,
      at: row.changed_at,
    })),
    interviews: data.interviews.map((row) => ({
      id: row.id,
      type: row.interview_type,
      format: row.format,
      scheduledAt: row.scheduled_at,
      interviewer: row.interviewer_name,
      status: row.status,
      notes: readInterviewNotes(row.notes),
      formattedNotes: formattedInterviewNotes(row.notes),
    })),
  };
}

async function previewDetail(id: string): Promise<Detail | null> {
  const companies = await previewForLocale();
  for (const company of companies) {
    const app = company.applications.find((item) => item.id === id);
    if (!app) continue;

    const locale = await getLocale();
    const extras = previewDetailExtras(
      {
        id: app.id,
        status: app.status,
        statusChangedAt: app.status_changed_at,
        appliedAt: app.applied_at,
      },
      company.contacts,
      isLocale(locale) ? locale : "en",
    );
    return {
      id: app.id,
      roleTitle: app.role_title,
      status: app.status,
      statusChangedAt: app.status_changed_at,
      jobUrl: app.job_url,
      workMode: app.work_mode,
      appliedAt: app.applied_at,
      deadline: app.deadline,
      folders: applicationFolders(app.question_folders),
      company: {
        id: company.id,
        name: company.name,
        website: company.website,
        location: company.location,
      },
      contacts: company.contacts,
      ...extras,
    };
  }
  return null;
}
