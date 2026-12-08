import "server-only";

import { getLocale } from "next-intl/server";
import { cache } from "react";

import type { ApplicationStatus } from "@/lib/constants";
import {
  isLinkedTo,
  type NoteLinks,
  noteExcerpt,
  notePreview,
  type PreviewBlock,
  noteText,
} from "@/lib/notes";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/server/auth/session";
import { loadCalendar } from "@/server/calendar/queries";
import { listCompanies } from "@/server/companies/queries";
import { servePreviewData } from "@/server/preview";
import type { Database, Json } from "@/types/database";

type Enums = Database["public"]["Enums"];

/** Characters of a note's text kept for the list's search. */
const SEARCH_TEXT_MAX = 4000;

/** One note in the list: what it says, not its whole document. */
export type NoteSummary = {
  id: string;
  title: string | null;
  excerpt: string;
  /** Plain text, for the search box. */
  text: string;
  /** The start of the note with its shape, for sticky notes. */
  preview: PreviewBlock[];
  pinnedAt: string | null;
  updatedAt: string;
  links: NoteLinks;
};

export type NoteDetail = NoteSummary & { content: Json };

/** What a note can be linked to, with what the chips and pickers show. */
export type LinkOptions = {
  companies: { id: string; name: string; logo: string | null }[];
  applications: {
    id: string;
    roleTitle: string;
    companyId: string;
    status: ApplicationStatus;
  }[];
  interviews: {
    id: string;
    applicationId: string;
    type: Enums["interview_type"] | null;
    scheduledAt: string | null;
    status: Enums["interview_status"];
  }[];
};

type NoteRow = Pick<
  Database["public"]["Tables"]["notes"]["Row"],
  | "id"
  | "title"
  | "content"
  | "pinned_at"
  | "updated_at"
  | "company_id"
  | "application_id"
  | "interview_id"
>;

const COLUMNS =
  "id, title, content, pinned_at, updated_at, company_id, application_id, interview_id";

function toDetail(row: NoteRow): NoteDetail {
  return {
    id: row.id,
    title: row.title,
    excerpt: noteExcerpt(row.content),
    text: noteText(row.content).slice(0, SEARCH_TEXT_MAX),
    preview: notePreview(row.content),
    pinnedAt: row.pinned_at,
    updatedAt: row.updated_at,
    links: {
      companyId: row.company_id,
      applicationId: row.application_id,
      interviewId: row.interview_id,
    },
    content: row.content ?? { type: "doc", content: [] },
  };
}

function toSummary(note: NoteDetail): NoteSummary {
  const { id, title, excerpt, text, preview, pinnedAt, updatedAt, links } =
    note;
  return { id, title, excerpt, text, preview, pinnedAt, updatedAt, links };
}

/** Notes list (screen 18), latest edited first. RLS keeps it to the user. */
export const loadNotes = cache(async (): Promise<NoteSummary[]> => {
  if (await servePreviewData()) {
    return (await previewNotes()).map(toSummary);
  }
  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notes")
    .select(COLUMNS)
    .order("updated_at", { ascending: false });
  if (error) throw new Error(`Could not load notes: ${error.code}`);
  return data.map((row) => toSummary(toDetail(row)));
});

