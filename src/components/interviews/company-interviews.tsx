import { NotebookPen } from "lucide-react";
import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";

import { cn } from "@/lib/utils";
import { getUserClock } from "@/server/account/clock";
import type { InterviewPrep } from "@/server/interviews/queries";

/**
 * The company's other interviews, latest first (screen 16): when, what it
 * was for and whether it happened. Each opens its log, or its prep while it
 * is still ahead.
 */
export async function CompanyInterviews({
  interview,
}: {
  interview: InterviewPrep;
}) {
  const [t, tType, format, { timeZone }] = await Promise.all([
    getTranslations("interviews.log.history"),
    getTranslations("enums.interviewType"),
    getFormatter(),
    getUserClock(),
  ]);
  const { company } = interview.application;
  const items = interview.companyInterviews;
  const now = new Date();

  const stateOf = (item: (typeof items)[number]) => {
    if (item.status === "done") {
      return { label: t("done"), className: "text-status-offer" };
    }
    if (item.status === "cancelled") {
      return { label: t("cancelled"), className: "text-muted-foreground" };
    }
    const ahead = !item.scheduledAt || new Date(item.scheduledAt) > now;
    return ahead
      ? { label: t("scheduled"), className: "text-status-interview" }
      : { label: t("notLogged"), className: "text-destructive" };
  };

  return (
    <section className="grid gap-3 p-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-medium">
          {t("title", { company: company.name })}
        </h2>
        {interview.companyInterviewsTotal > items.length && (
          <Link
            href={`/companies/${company.id}`}
            className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            {t("viewAll", { count: interview.companyInterviewsTotal })}
          </Link>
        )}
      </div>

      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t("empty", { company: company.name })}
        </p>
      ) : (
        <ul className="grid divide-y rounded-lg border">
          {items.map((item) => {
            const at = item.scheduledAt ? new Date(item.scheduledAt) : null;
            const state = stateOf(item);
            // Same rule as its state: no date counts as still ahead.
            const ahead =
              item.status === "scheduled" && (at === null || at > now);
            return (
              <li key={item.id}>
                <Link
                  href={`/interviews/${item.id}/${ahead ? "prep" : "log"}`}
                  className="flex items-center gap-3 px-3 py-2.5 outline-none hover:bg-foreground/[0.03] focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset"
                >
                  <span className="grid w-10 shrink-0 justify-items-center rounded-lg border py-1 leading-none">
                    {at ? (
                      <>
                        <span className="font-mono text-2xs text-muted-foreground uppercase">
                          {format.dateTime(at, { month: "short", timeZone })}
                        </span>
                        <span className="font-mono text-base font-medium tabular-nums">
                          {format.dateTime(at, { day: "numeric", timeZone })}
                        </span>
                      </>
                    ) : (
                      <span className="font-mono text-base text-muted-foreground">
                        <span aria-hidden>—</span>
                        <span className="sr-only">{t("noDate")}</span>
                      </span>
                    )}
                  </span>
                  <span className="grid min-w-0 flex-1 gap-0.5">
                    <span
                      className={cn(
                        "truncate text-sm font-medium",
                        item.status === "cancelled" &&
                          "text-muted-foreground line-through",
                      )}
                    >
                      {item.type ? tType(item.type) : t("untyped")}
                    </span>
                    <span className="truncate text-xs text-muted-foreground">
                      {item.application.roleTitle}
                      {at &&
                        ` · ${format.dateTime(at, { year: "numeric", hour: "2-digit", minute: "2-digit", timeZone })}`}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2 text-xs">
                    {item.logged && (
                      <span
                        className="inline-flex items-center gap-1 text-muted-foreground"
                        title={t("logged")}
                      >
                        <NotebookPen className="size-3.5" aria-hidden />
                        <span className="sr-only sm:not-sr-only">
                          {t("logged")}
                        </span>
                      </span>
                    )}
                    {/* Plain colored text, never a chip. */}
                    <span className={cn("font-medium", state.className)}>
                      {state.label}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
