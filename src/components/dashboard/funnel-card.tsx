import { getTranslations } from "next-intl/server";

import { DashboardCard } from "@/components/dashboard/dashboard-card";
import type { Conversion } from "@/lib/dashboard";
import { cn } from "@/lib/utils";

const STAGES = [
  { key: "sent", bar: "bg-status-applied" },
  { key: "answered", bar: "bg-status-saved" },
  { key: "interviewed", bar: "bg-status-interview" },
  { key: "offers", bar: "bg-status-offer" },
] as const;

/**
 * Funnel (screen 07): sent applications and how many of them got an answer,
 * an interview and an offer, so the user sees where the search loses them.
 */
export async function FunnelCard({ counts }: { counts: Conversion["counts"] }) {
  const t = await getTranslations("dashboard.funnel");
  const sent = counts.sent;

  return (
    <DashboardCard id="funnel-title" title={t("title")} aside={t("aside")}>
      <ul className="flex flex-1 flex-col justify-center gap-4 px-5 py-5">
        {STAGES.map(({ key, bar }) => {
          const count = counts[key];
          const share = sent > 0 ? count / sent : 0;
          return (
            <li
              key={key}
              className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)_auto] items-center gap-3"
            >
              <span className="truncate text-sm text-muted-foreground">
                {t(key)}
              </span>
              <span className="h-2.5 overflow-hidden rounded-full bg-muted">
                <span
                  className={cn("block h-full rounded-full", bar)}
                  style={{ width: `${share * 100}%` }}
                />
              </span>
              <span className="w-16 text-right font-mono text-sm tabular-nums">
                {count}
                {key !== "sent" && sent > 0 && (
                  <span className="ml-1.5 text-xs text-muted-foreground">
                    {Math.round(share * 100)}%
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </DashboardCard>
  );
}
