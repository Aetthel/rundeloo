import "server-only";

import type { Locale } from "@/i18n/config";
import type { ApplicationStatus } from "@/lib/constants";
import type {
  InterviewSummary,
  StatusChange,
} from "@/server/applications/detail";
import type { ContactRow } from "@/server/companies/queries";

// Dev-only sample for the application detail (no session, no database):
// a believable status history, interviews and notes derived from the
// application's status and dates, the same on every reload.

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** [English, Spanish] */
type Text = [string, string];

const NOTES: Record<ApplicationStatus, Text[]> = {
  saved: [
    [
      "Stack matches well (React, TypeScript). Ask a contact about the team before applying.",
      "El stack encaja bien (React, TypeScript). Preguntar a algún contacto por el equipo antes de enviar.",
    ],
    [
      "Tailor the CV to the product side: they mention design systems twice.",
      "Adaptar el CV a la parte de producto: mencionan dos veces design systems.",
    ],
  ],
  applied: [
    [
      "Sent with the tailored CV and a short cover letter. Referral from the recruiter's post.",
      "Enviada con el CV adaptado y una carta breve. Vi la oferta en un post de la recruiter.",
    ],
    [
      "Applied through the careers page. Salary range not published.",
      "Enviada desde su web de empleo. No publican la banda salarial.",
    ],
  ],
  interview: [
    [
      "Recruiter call went well. Technical round focuses on React performance and testing.",
      "La llamada con la recruiter fue bien. La técnica se centra en rendimiento de React y testing.",
    ],
    [
      "They value accessibility work: bring the design system example.",
      "Valoran el trabajo de accesibilidad: llevar el ejemplo del design system.",
    ],
  ],
  offer: [
    [
      "Offer received. Compare with the current salary and ask about remote days.",
      "Oferta recibida. Comparar con el salario actual y preguntar por los días de remoto.",
    ],
  ],
  on_hold: [
    [
      "Hiring paused until next quarter. Check back in January.",
      "Contratación en pausa hasta el próximo trimestre. Volver a escribir en enero.",
    ],
  ],
  rejected: [
    [
      "They went with a more senior profile. Ask for feedback on the take-home.",
      "Eligieron un perfil más senior. Pedir feedback de la prueba técnica.",
    ],
  ],
};

const BEFORE: Text[] = [
  [
    "First call: present my profile, salary range and start date.",
    "Primera llamada: presentar mi perfil, banda salarial y fecha de inicio.",
  ],
  [
    "Review React performance and testing. Bring two questions about the team.",
    "Repasar rendimiento de React y testing. Llevar dos preguntas sobre el equipo.",
  ],
  [
    "STAR examples: a conflict, a mistake and a project I led.",
    "Ejemplos STAR: un conflicto, un error y un proyecto que lideré.",
  ],
];
const AFTER: Text[] = [
  [
    "Good feeling. They asked about remote work and my notice period. Next step: technical round.",
    "Buenas sensaciones. Preguntaron por el remoto y el preaviso. Siguiente paso: la técnica.",
  ],
  [
    "Live coding with a list and filters. I ran short of time on the tests.",
    "Live coding con una lista y filtros. Me faltó tiempo para los tests.",
  ],
  [
    "Talked about how the team works and gives feedback. Very friendly.",
    "Hablamos de cómo trabaja el equipo y da feedback. Muy cercanos.",
  ],
];

export function previewDetailExtras(
  app: {
    id: string;
    status: ApplicationStatus;
    statusChangedAt: string | null;
    appliedAt: string | null;
  },
  contacts: ContactRow[],
  locale: Locale,
): {
  history: StatusChange[];
  interviews: InterviewSummary[];
  notes: string;
  firstResponseAt: string | null;
  createdAt: string;
} {
  const n = Number.parseInt(app.id.slice(-5), 10);
  const pick = (text: Text) => (locale === "es" ? text[1] : text[0]);
  const at = (ms: number) => new Date(ms).toISOString();

  const changed = new Date(app.statusChangedAt ?? Date.now()).getTime();
  const applied = app.appliedAt ? new Date(app.appliedAt).getTime() : null;
  const created = (applied ?? changed) - (2 + (n % 4)) * DAY;
  // Rejections alternate between "after the CV" and "after interviewing".
  const interviewed =
    app.status === "interview" ||
    app.status === "offer" ||
    (app.status === "rejected" && n % 2 === 0);
  const firstResponse =
    applied && app.status !== "applied" ? applied + 2 * DAY : null;

  const path: { to: ApplicationStatus; at: number }[] = [
    { to: "saved", at: app.status === "saved" ? changed : created },
  ];
  if (applied && app.status !== "saved") {
    path.push({ to: "applied", at: applied });
    if (interviewed && app.status !== "interview") {
      path.push({ to: "interview", at: (firstResponse ?? applied) + DAY });
    }
    if (app.status !== "applied") path.push({ to: app.status, at: changed });
  }
  const history = path.map((step, i) => ({
    id: `${app.id}-h${i}`,
    from: i === 0 ? null : path[i - 1].to,
    to: step.to,
    at: at(step.at),
  }));

  // Valid UUIDs, as the actions check them.
  const interviewId = (i: number) => `0000000${i + 1}${app.id.slice(8)}`;
  const interviewer = (i: number) =>
    contacts.length ? contacts[i % contacts.length].full_name : null;
  // Next interview: two to four days ahead, in the user's day. Interviews
  // that share a day sit two hours apart (9:00, 11:00…), never closer than
  // the hour the app requires between them.
  const ahead = new Date(Date.now() + (2 + (n % 3)) * DAY);
  ahead.setHours(9 + (Math.floor(n / 3) % 5) * 2, 0, 0, 0);
  const done = (i: number, type: InterviewSummary["type"], when: number) => ({
    id: interviewId(i),
    type,
    format: (i % 2 ? "video" : "phone") as InterviewSummary["format"],
    scheduledAt: at(when),
    interviewer: interviewer(i),
    status: "done" as const,
    notes: {
      before: pick(BEFORE[i % BEFORE.length]),
      after: pick(AFTER[i % AFTER.length]),
    },
    formattedNotes: {},
  });

  const interviews: InterviewSummary[] = [];
  if (interviewed && firstResponse) {
    interviews.push(done(0, "hr", firstResponse + DAY));
    if (app.status === "interview") {
      interviews.push({
        id: interviewId(1),
        type: n % 2 ? "technical" : "system_design",
        format: "video",
        scheduledAt: ahead.toISOString(),
        interviewer: interviewer(1),
        status: "scheduled",
        notes: { before: pick(BEFORE[(n + 1) % BEFORE.length]), after: "" },
        formattedNotes: {},
      });
    }
    if (app.status === "offer") {
      interviews.push(done(1, "technical", firstResponse + 4 * DAY));
      interviews.push(done(2, "behavioral", firstResponse + 7 * DAY));
    }
  }

  const notes = NOTES[app.status];
  return {
    history,
    interviews,
    notes: pick(notes[n % notes.length]),
    firstResponseAt: firstResponse ? at(firstResponse) : null,
    createdAt: at(created),
  };
}
