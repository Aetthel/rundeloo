import {
  BellRing,
  CalendarClock,
  CircleCheck,
  Handshake,
  NotebookPen,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";

import { CompanyLogo } from "@/components/companies/company-logo";
import { Button } from "@/components/ui/button";
import type { AttentionItem, Clock, InterviewOf } from "@/lib/dashboard";
import { cn } from "@/lib/utils";

/** Attention rows before "+N more". */
const ATTENTION = 4;
const DAY = 86_400_000;

/** "Technical" → "technical" inside a sentence; acronyms ("HR") stay. */
const inSentence = (label: string) =>
  label === label.toUpperCase()
    ? label
    : label.charAt(0).toLocaleLowerCase() + label.slice(1);

/**
 * "Up next" (screen 07): the next interview with its prep, then the short
 * list of things that wait on the user, each with the action it needs.
 */
export async function UpNext({
  next,
  attention,
  clock,
}: {
  next: InterviewOf | undefined;
  attention: AttentionItem[];
  clock: Clock;
}) {
  const [t, tType, tFormat, format] = await Promise.all([
    getTranslations("dashboard"),
    getTranslations("enums.interviewType"),
    getTranslations("enums.interviewFormat"),
    getFormatter(),
  ]);
  const { now, timeZone } = clock;
  const typeLabel = (type: InterviewOf["interview"]["type"]) =>
    type ? tType(type) : null;

  return (
    <section
      aria-labelledby="up-next-title"
      className="grid content-start overflow-hidden rounded-xl border surface"
    >
      <div className="grid gap-4 p-5">
        <h2 id="up-next-title" className="text-sm font-medium">
          {t("upNext.title")}
        </h2>

        {next ? (
          <NextInterview
            next={next}
            label={
              typeLabel(next.interview.type)
                ? t("upNext.interviewLabel", {
                    type: typeLabel(next.interview.type) as string,
                  })
                : t("upNext.interviewDefault")
            }
            when={format.dateTime(new Date(next.interview.scheduledAt), {
              weekday: "long",
              day: "numeric",
              month: "long",
              hour: "2-digit",
              minute: "2-digit",
              timeZone,
            })}
            countdown={format.relativeTime(
              new Date(next.interview.scheduledAt),
              now,
            )}
            details={[
              next.interview.format && tFormat(next.interview.format),
              next.interview.interviewer &&
                t("upNext.with", { name: next.interview.interviewer }),
            ]
              .filter(Boolean)
              .join(" · ")}
            prepText={
              next.interview.prep.total > 0
                ? t("upNext.prepProgress", {
                    done:
                      next.interview.prep.total - next.interview.prep.pending,
                    total: next.interview.prep.total,
                  })
                : t("upNext.prepNone")
            }
            prepareText={t("upNext.prepare")}
          />
        ) : (
          <p className="text-sm text-muted-foreground">{t("upNext.none")}</p>
        )}
      </div>

      <div className="grid gap-1 border-t p-5 pt-4">
        <div className="mb-2 flex items-center gap-2">
          <h2 className="text-sm font-medium">{t("attention.title")}</h2>
          {attention.length > 0 && (
            <span className="rounded-full bg-foreground px-1.5 font-mono text-2xs leading-4 font-medium text-background tabular-nums">
              {attention.length}
            </span>
          )}
        </div>

        {attention.length === 0 ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <CircleCheck className="size-4 text-status-offer" aria-hidden />
            {t("attention.empty")}
          </p>
        ) : (
          <ul className="-mx-2 grid">
            {attention.slice(0, ATTENTION).map((item) => {
              const row = describe(item);
              return (
                <li key={row.key}>
                  <Link
                    href={row.href}
                    className="group flex items-center gap-3 rounded-lg px-2 py-2 outline-none hover:bg-foreground/[0.04] focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span
                      className={cn(
                        "flex size-8 shrink-0 items-center justify-center rounded-lg",
                        row.tone,
                      )}
                    >
                      <row.icon className="size-4" aria-hidden />
                    </span>
                    <span className="grid min-w-0 flex-1">
                      <span className="truncate text-sm">{row.text}</span>
                      {row.detail && (
                        <span className="truncate text-xs text-muted-foreground">
                          {row.detail}
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 rounded-md border px-2 py-1 text-xs font-medium transition-colors group-hover:bg-foreground group-hover:text-background">
                      {row.cta}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        {attention.length > ATTENTION && (
          <Link
            href="/applications?view=table"
            className="mt-1 text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            {t("attention.more", { count: attention.length - ATTENTION })}
          </Link>
        )}
      </div>
    </section>
  );

  function describe(item: AttentionItem): {
    key: string;
    href: string;
    icon: LucideIcon;
    tone: string;
    text: string;
    detail: string | null;
    cta: string;
  } {
    const dayName = (day: string) =>
      format.dateTime(new Date(`${day}T12:00:00Z`), {
        weekday: "long",
        day: "numeric",
        month: "short",
        timeZone: "UTC",
      });
    switch (item.kind) {
      case "offer":
        return {
          key: `offer-${item.app.id}`,
          href: `/applications/${item.app.id}`,
          icon: Handshake,
          tone: "bg-status-offer-subtle text-status-offer",
          text: t("attention.offer", { company: item.app.company.name }),
          detail: item.app.roleTitle,
          cta: t("attention.offerCta"),
        };
      case "logInterview": {
        const type = typeLabel(item.item.interview.type);
        return {
          key: `log-${item.item.interview.id}`,
          href: `/applications/${item.item.app.id}/interviews`,
          icon: NotebookPen,
          tone: "bg-status-interview-subtle text-status-interview",
          text: type
            ? t("attention.logInterview", {
                type: inSentence(type),
                company: item.item.app.company.name,
              })
            : t("attention.logInterviewGeneric", {
                company: item.item.app.company.name,
              }),
          detail: format.dateTime(new Date(item.item.interview.scheduledAt), {
            weekday: "long",
            day: "numeric",
            month: "short",
            timeZone,
          }),
          cta: t("attention.logInterviewCta"),
        };
      }
      case "followUp":
        return {
          key: `follow-${item.app.id}`,
          href: `/applications/${item.app.id}`,
          icon: BellRing,
          tone: "bg-status-applied-subtle text-status-applied",
          text: t("attention.followUp", { company: item.app.company.name }),
          detail: t("attention.followUpDetail", {
            days: Math.round(
              (now.getTime() -
                new Date(`${item.app.appliedAt}T12:00:00Z`).getTime()) /
                DAY,
            ),
          }),
          cta: t("attention.followUpCta"),
        };
      case "deadline":
        return {
          key: `deadline-${item.app.id}`,
          href: `/applications/${item.app.id}`,
          icon: CalendarClock,
          tone: "bg-deadline-subtle text-deadline",
          text: t("attention.deadline", { company: item.app.company.name }),
          detail: dayName(item.day),
          cta: t("attention.deadlineCta"),
        };
    }
  }
}

function NextInterview({
  next,
  label,
  when,
  countdown,
  details,
  prepText,
  prepareText,
}: {
  next: InterviewOf;
  label: string;
  when: string;
  countdown: string;
  details: string;
  prepText: string;
  prepareText: string;
}) {
  const { pending, total } = next.interview.prep;
  const done = total > 0 ? (total - pending) / total : 0;

  return (
    <div className="grid gap-4 rounded-lg border p-4">
      <div className="flex items-start gap-3">
        <CompanyLogo
          name={next.app.company.name}
          logo={next.app.company.logo}
          size="sm"
        />
        <div className="grid min-w-0 flex-1 gap-0.5">
          <span className="font-mono text-2xs tracking-wide text-status-interview uppercase">
            {label}
          </span>
          <span className="truncate font-medium">
            {next.app.company.name}
            <span className="font-normal text-muted-foreground">
              {" · "}
              {next.app.roleTitle}
            </span>
          </span>
          <span className="truncate text-sm text-muted-foreground first-letter:uppercase">
            {when}
          </span>
          {details && (
            <span className="truncate text-sm text-muted-foreground">
              {details}
            </span>
          )}
        </div>
        {/* Phones get the countdown from the greeting instead. */}
        <span className="hidden shrink-0 text-right text-xl font-semibold tracking-tight first-letter:uppercase sm:block">
          {countdown}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="grid min-w-48 flex-1 gap-1.5">
          <div
            className="h-1.5 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-label={prepText}
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={total - pending}
          >
            <div
              className="h-full rounded-full bg-status-interview"
              style={{ width: `${done * 100}%` }}
            />
          </div>
          <span className="text-xs text-muted-foreground">{prepText}</span>
        </div>
        <Button asChild size="sm">
          <Link href={`/applications/${next.app.id}/interviews`}>
            {prepareText}
          </Link>
        </Button>
      </div>
    </div>
  );
}
