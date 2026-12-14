import "server-only";

import { getLocale } from "next-intl/server";

import type { CalendarApplication } from "@/lib/calendar";
import { dayIn } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { serverTimeZone } from "@/server/account/clock";
import { previewDetailExtras } from "@/server/applications/preview-detail";
import { requireUser } from "@/server/auth/session";
import { companyLogos } from "@/server/companies/favicon";
import { previewForLocale } from "@/server/companies/queries";
import { servePreviewData } from "@/server/preview";

type Row = Omit<CalendarApplication, "company"> & {
  company: { id: string; name: string; website: string | null };
};

/**
 * Every application of the user with what the calendar (screen 11) shows:
 * interviews with their prep checklist, deadline, applied date and the
 * follow-ups added by hand. There is no events table: the calendar derives
 * its events from these. RLS limits the rows to the user.
 */
export async function loadCalendar(): Promise<CalendarApplication[]> {
  const rows = (await servePreviewData())
    ? await previewRows()
    : await fetchRows();

  // Cached per host, so after the first visit this is instant.
  const logos = await companyLogos(rows.map((row) => row.company.website));
  return rows.map(({ company, ...row }, index) => ({
    ...row,
    company: { id: company.id, name: company.name, logo: logos[index] ?? null },
  }));
}

async function fetchRows(): Promise<Row[]> {
  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("applications")
    .select(
      "id, role_title, status, applied_at, deadline, company:companies!inner(id, name, website), interviews(id, interview_type, format, scheduled_at, interviewer_name, status, checklist_items(id, label, is_completed, position)), alerts(id, alert_type, status, due_at)",
    );
  if (error) throw new Error("Could not load the calendar", { cause: error });

  return data.map((row) => ({
    id: row.id,
    roleTitle: row.role_title,
    status: row.status,
    appliedAt: row.applied_at,
    deadline: row.deadline,
    company: row.company,
    interviews: row.interviews.map((interview) => ({
      id: interview.id,
      type: interview.interview_type,
      format: interview.format,
      scheduledAt: interview.scheduled_at,
      status: interview.status,
      interviewer: interview.interviewer_name,
      checklist: [...interview.checklist_items]
        .sort((a, b) => a.position - b.position)
        .map((item) => ({
          id: item.id,
          label: item.label,
          done: item.is_completed,
        })),
    })),
    followUps: row.alerts.flatMap((alert) =>
      alert.alert_type === "follow_up" && alert.due_at
        ? [{ id: alert.id, dueAt: alert.due_at, status: alert.status }]
        : [],
    ),
  }));
}

/** [English, Spanish] */
const SAMPLE_CHECKLIST: [string, string][] = [
  ["Research the company", "Investigar la empresa"],
  ["STAR stories", "Historias STAR"],
  ["React performance", "Rendimiento de React"],
  ["Questions for them", "Preguntas para ellos"],
];

/**
 * Sample checklist of an interview: done interviews finished it, upcoming
 * ones have some prep left. `n` varies it per application.
 */
export function previewChecklist(
  interview: { id: string; status: string },
  n: number,
  es: boolean,
) {
  return SAMPLE_CHECKLIST.map(([en, label], i) => ({
    id: `${interview.id}-c${i}`,
    label: es ? label : en,
    done: interview.status === "done" || i < 3 - (n % 3),
  }));
}

async function previewRows(): Promise<Row[]> {
  const [companies, locale] = await Promise.all([
    previewForLocale(),
    getLocale(),
  ]);
  const es = locale === "es";

  return companies.flatMap((company) =>
    company.applications.map((app) => {
      const n = Number.parseInt(app.id.slice(-2), 10);
      const { interviews } = previewDetailExtras(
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
        interviews: interviews.map((interview) => ({
          id: interview.id,
          type: interview.type,
          format: interview.format,
          scheduledAt: interview.scheduledAt,
          status: interview.status,
          interviewer: interview.interviewer,
          checklist: previewChecklist(interview, n, es),
        })),
        followUps: [],
      };
    }),
  );
}
