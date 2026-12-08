import { ArrowDownRight, ArrowRight, ArrowUpRight } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";

import {
  METRICS,
  type MetricKey,
  type Rate,
  TREND_DAYS,
} from "@/lib/dashboard";
import { cn } from "@/lib/utils";

type Trend = Rate & { delta: number | null };

/**
 * How the search converts (screen 07): four rates from real data, each with
 * the share behind it and how many points it moved since a month ago.
 */
export async function MetricRow({
  trends,
}: {
  trends: Record<MetricKey, Trend>;
}) {
  const [t, format] = await Promise.all([
    getTranslations("dashboard.metrics"),
    getFormatter(),
  ]);

  return (
    <section aria-labelledby="metrics-title" className="grid gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 px-1">
        <h2 id="metrics-title" className="text-sm font-medium">
          {t("title")}
        </h2>
        <p className="text-xs text-muted-foreground">
          {t("since", { days: TREND_DAYS })}
        </p>
      </div>
      <dl className="grid grid-cols-2 overflow-hidden rounded-xl border surface lg:grid-cols-4">
        {METRICS.map((key, index) => {
          const metric = trends[key];
          return (
            <div
              key={key}
              className={cn(
                "grid min-w-0 content-start gap-1 px-5 py-4",
                index % 2 === 1 && "border-l",
                index < 2 && "border-b lg:border-b-0",
                index === 2 && "lg:border-l",
              )}
            >
              <dt className="truncate text-xs text-muted-foreground">
                {t(`${key}.label`)}
              </dt>
              <dd className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                <span className="font-mono text-3xl font-medium tracking-tight tabular-nums">
                  {metric.value === null
                    ? "—"
                    : format.number(metric.value, {
                        style: "percent",
                        maximumFractionDigits: 0,
                      })}
                </span>
                {metric.delta !== null ? (
                  <Delta points={metric.delta} />
                ) : (
                  metric.value !== null && (
                    <span className="rounded-md bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
                      {t("noTrend")}
                    </span>
                  )
                )}
              </dd>
              <dd className="text-xs text-pretty text-muted-foreground">
                {metric.value === null
                  ? t("noData")
                  : t(`${key}.detail`, {
                      part: metric.part,
                      whole: metric.whole,
                    })}
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );

  function Delta({ points }: { points: number }) {
    const Icon =
      points > 0 ? ArrowUpRight : points < 0 ? ArrowDownRight : ArrowRight;
    return (
      <span
        className={cn(
          "inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-mono text-xs font-medium tabular-nums",
          points > 0 && "bg-status-offer-subtle text-status-offer",
          points < 0 && "bg-destructive/10 text-destructive",
          points === 0 && "bg-muted text-muted-foreground",
        )}
      >
        <Icon className="size-3" aria-hidden />
        {t("delta", {
          points: Math.abs(points),
          sign: points > 0 ? "up" : points < 0 ? "down" : "flat",
        })}
      </span>
    );
  }
}
