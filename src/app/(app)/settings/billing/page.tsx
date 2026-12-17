import { Check } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { type ReactNode, Suspense } from "react";

import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getShellUser } from "@/server/account/queries";

const FREE_FEATURES = [
  "applications",
  "interviews",
  "calendar",
  "notes",
  "questions",
] as const;
const PRO_FEATURES = [
  "simulator",
  "studyPath",
  "reminders",
  "weeklySummary",
] as const;

/** Screen 20. Compares the plans; paying arrives with Stripe (roadmap, task 11). */
export default async function BillingPage() {
  const [t, tNav, tStates] = await Promise.all([
    getTranslations("billing"),
    getTranslations("nav"),
    getTranslations("states"),
  ]);

  return (
    <>
      <PageHeader
        title={tNav("items.billing")}
        description={t("description")}
      />
      <Suspense
        fallback={
          <div role="status" aria-busy>
            <span className="sr-only">{tStates("loading")}</span>
            <Skeleton className="h-96 max-w-4xl rounded-xl" />
          </div>
        }
      >
        <Plans />
      </Suspense>
    </>
  );
}

async function Plans() {
  const [t, { isPro }] = await Promise.all([
    getTranslations("billing"),
    getShellUser(),
  ]);
  const current = (
    <p className="text-sm text-muted-foreground">{t("current")}</p>
  );

  return (
    <div className="grid max-w-4xl divide-y rounded-xl border surface md:grid-cols-2 md:divide-x md:divide-y-0">
      <Plan
        title={t("free.title")}
        body={t("free.body")}
        features={FREE_FEATURES.map((key) => t(`free.features.${key}`))}
        footer={!isPro && current}
      />
      <Plan
        title={t("pro.title")}
        body={t("pro.body")}
        features={PRO_FEATURES.map((key) => t(`pro.features.${key}`))}
        footer={
          isPro ? (
            current
          ) : (
            <>
              <Button disabled className="w-full">
                {t("upgrade")}
              </Button>
              <p className="text-sm text-muted-foreground">{t("notYet")}</p>
            </>
          )
        }
      />
    </div>
  );
}

function Plan({
  title,
  body,
  features,
  footer,
}: {
  title: string;
  body: string;
  features: string[];
  footer: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-6 p-6">
      <div className="grid gap-1">
        <h2 className="text-lg font-medium">{title}</h2>
        <p className="text-sm text-muted-foreground">{body}</p>
      </div>
      <ul className="grid gap-3 text-sm">
        {features.map((feature) => (
          <li key={feature} className="flex gap-2.5">
            <Check
              className="mt-0.5 size-4 shrink-0 text-muted-foreground"
              aria-hidden
            />
            {feature}
          </li>
        ))}
      </ul>
      {footer && <div className="mt-auto grid gap-2">{footer}</div>}
    </section>
  );
}
