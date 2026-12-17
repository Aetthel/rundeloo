import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { Plans } from "@/components/settings/plans";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";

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
            <Skeleton className="h-52 rounded-xl" />
          </div>
        }
      >
        <div className="rounded-xl border surface">
          <Plans />
        </div>
      </Suspense>
    </>
  );
}
