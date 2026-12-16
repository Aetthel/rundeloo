import { Lock } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";

/** Locked teaser: practising with AI is a Pro feature, not built yet. */
export function PracticeWithAi() {
  const t = useTranslations("questions");
  return (
    <Button
      asChild
      variant="ghost"
      size="sm"
      className="h-9 text-locked sm:h-7 pointer-coarse:h-11"
    >
      <Link href="/settings/billing">
        <Lock aria-hidden />
        {t("practice")}
        <span className="sr-only">{t("locked")}</span>
      </Link>
    </Button>
  );
}
