import "server-only";

import type { DashboardApplication } from "@/lib/dashboard";
import { dayIn } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { getUserClock, serverTimeZone } from "@/server/account/clock";
import { previewDetailExtras } from "@/server/applications/preview-detail";
import { requireUser } from "@/server/auth/session";
import { companyLogos } from "@/server/companies/favicon";
import { previewForLocale } from "@/server/companies/queries";
import { servePreviewData } from "@/server/preview";

export type DashboardData = {
  applications: DashboardApplication[];
  /** IANA time zone that decides what "today" is. */
  timeZone: string;
  weekStartsOn: number;
};

type Row = Omit<DashboardApplication, "company"> & {
  company: { id: string; name: string; website: string | null };
};

/**
 * Everything the dashboard (screen 07) counts: every application of the user
 * with its interviews, how much of each prep checklist is left and its status
 * history (for the rates and their trend), plus the
 * user's time zone and first weekday. RLS limits the rows to the user.
 */
export async function loadDashboard(): Promise<DashboardData> {
  const [rows, clock] = await Promise.all([
    (await servePreviewData()) ? previewRows() : fetchRows(),
    getUserClock(),
  ]);

  // Cached per host, so after the first visit this is instant.
  const logos = await companyLogos(rows.map((row) => row.company.website));

  return {
    applications: rows.map(({ company, ...row }, index) => ({
      ...row,
      company: {
        id: company.id,
        name: company.name,
        logo: logos[index] ?? null,
      },
    })),
    ...clock,
  };
}

async function fetchRows(): Promise<Row[]> {
  await requireUser();
  const supabase = await createClient();
  const applications = await supabase
    .from("applications")
    .select(
      "id, role_title, status, status_changed_at, work_mode, applied_at, deadline, company:companies!inner(id, name, website), interviews(id, interview_type, format, scheduled_at, interviewer_name, status, checklist_items(is_completed)), application_status_history(to_status, changed_at), alerts(alert_type, message, due_at, status)",
    );
  if (applications.error) {
    throw new Error("Could not load the dashboard", {
      cause: applications.error,
    });
  }

  return applications.data.map((row) => ({
    id: row.id,
    roleTitle: row.role_title,
    status: row.status,
    statusChangedAt: row.status_changed_at,
    workMode: row.work_mode,
    appliedAt: row.applied_at,
    deadline: row.deadline,
    company: row.company,
    history: row.application_status_history.map((step) => ({
      to: step.to_status,
      at: step.changed_at,
    })),
    followUps: row.alerts.flatMap((alert) =>
      alert.alert_type === "follow_up"
        ? [
            {
              dueAt: alert.due_at,
              status: alert.status,
              message: alert.message,
            },
          ]
        : [],
    ),
    interviews: row.interviews.map((interview) => ({
      id: interview.id,
      type: interview.interview_type,
      format: interview.format,
      scheduledAt: interview.scheduled_at,
      status: interview.status,
      interviewer: interview.interviewer_name,
      prep: {
        pending: interview.checklist_items.filter((item) => !item.is_completed)
          .length,
        total: interview.checklist_items.length,
      },
    })),
  }));
}

async function previewRows(): Promise<Row[]> {
  const companies = await previewForLocale();
  const rows = companies.flatMap((company) =>
    company.applications.map((app) => {
      const n = Number.parseInt(app.id.slice(-2), 10);
      const { interviews, history } = previewDetailExtras(
        {
          id: app.id,
          status: app.status,
          statusChangedAt: app.status_changed_at,
          appliedAt: app.applied_at,
        },
        company.contacts,
        "en",
      );
      return {
        id: app.id,
        roleTitle: app.role_title,
        status: app.status,
        statusChangedAt: app.status_changed_at,
        workMode: app.work_mode,
        // The sample stores a moment; the column is a plain date.
        appliedAt: app.applied_at
          ? dayIn(new Date(app.applied_at), serverTimeZone())
          : null,
        deadline: app.deadline,
        company: {
          id: company.id,
          name: company.name,
          website: company.website,
        },
        history: history.map((step) => ({ to: step.to, at: step.at })),
        // The sample has no stored follow-ups: automatic ones only.
        followUps: [],
        // Sample checklists: upcoming interviews have some prep left.
        interviews: interviews.map((interview) => ({
          id: interview.id,
          type: interview.type,
          format: interview.format,
          scheduledAt: interview.scheduledAt,
          status: interview.status,
          interviewer: interview.interviewer,
          prep:
            interview.status === "scheduled"
              ? { pending: 1 + (n % 3), total: 4 }
              : { pending: 0, total: 4 },
        })),
      };
    }),
  );
  return rows;
}
