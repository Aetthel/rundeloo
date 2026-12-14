import "server-only";

import type { Locale } from "@/i18n/config";
import type { Database } from "@/types/database";

// Dev-only sample for the interview prep screen (no session, no database):
// practice questions per type and the company's study resources.

type Enums = Database["public"]["Enums"];

/** [English, Spanish] */
type Text = [string, string];

type SampleQuestion = {
  question: Text;
  topic: Text;
  difficulty: Enums["difficulty_level"];
  hint: Text;
};

const QUESTIONS: Record<Enums["question_type"], SampleQuestion[]> = {
  behavioral: [
    {
      question: [
        "Tell me about a time you disagreed with a teammate.",
        "Cuéntame una vez que no estuviste de acuerdo con un compañero.",
      ],
      topic: ["Teamwork", "Trabajo en equipo"],
      difficulty: "easy",
      hint: [
        "Use STAR. Show how you listened and what you agreed on, not who was right.",
        "Usa STAR. Enseña cómo escuchaste y qué acordasteis, no quién tenía razón.",
      ],
    },
    {
      question: [
        "Describe a mistake you made and what you learned.",
        "Describe un error que cometiste y qué aprendiste.",
      ],
      topic: ["Growth", "Crecimiento"],
      difficulty: "medium",
      hint: [
        "Pick a real one with low stakes. Spend most of the answer on the fix and the habit it left.",
        "Elige uno real y de poco riesgo. Dedica casi toda la respuesta al arreglo y al hábito que te dejó.",
      ],
    },
    {
      question: [
        "Why do you want to work here?",
        "¿Por qué quieres trabajar aquí?",
      ],
      topic: ["Motivation", "Motivación"],
      difficulty: "easy",
      hint: [
        "Connect something specific about their product or team to what you want to learn.",
        "Une algo concreto de su producto o equipo con lo que quieres aprender.",
      ],
    },
    {
      question: [
        "Tell me about a project you are proud of.",
        "Háblame de un proyecto del que estés orgulloso.",
      ],
      topic: ["Ownership", "Responsabilidad"],
      difficulty: "medium",
      hint: [
        "Say what you owned, one hard decision and the result in numbers if you have them.",
        "Di de qué te encargaste, una decisión difícil y el resultado con cifras si las tienes.",
      ],
    },
  ],
  technical: [
    {
      question: [
        "How would you find what makes a React page re-render too often?",
        "¿Cómo encontrarías qué hace que una página de React se renderice de más?",
      ],
      topic: ["React", "React"],
      difficulty: "medium",
      hint: [
        "React DevTools profiler, unstable props (new objects, inline functions), context splits, memo where it pays.",
        "Profiler de React DevTools, props inestables (objetos nuevos, funciones inline), dividir contextos, memo donde compense.",
      ],
    },
    {
      question: [
        "What is the difference between a Promise and async/await?",
        "¿Qué diferencia hay entre una Promise y async/await?",
      ],
      topic: ["JavaScript", "JavaScript"],
      difficulty: "easy",
      hint: [
        "Same mechanism: async/await is syntax over promises. Mention error handling with try/catch and running in parallel.",
        "Es el mismo mecanismo: async/await es sintaxis sobre promesas. Menciona el manejo de errores con try/catch y ejecutar en paralelo.",
      ],
    },
    {
      question: [
        "How do you test a component that fetches data?",
        "¿Cómo pruebas un componente que pide datos?",
      ],
      topic: ["Testing", "Testing"],
      difficulty: "medium",
      hint: [
        "Mock the network, not the component. Test the loading, error and success states as the user sees them.",
        "Simula la red, no el componente. Prueba los estados de carga, error y éxito tal como los ve el usuario.",
      ],
    },
    {
      question: [
        "Explain how CSS specificity works.",
        "Explica cómo funciona la especificidad en CSS.",
      ],
      topic: ["CSS", "CSS"],
      difficulty: "easy",
      hint: [
        "Inline, ids, classes and attributes, elements. Ties go to the last rule. Layers and :where() change the game.",
        "Inline, ids, clases y atributos, elementos. En empate gana la última regla. Las capas y :where() lo cambian.",
      ],
    },
    {
      question: [
        "How would you make a slow list of 10,000 rows fast?",
        "¿Cómo harías rápida una lista lenta de 10.000 filas?",
      ],
      topic: ["Performance", "Rendimiento"],
      difficulty: "hard",
      hint: [
        "Measure first. Then pagination or virtualization, stable keys and moving filtering off the main render.",
        "Primero mide. Después paginación o virtualización, keys estables y sacar el filtrado del render principal.",
      ],
    },
  ],
  system_design: [
    {
      question: ["Design a URL shortener.", "Diseña un acortador de URLs."],
      topic: ["Storage", "Almacenamiento"],
      difficulty: "medium",
      hint: [
        "Start with requirements and scale. Key generation, a read-heavy cache and what happens on collisions.",
        "Empieza por requisitos y escala. Generación de claves, caché para muchas lecturas y qué pasa en una colisión.",
      ],
    },
    {
      question: [
        "How would you design a notifications system?",
        "¿Cómo diseñarías un sistema de notificaciones?",
      ],
      topic: ["Queues", "Colas"],
      difficulty: "hard",
      hint: [
        "A queue between producers and senders, retries with backoff, user preferences and idempotency.",
        "Una cola entre productores y envíos, reintentos con backoff, preferencias del usuario e idempotencia.",
      ],
    },
    {
      question: [
        "Design the backend of a job board search.",
        "Diseña el backend de la búsqueda de un portal de empleo.",
      ],
      topic: ["Search", "Búsqueda"],
      difficulty: "medium",
      hint: [
        "An index separate from the main database, filters as facets, and how new jobs reach the index.",
        "Un índice aparte de la base de datos principal, filtros como facetas y cómo llegan las ofertas nuevas al índice.",
      ],
    },
  ],
};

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

export function previewQuestions(type: Enums["question_type"], locale: Locale) {
  const pick = (text: Text) => (locale === "es" ? text[1] : text[0]);
  return QUESTIONS[type].map((item, i) => ({
    id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
    question: pick(item.question),
    topic: pick(item.topic),
    difficulty: item.difficulty,
    answerHint: pick(item.hint),
  }));
}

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