/** One note with its document, or null when it isn't the user's. */
export async function loadNote(id: string): Promise<NoteDetail | null> {
  if (await servePreviewData()) {
    const notes = await previewNotes();
    // A note created in the preview isn't stored: open it empty.
    return notes.find((note) => note.id === id) ?? blankPreviewNote(id);
  }
  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notes")
    .select(COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Could not load note: ${error.code}`);
  return data && toDetail(data);
}

/** A pinned note in the sidebar. */
export type PinnedNote = { id: string; title: string | null; pinnedAt: string };

/** Pinned notes for the sidebar, latest pinned first. Only what it shows. */
export const loadPinnedNotes = cache(async (): Promise<PinnedNote[]> => {
  if (await servePreviewData()) {
    return (await previewNotes())
      .filter((note) => note.pinnedAt)
      .map((note) => ({
        id: note.id,
        title: note.title,
        pinnedAt: note.pinnedAt as string,
      }))
      .sort((a, b) => b.pinnedAt.localeCompare(a.pinnedAt));
  }
  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("notes")
    .select("id, title, pinned_at")
    .not("pinned_at", "is", null)
    .order("pinned_at", { ascending: false });
  if (error) throw new Error(`Could not load pinned notes: ${error.code}`);
  return data.map((row) => ({
    id: row.id,
    title: row.title,
    pinnedAt: row.pinned_at as string,
  }));
});

/**
 * Notes of a company or application (their Notes tabs), latest edited
 * first, including those linked through one of its applications or
 * interviews.
 */
export async function loadLinkedNotes(
  level: "company" | "application",
  id: string,
): Promise<{ notes: NoteSummary[]; options: LinkOptions }> {
  const [notes, options] = await Promise.all([loadNotes(), loadLinkOptions()]);
  return {
    notes: notes.filter((note) => isLinkedTo(note.links, level, id, options)),
    options,
  };
}

/**
 * How many notes a company or application has, for its tab count. Reads
 * only links and ids, not the documents or the whole calendar.
 */
export const countLinkedNotes = cache(
  async (level: "company" | "application", id: string): Promise<number> => {
    if (await servePreviewData()) {
      return (await loadLinkedNotes(level, id)).notes.length;
    }
    await requireUser();
    const supabase = await createClient();
    const [notes, applications, interviews] = await Promise.all([
      supabase.from("notes").select("company_id, application_id, interview_id"),
      supabase.from("applications").select("id, company_id"),
      supabase.from("interviews").select("id, application_id"),
    ]);
    const error = notes.error ?? applications.error ?? interviews.error;
    if (error) throw new Error(`Could not count notes: ${error.code}`);
    const catalog = {
      applications: applications.data!.map((row) => ({
        id: row.id,
        companyId: row.company_id,
      })),
      interviews: interviews.data!.map((row) => ({
        id: row.id,
        applicationId: row.application_id,
      })),
    };
    return notes.data!.filter((row) =>
      isLinkedTo(
        {
          companyId: row.company_id,
          applicationId: row.application_id,
          interviewId: row.interview_id,
        },
        level,
        id,
        catalog,
      ),
    ).length;
  },
);

/** Companies, applications and interviews of the user, to link notes to. */
export const loadLinkOptions = cache(async (): Promise<LinkOptions> => {
  const [companies, applications] = await Promise.all([
    listCompanies(),
    loadCalendar(),
  ]);
  return {
    companies: companies
      .map(({ id, name, logo }) => ({ id, name, logo }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    applications: applications.map((app) => ({
      id: app.id,
      roleTitle: app.roleTitle,
      companyId: app.company.id,
      status: app.status,
    })),
    interviews: applications.flatMap((app) =>
      app.interviews.map((interview) => ({
        id: interview.id,
        applicationId: app.id,
        type: interview.type,
        scheduledAt: interview.scheduledAt,
        status: interview.status,
      })),
    ),
  };
});

// ---------------------------------------------------------------------------
// Dev preview: sample notes linked to the sample companies, in the UI
// language. Edits live in the page only.

const HOUR = 3_600_000;

type Block = Json;
const p = (text: string): Block => ({
  type: "paragraph",
  content: [{ type: "text", text }],
});
const h = (text: string): Block => ({
  type: "heading",
  attrs: { level: 2 },
  content: [{ type: "text", text }],
});
const bullets = (items: string[]): Block => ({
  type: "bulletList",
  content: items.map((item) => ({ type: "listItem", content: [p(item)] })),
});
const tasks = (items: [string, boolean][]): Block => ({
  type: "taskList",
  content: items.map(([item, checked]) => ({
    type: "taskItem",
    attrs: { checked },
    content: [p(item)],
  })),
});

const previewId = (n: number) =>
  `00000000-0000-4000-8000-0000000000${String(n).padStart(2, "0")}`;

function blankPreviewNote(id: string): NoteDetail {
  return {
    id,
    title: null,
    excerpt: "",
    text: "",
    preview: [],
    pinnedAt: null,
    updatedAt: new Date().toISOString(),
    links: { companyId: null, applicationId: null, interviewId: null },
    content: { type: "doc", content: [{ type: "paragraph" }] },
  };
}

async function previewNotes(): Promise<NoteDetail[]> {
  const [options, locale] = await Promise.all([loadLinkOptions(), getLocale()]);
  const es = locale === "es";
  const t = (en: string, spanish: string) => (es ? spanish : en);
  const now = Date.now();
  const ago = (hours: number) => new Date(now - hours * HOUR).toISOString();

  const interview =
    options.interviews.find((item) => item.status === "scheduled") ??
    options.interviews[0];
  const interviewApp = options.applications.find(
    (app) => app.id === interview?.applicationId,
  );
  const otherApp = options.applications.find(
    (app) => app.id !== interviewApp?.id,
  );
  const company = options.companies.find(
    (item) => item.id !== interviewApp?.companyId,
  );

  const notes: {
    title: string;
    blocks: Block[];
    hoursAgo: number;
    pinnedHoursAgo?: number;
    links?: NoteLinks;
  }[] = [
    {
      title: t("Technical interview prep", "Preparación entrevista técnica"),
      hoursAgo: 2,
      pinnedHoursAgo: 30,
      links: interview &&
        interviewApp && {
          companyId: interviewApp.companyId,
          applicationId: interviewApp.id,
          interviewId: interview.id,
        },
      blocks: [
        h(t("What they'll ask", "Qué me van a preguntar")),
        bullets([
          t(
            "React rendering and when to memoize",
            "Renderizado en React y cuándo memorizar",
          ),
          t("A take-home walkthrough", "Repasar la prueba técnica"),
          t("Testing strategy", "Estrategia de tests"),
        ]),
        h(t("To do before", "Antes de la entrevista")),
        tasks([
          [t("Reread the job post", "Releer la oferta"), true],
          [t("Prepare two STAR stories", "Preparar dos historias STAR"), true],
          [t("Questions about the team", "Preguntas sobre el equipo"), false],
        ]),
      ],
    },
    {
      title: t("Questions to ask recruiters", "Preguntas para recruiters"),
      hoursAgo: 26,
      pinnedHoursAgo: 120,
      blocks: [
        p(
          t(
            "Keep these handy for every first call.",
            "Tenerlas a mano en cada primera llamada.",
          ),
        ),
        bullets([
          t("Salary range for the role", "Rango salarial del puesto"),
          t("How many interview rounds", "Cuántas rondas de entrevistas"),
          t("Remote days and office", "Días en remoto y oficina"),
          t("Why the position is open", "Por qué está abierta la posición"),
        ]),
      ],
    },
    {
      title: t("Salary research", "Investigación salarial"),
      hoursAgo: 50,
      links: company && {
        companyId: company.id,
        applicationId: null,
        interviewId: null,
      },
      blocks: [
        p(
          t(
            "Glassdoor and Levels give a similar range for mid frontend roles.",
            "Glassdoor y Levels dan un rango parecido para frontend mid.",
          ),
        ),
        {
          type: "blockquote",
          content: [
            p(
              t(
                "Ask for the band before giving a number.",
                "Pedir la banda antes de dar una cifra.",
              ),
            ),
          ],
        },
      ],
    },
    {
      title: t("Retro: first round", "Retro: primera ronda"),
      hoursAgo: 96,
      links: otherApp && {
        companyId: otherApp.companyId,
        applicationId: otherApp.id,
        interviewId: null,
      },
      blocks: [
        h(t("Went well", "Fue bien")),
        p(
          t(
            "Clear story about the dashboard migration.",
            "Historia clara sobre la migración del dashboard.",
          ),
        ),
        h(t("To improve", "A mejorar")),
        p(
          t(
            "Too long on the first answer; get to the result sooner.",
            "Me alargué en la primera respuesta; ir antes al resultado.",
          ),
        ),
      ],
    },
    {
      title: t("Follow-up email", "Email de seguimiento"),
      hoursAgo: 170,
      blocks: [
        p(t("Hi {name},", "Hola {nombre}:")),
        p(
          t(
            "Thanks again for your time on Tuesday. I enjoyed learning about the team and I'm still very interested in the role.",
            "Gracias de nuevo por tu tiempo el martes. Me gustó conocer el equipo y sigo muy interesado en el puesto.",
          ),
        ),
      ],
    },
  ];

  return notes.map((note, i) => {
    const content: Json = { type: "doc", content: note.blocks };
    return {
      id: previewId(i + 1),
      title: note.title,
      excerpt: noteExcerpt(content),
      text: noteText(content),
      preview: notePreview(content),
      pinnedAt:
        note.pinnedHoursAgo === undefined ? null : ago(note.pinnedHoursAgo),
      updatedAt: ago(note.hoursAgo),
      links: note.links ?? {
        companyId: null,
        applicationId: null,
        interviewId: null,
      },
      content,
    };
  });
}
