import "server-only";

import { getLocale } from "next-intl/server";

import { isLocale, type Locale } from "@/i18n/config";
import {
  type AlertItem,
  type AlertRow,
  type AlertSource,
  alertItems,
} from "@/lib/alerts";
import { addDays, dayIn, noonIn } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { getUserClock, serverTimeZone } from "@/server/account/clock";
import { requireUser } from "@/server/auth/session";
import { companyLogos } from "@/server/companies/favicon";
import { previewForLocale } from "@/server/companies/queries";
import { servePreviewData } from "@/server/preview";

export type AlertsData = {
  items: AlertItem[];
  /** The server's now, so the bell groups by the same day on both sides. */
  now: string;
  timeZone: string;
};

type Source = Omit<AlertSource, "app"> & {
  app: Omit<AlertSource["app"], "company"> & {
    company: { id: string; name: string; website: string | null };
  };
};

/**
 * Every alert of the user for the bell (screen 12): their `alerts` rows with
 * the application and company, plus the automatic follow-ups (see
 * alertItems). RLS limits the rows to the user.
 */
export async function loadAlerts(): Promise<AlertsData> {
  const [clock, sources] = await Promise.all([
    getUserClock(),
    (await servePreviewData()) ? previewSources() : fetchSources(),
  ]);
  // Cached per host, so after the first visit this is instant.
  const logos = await companyLogos(sources.map((s) => s.app.company.website));
  const withLogos: AlertSource[] = sources.map(({ app, alerts }, index) => ({
    alerts,
    app: {
      ...app,
      company: {
        id: app.company.id,
        name: app.company.name,
        logo: logos[index] ?? null,
      },
    },
  }));

  return {
    items: alertItems(withLogos, clock.timeZone).filter(
      (item) => item.status !== "dismissed",
    ),
    now: new Date().toISOString(),
    timeZone: clock.timeZone,
  };
}

async function fetchSources(): Promise<Source[]> {
  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("applications")
    .select(
      "id, role_title, status, applied_at, company:companies!inner(id, name, website), alerts(id, alert_type, message, due_at, status)",
    );
  if (error) throw new Error("Could not load the alerts", { cause: error });

  return data.map((row) => ({
    app: {
      id: row.id,
      roleTitle: row.role_title,
      status: row.status,
      appliedAt: row.applied_at,
      company: row.company,
    },
    alerts: row.alerts.map((alert) => ({
      id: alert.id,
      type: alert.alert_type,
      message: alert.message,
      dueAt: alert.due_at,
      status: alert.status,
    })),
  }));
}

// Dev-only sample (no session, no database): a few alerts of every kind on
// top of the automatic follow-ups the sample applications already produce.

/** [English, Spanish], with {company}. */
type Text = [string, string];

type Sample = {
  /** Which application gets it, among those in this status. */
  status: AlertSource["app"]["status"];
  index: number;
  type: AlertRow["type"];
  text: Text;
  /** Days from today; null for no date. */
  inDays: number | null;
  done?: boolean;
};

const SAMPLES: Sample[] = [
  {
    status: "interview",
    index: 0,
    type: "follow_up",
    text: [
      "Send a thank-you note to {company}",
      "Enviar una nota de agradecimiento a {company}",
    ],
    inDays: 0,
  },
  {
    status: "interview",
    index: 1,
    type: "custom",
    text: [
      "Send the portfolio link to the recruiter",
      "Enviar el enlace del portfolio a la recruiter",
    ],
    inDays: -2,
  },
  {
    status: "interview",
    index: 2,
    type: "interview_reminder",
    text: [
      "Review the take-home before the technical round",
      "Repasar la prueba técnica antes de la entrevista técnica",
    ],
    inDays: 2,
  },
  {
    status: "offer",
    index: 0,
    type: "custom",
    text: [
      "Answer the offer from {company}",
      "Responder a la oferta de {company}",
    ],
    inDays: 3,
  },
  {
    status: "rejected",
    index: 0,
    type: "custom",
    text: [
      "Ask {company} for feedback on the process",
      "Pedir feedback del proceso a {company}",
    ],
    inDays: -4,
    done: true,
  },
  {
    status: "on_hold",
    index: 0,
    type: "custom",
    text: [
      "Check in with {company} about the hiring freeze",
      "Preguntar a {company} si siguen con la contratación en pausa",
    ],
    inDays: null,
  },
];

async function previewSources(): Promise<Source[]> {
  const [companies, locale] = await Promise.all([
    previewForLocale(),
    getLocale(),
  ]);
  const lang: Locale = isLocale(locale) ? locale : "en";
  const timeZone = serverTimeZone();
  const today = dayIn(new Date(), timeZone);

  const sources: Source[] = companies.flatMap((company) =>
    company.applications.map((app) => ({
      app: {
        id: app.id,
        roleTitle: app.role_title,
        status: app.status,
        // The sample stores a moment; the column is a plain date.
        appliedAt: app.applied_at
          ? dayIn(new Date(app.applied_at), timeZone)
          : null,
        company: {
          id: company.id,
          name: company.name,
          website: company.website,
        },
      },
      alerts: [],
    })),
  );

  SAMPLES.forEach((sample, i) => {
    const target = sources.filter((s) => s.app.status === sample.status)[
      sample.index
    ];
    if (!target) return;
    const text = sample.text[lang === "es" ? 1 : 0];
    target.alerts.push({
      // Valid UUIDs, as the actions check them.
      id: `00000000-0000-4000-a000-${String(i + 1).padStart(12, "0")}`,
      type: sample.type,
      message: text.replace("{company}", target.app.company.name),
      dueAt:
        sample.inDays === null
          ? null
          : noonIn(addDays(today, sample.inDays), timeZone),
      status: sample.done ? "done" : "pending",
    });
  });
  return sources;
}
