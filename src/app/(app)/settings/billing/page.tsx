import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { ActivationNotice } from "@/components/billing/activation-notice";
import { SubscriptionSummary } from "@/components/billing/subscription-summary";
import { Plans } from "@/components/settings/plans";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { getBillingState } from "@/server/billing/queries";

/** Screen 20: the current subscription, then what each plan includes and Pro's prices. */
export default async function BillingPage({
  searchParams,
}: PageProps<"/settings/billing">) {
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
            <Skeleton className="h-96 rounded-xl" />
          </div>
        }
      >
        <Billing searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Billing({
  searchParams,
}: Pick<PageProps<"/settings/billing">, "searchParams">) {
  const params = await searchParams;
  const one = (value: string | string[] | undefined) =>
    typeof value === "string" ? value : undefined;
  const billing = await getBillingState(one(params.preview));
  const justPaid = one(params.checkout) === "success";

  return (
    <div className="divide-y rounded-xl border surface">
      {/* First and always mounted while it applies, so its status is heard. */}
      {justPaid && <ActivationNotice active={Boolean(billing.subscription)} />}
      <SubscriptionSummary billing={billing} />
      {/* Waiting for the webhook: no second checkout meanwhile. */}
      <Plans billing={billing} checkoutPaused={justPaid} />
    </div>
  );
}
