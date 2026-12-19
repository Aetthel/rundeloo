import {
  BellRing,
  Briefcase,
  Building2,
  CalendarDays,
  ChartNoAxesColumn,
  CircleCheck,
  CircleHelp,
  Layers,
  ListChecks,
  type LucideIcon,
  MessagesSquare,
  NotebookPen,
  Route,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { ProCheckout } from "@/components/billing/pro-checkout";
import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/billing";
import { cn } from "@/lib/utils";
import { type BillingState, hasProPlan } from "@/server/billing/queries";

const FREE_FEATURES = [
  ["applications", Briefcase],
  ["companies", Building2],
  ["interviews", ListChecks],
  ["calendar", CalendarDays],
  ["notes", NotebookPen],
  ["questions", CircleHelp],
] as const;
const PRO_FEATURES = [
  ["everything", Layers],
  ["simulator", MessagesSquare],
  ["studyPath", Route],
  ["reminders", BellRing],
  ["weeklySummary", ChartNoAxesColumn],
] as const;

/**
 * Free and Pro side by side, for a `surface` container. With `billing` (screen
 * 20) each feature says what it does and Pro can be bought; without it
 * (Settings) it stays compact and links to screen 20.
 */
export async function Plans({
  billing,
  checkoutPaused = false,
}: {
  billing?: BillingState;
  checkoutPaused?: boolean;
}) {
  const [t, locale, onPro] = await Promise.all([
    getTranslations("billing"),
    getLocale(),
    billing ? Boolean(billing.subscription) : hasProPlan(),
  ]);
  // A trial, an unpaid or an ending plan is still the user's plan.

  const detailed = Boolean(billing);
  const features = (
    plan: "free" | "pro",
    list: readonly (readonly [string, LucideIcon])[],
  ) =>
    list.map(([key, icon]) => ({
      icon,
      label: t(`${plan}.features.${key}` as "free.features.notes"),
      detail: detailed
        ? t(`${plan}.details.${key}` as "free.details.notes")
        : undefined,
    }));

  let proFooter: ReactNode = null;
  if (!onPro && checkoutPaused) {
    proFooter = null;
  } else if (!onPro && billing?.prices) {
    proFooter = (
      <ProCheckout
        prices={billing.prices}
        trialEligible={billing.trialEligible}
      />
    );
  } else if (!onPro && billing) {
    proFooter = (
      <p className="mt-auto text-sm text-muted-foreground">
        {t("unavailable")}
      </p>
    );
  } else if (onPro && billing?.prices) {
    proFooter = (
      <PriceBlock
        price={formatPrice(billing.prices.monthly, locale)}
        per={t("checkout.perMonth")}
        detail={t("pro.priceDetail", {
          yearly: formatPrice(billing.prices.yearly, locale),
        })}
      />
    );
  } else if (!detailed) {
    proFooter = (
      <div className="mt-auto">
        <Button asChild variant="outline" className="pointer-coarse:h-11">
          <Link href="/settings/billing">
            <Sparkles aria-hidden />
            {t(onPro ? "manageLink" : "seePrices")}
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "grid divide-y xl:divide-x xl:divide-y-0",
        // Pro also holds the checkout: more width keeps both columns the same height.
        detailed ? "xl:grid-cols-[2fr_3fr]" : "xl:grid-cols-2",
      )}
    >
      <Plan
        title={t("free.title")}
        body={t("free.body")}
        current={!onPro && t("current")}
        features={features("free", FREE_FEATURES)}
      >
        {detailed && (
          <PriceBlock
            price={formatPrice(
              {
                amount: 0,
                currency: billing?.prices?.monthly.currency ?? "eur",
              },
              locale,
            )}
            per={t("free.forever")}
            detail={t("free.priceDetail")}
          />
        )}
      </Plan>
      <Plan
        icon={Sparkles}
        title={t("pro.title")}
        body={t("pro.body")}
        current={onPro && t("current")}
        features={features("pro", PRO_FEATURES)}
      >
        {proFooter}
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
  features: { icon: LucideIcon; label: string; detail?: string }[];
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
        {features.map(({ icon: FeatureIcon, label, detail }) => (
          <li key={label} className="flex gap-2.5">
            <FeatureIcon
              className="mt-0.5 size-4 shrink-0 text-muted-foreground"
              aria-hidden
            />
            <span className="grid content-start gap-0.5">
              <span className={detail ? "font-medium" : undefined}>
                {label}
              </span>
              {detail && (
                <span className="text-muted-foreground">{detail}</span>
              )}
            </span>
          </li>
        ))}
      </ul>
      {children}
    </section>
  );
}

function PriceBlock({
  price,
  per,
  detail,
}: {
  price: string;
  per: string;
  detail: string;
}) {
  return (
    <div className="mt-auto grid gap-0.5">
      <p className="flex items-baseline gap-1.5">
        <span className="text-2xl font-semibold tracking-tight">{price}</span>
        <span className="text-sm text-muted-foreground">{per}</span>
      </p>
      <p className="text-sm text-muted-foreground">{detail}</p>
    </div>
  );
}
