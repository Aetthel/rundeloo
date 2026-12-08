"use client";

import { useFormatter, useTranslations } from "next-intl";

import type { LinkLevel, NoteLinks } from "@/lib/notes";
import type { LinkOptions } from "@/server/notes/queries";

export type LinkTarget = {
  level: LinkLevel;
  id: string;
  /** What the chip and the picker say. */
  label: string;
  /** Second line in the picker: the company of an application… */
  detail?: string;
  logo?: { name: string; logo: string | null };
};

/**
 * Turns link ids into what people read: the company's name, the role, the
 * interview's type and date. Unknown ids (a row deleted meanwhile) are
 * skipped.
 */
export function useLinkLabels(options: LinkOptions) {
  const tType = useTranslations("enums.interviewType");
  const tInterview = useTranslations("interviews");
  const format = useFormatter();

  const company = (id: string): LinkTarget | null => {
    const item = options.companies.find((c) => c.id === id);
    return item
      ? {
          level: "company",
          id,
          label: item.name,
          logo: { name: item.name, logo: item.logo },
        }
      : null;
  };

  const application = (id: string): LinkTarget | null => {
    const item = options.applications.find((a) => a.id === id);
    if (!item) return null;
    const owner = options.companies.find((c) => c.id === item.companyId);
    return {
      level: "application",
      id,
      label: item.roleTitle,
      detail: owner?.name,
      logo: owner && { name: owner.name, logo: owner.logo },
    };
  };

  const interview = (id: string): LinkTarget | null => {
    const item = options.interviews.find((i) => i.id === id);
    if (!item) return null;
    const app = application(item.applicationId);
    const when =
      item.scheduledAt &&
      format.dateTime(new Date(item.scheduledAt), {
        day: "numeric",
        month: "short",
      });
    return {
      level: "interview",
      id,
      label: [item.type ? tType(item.type) : tInterview("untyped"), when]
        .filter(Boolean)
        .join(" · "),
      detail: app
        ? [app.detail, app.label].filter(Boolean).join(" · ")
        : undefined,
      logo: app?.logo,
    };
  };

  /** Chips of a note, company first. */
  const chipsOf = (links: NoteLinks): LinkTarget[] =>
    [
      links.companyId && company(links.companyId),
      links.applicationId && application(links.applicationId),
      links.interviewId && interview(links.interviewId),
    ].filter((item): item is LinkTarget => Boolean(item));

  /** One line for the list: the most precise link. */
  const contextOf = (links: NoteLinks): LinkTarget | null => {
    const app = links.applicationId ? application(links.applicationId) : null;
    if (links.interviewId) {
      const item = interview(links.interviewId);
      if (item) {
        return {
          ...item,
          label: [app?.detail, item.label].filter(Boolean).join(" · "),
        };
      }
    }
    if (app) {
      return {
        ...app,
        label: [app.detail, app.label].filter(Boolean).join(" · "),
      };
    }
    return links.companyId ? company(links.companyId) : null;
  };

  /** Everything a note can be linked to, for the picker. */
  const all = (): LinkTarget[] => [
    ...options.companies.flatMap((c) => company(c.id) ?? []),
    ...options.applications.flatMap((a) => application(a.id) ?? []),
    ...options.interviews
      .filter((i) => i.status !== "cancelled")
      .flatMap((i) => interview(i.id) ?? []),
  ];

  return { chipsOf, contextOf, all };
}
