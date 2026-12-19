import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { LegalDocument } from "@/components/legal/legal-document";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("legal");
  return { title: `${t("privacy.title")} · Rundeloo` };
}

/** Privacy page, public, linked from sign-up and sign-in. */
export default function PrivacyPage() {
  return <LegalDocument doc="privacy" />;
}
