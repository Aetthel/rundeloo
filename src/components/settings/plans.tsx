import {
  BellRing,
  Briefcase,
  Building2,
  CalendarDays,
  ChartNoAxesColumn,
  CircleCheck,
  CircleHelp,
  ListChecks,
  type LucideIcon,
  MessagesSquare,
  NotebookPen,
  Route,
  Sparkles,
} from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { getShellUser } from "@/server/account/queries";

const FREE_FEATURES = [
  ["applications", Briefcase],
  ["companies", Building2],
  ["interviews", ListChecks],
  ["calendar", CalendarDays],
  ["notes", NotebookPen],
  ["questions", CircleHelp],
] as const;
const PRO_FEATURES = [
  ["simulator", MessagesSquare],
  ["studyPath", Route],
  ["reminders", BellRing],
  ["weeklySummary", ChartNoAxesColumn],
] as const;

/** Free and Pro side by side, for a `surface` container. Paying arrives with Stripe (roadmap, task 11). */
export async function Plans() {
  const [t, { isPro }] = await Promise.all([
    getTranslations("billing"),
    getShellUser(),
  ]);

  return (
    <div className="grid divide-y xl:grid-cols-2 xl:divide-x xl:divide-y-0">
      <Plan
        title={t("free.title")}
        body={t("free.body")}
        current={!isPro && t("current")}
        features={FREE_FEATURES.map(([key, icon]) => ({
          icon,
          label: t(`free.features.${key}`),
        }))}
      />
      <Plan
        icon={Sparkles}
        title={t("pro.title")}
        body={t("pro.body")}
        current={isPro && t("current")}
        features={PRO_FEATURES.map(([key, icon]) => ({
          icon,
          label: t(`pro.features.${key}`),
        }))}
      >
        {!isPro && (
          <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-2">
            <Button disabled className="pointer-coarse:h-11">
              <Sparkles aria-hidden />
              {t("upgrade")}
            </Button>
            <p className="text-sm text-muted-foreground">{t("notYet")}</p>
          </div>
        )}
      </Plan>
    </div>
  );
}

function Plan({
  icon: Icon,
  title,
  body,
  current,
  features,
  children,
}: {
  icon?: LucideIcon;
  title: string;
  body: string;
  current: string | false;
  features: { icon: LucideIcon; label: string }[];
  children?: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4 p-4">
      <div className="grid gap-0.5">
        <div className="flex items-center justify-between gap-4">
          <h2 className="flex items-center gap-2 font-medium">
            {Icon && <Icon className="size-4" aria-hidden />}
            {title}
          </h2>
          {current && (
            <p className="flex items-center gap-1.5 text-sm text-status-offer">
              <CircleCheck className="size-4" aria-hidden />
              {current}
            </p>
          )}
        </div>
        <p className="text-sm text-muted-foreground">{body}</p>
      </div>
      <ul className="grid gap-x-4 gap-y-3 text-sm sm:grid-cols-2">
        {features.map(({ icon: FeatureIcon, label }) => (
          <li key={label} className="flex gap-2.5">
            <FeatureIcon
              className="mt-0.5 size-4 shrink-0 text-muted-foreground"
              aria-hidden
            />
            {label}
          </li>
        ))}
      </ul>
      {children}
    </section>
  );
}
