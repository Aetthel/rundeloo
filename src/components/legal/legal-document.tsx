import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import { Fragment, type ReactNode } from "react";

import { AuthLogo } from "@/components/auth/auth-logo";

/** The two legal documents and the date of their current version. */
export type LegalDoc = "privacy" | "terms";
export const LEGAL_UPDATED = new Date("2026-12-19T12:00:00Z");
export const CONTACT_EMAIL = "Alexcbstudio@gmail.com";

type Section = { title: string; paragraphs?: string[]; items?: string[] };

// Full-opacity focus outline: the base ring at 50 % stays under 3:1.
const linkClass =
  "rounded-sm font-medium underline underline-offset-4 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/** Turns the {email}, {privacy} and {aepd} placeholders of the legal texts into links. */
function withLinks(text: string, privacyLabel: string): ReactNode {
  return text.split(/(\{email\}|\{privacy\}|\{aepd\})/).map((part, index) => {
    if (part === "{email}") {
      return (
        <a key={index} href={`mailto:${CONTACT_EMAIL}`} className={linkClass}>
          {CONTACT_EMAIL}
        </a>
      );
    }
    if (part === "{privacy}") {
      return (
        <Link key={index} href="/privacy" className={linkClass}>
          {privacyLabel.toLowerCase()}
        </Link>
      );
    }
    if (part === "{aepd}") {
      return (
        <a key={index} href="https://www.aepd.es" className={linkClass}>
          aepd.es
        </a>
      );
    }
    return <Fragment key={index}>{part}</Fragment>;
  });
}

/** `/privacy` and `/terms`: a readable text page, public, in both languages. */
export async function LegalDocument({ doc }: { doc: LegalDoc }) {
  const [t, format] = await Promise.all([
    getTranslations("legal"),
    getFormatter(),
  ]);
  // Arrays of sections: read raw, they have no ICU placeholders of their own.
  const sections = t.raw(`${doc}.sections`) as Section[];
  const privacyLabel = t("privacyLink");
  const link = (text: string) => withLinks(text, privacyLabel);
  const other: LegalDoc = doc === "privacy" ? "terms" : "privacy";

  return (
    <main className="min-h-svh bg-sidebar px-4 py-10 sm:py-16">
      <article className="mx-auto grid max-w-2xl gap-8 rounded-xl border surface p-6 sm:p-10">
        <header className="grid gap-6">
          <AuthLogo className="mx-0 w-fit" label={t("home")} />
          <div className="grid gap-2">
            <h1 className="text-3xl font-semibold tracking-tight">
              {t(`${doc}.title`)}
            </h1>
            <p className="font-mono text-xs text-muted-foreground">
              {t("lastUpdated", {
                date: format.dateTime(LEGAL_UPDATED, { dateStyle: "long" }),
              })}
            </p>
          </div>
          <p className="leading-7">{link(t.raw(`${doc}.intro`) as string)}</p>
        </header>

        {sections.map((section) => (
          <section key={section.title} className="grid gap-3">
            <h2 className="text-lg font-semibold">{section.title}</h2>
            {section.items && (
              <ul className="grid list-disc gap-2 pl-5 leading-7 marker:text-muted-foreground">
                {section.items.map((item) => (
                  <li key={item}>{link(item)}</li>
                ))}
              </ul>
            )}
            {section.paragraphs?.map((paragraph) => (
              <p key={paragraph} className="leading-7">
                {link(paragraph)}
              </p>
            ))}
          </section>
        ))}

        <footer className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t pt-6 text-sm text-muted-foreground">
          <p>{link(t.raw("contact") as string)}</p>
          <Link href={`/${other}`} className={linkClass}>
            {t(other === "privacy" ? "privacyLink" : "termsLink")}
          </Link>
        </footer>
      </article>
    </main>
  );
}
