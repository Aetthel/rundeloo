import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { ChangePassword } from "@/components/settings/change-password";
import { DeleteAccount } from "@/components/settings/delete-account";
import { Preferences } from "@/components/settings/preferences";
import { ProfileForm } from "@/components/settings/profile-form";
import {
  SettingsRow,
  SettingsSection,
} from "@/components/settings/settings-section";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getProfileSettings, getShellUser } from "@/server/account/queries";
import { signOut } from "@/server/auth/actions";

const columns = "grid max-w-5xl items-start gap-4 lg:grid-cols-2";

/** Screen 19. The header renders at once; the user's data streams in. */
export default async function SettingsPage() {
  const [t, tNav, tStates] = await Promise.all([
    getTranslations("settings"),
    getTranslations("nav"),
    getTranslations("states"),
  ]);

  return (
    <>
      <PageHeader
        title={tNav("items.settings")}
        description={t("description")}
      />
      <Suspense fallback={<SettingsSkeleton label={tStates("loading")} />}>
        <Settings />
      </Suspense>
    </>
  );
}

async function Settings() {
  const [t, tShell, user, profile] = await Promise.all([
    getTranslations("settings"),
    getTranslations("shell"),
    getShellUser(),
    getProfileSettings(),
  ]);

  return (
    <div className={columns}>
      <div className="grid divide-y rounded-xl border surface">
        <SettingsSection title={t("profile.title")} body={t("profile.body")}>
          <ProfileForm profile={profile} />
        </SettingsSection>
        <div className="p-5 sm:p-6">
          <SettingsRow
            title={t("plan.title")}
            action={
              <Button asChild variant="outline" className="pointer-coarse:h-11">
                <Link href="/settings/billing">{t("plan.see")}</Link>
              </Button>
            }
          >
            {t(user.isPro ? "plan.pro" : "plan.free")}
          </SettingsRow>
        </div>
      </div>
      <div className="grid divide-y rounded-xl border surface">
        <SettingsSection
          title={t("preferences.title")}
          body={t("preferences.body")}
        >
          <Preferences timeZone={profile.timeZone} />
        </SettingsSection>
        <SettingsSection title={t("account.title")}>
          <SettingsRow title={t("account.email")}>{user.email}</SettingsRow>
          <ChangePassword />
          <SettingsRow
            title={t("account.session")}
            action={
              <form action={signOut}>
                <Button
                  type="submit"
                  variant="outline"
                  className="pointer-coarse:h-11"
                >
                  {tShell("signOut")}
                </Button>
              </form>
            }
          >
            {t("account.sessionBody")}
          </SettingsRow>
          <DeleteAccount />
        </SettingsSection>
      </div>
    </div>
  );
}

function SettingsSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-busy className={columns}>
      <span className="sr-only">{label}</span>
      <Skeleton className="h-128 rounded-xl" />
      <Skeleton className="h-128 rounded-xl" />
    </div>
  );
}
