import "server-only";

import type { Locale } from "@/i18n/config";
import type { Database } from "@/types/database";

// Dev-only sample for the interview prep screen (no session, no database):
// the company's study resources and the checklist. The practice questions come
// from the real bank (src/server/questions/bank.json).

type Enums = Database["public"]["Enums"];

/** [English, Spanish] */
type Text = [string, string];

const RESOURCES: {
  title: Text;
  type: Enums["resource_type"];
  topic: Text;
  url: string;
}[] = [
  {
    title: ["Engineering blog", "Blog de ingeniería"],
    type: "article",
    topic: ["Company", "Empresa"],
    url: "https://example.com/blog",
  },
  {
    title: ["React docs: performance", "Docs de React: rendimiento"],
    type: "docs",
    topic: ["React", "React"],
    url: "https://react.dev/reference/react/memo",
  },
  {
    title: ["STAR method in 10 minutes", "El método STAR en 10 minutos"],
    type: "video",
    topic: ["Behavioral", "Conductual"],
    url: "https://example.com/star",
  },
];

export function previewResources(locale: Locale) {
  const pick = (text: Text) => (locale === "es" ? text[1] : text[0]);
  return RESOURCES.map((item, i) => ({
    id: `00000000-0000-4000-9000-${String(i + 1).padStart(12, "0")}`,
    title: pick(item.title),
    url: item.url,
    type: item.type,
    topic: pick(item.topic),
  }));
}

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
