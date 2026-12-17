import { LogOut, Sparkles } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { ChangePassword } from "@/components/settings/change-password";
import { DeleteAccount } from "@/components/settings/delete-account";
import { Preferences } from "@/components/settings/preferences";
import { ProfileForm } from "@/components/settings/profile-form";
import { SettingsRow } from "@/components/settings/settings-section";
import { PageHeader } from "@/components/shared/page-header";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { initials } from "@/lib/initials";
import { getProfileSettings, getShellUser } from "@/server/account/queries";
import { signOut } from "@/server/auth/actions";

/** Screen 19: one container, so nothing is left half empty. */
export default async function SettingsPage() {
  const [tNav, tStates] = await Promise.all([
    getTranslations("nav"),
    getTranslations("states"),
  ]);

  return (
    <>
      <PageHeader title={tNav("items.settings")} />
      <Suspense
        fallback={
          <div role="status" aria-busy>
            <span className="sr-only">{tStates("loading")}</span>
            <Skeleton className="h-112 rounded-xl" />
          </div>
        }
      >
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
    <div className="divide-y rounded-xl border surface">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar className="size-9">
            <AvatarFallback className="text-xs font-medium" aria-hidden>
              {initials(user)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 text-sm">
            {user.name && <p className="truncate font-medium">{user.name}</p>}
            <p className="truncate text-muted-foreground">{user.email}</p>
          </div>
        </div>
        <form action={signOut}>
          <Button
            type="submit"
            variant="outline"
            className="pointer-coarse:h-11"
          >
            <LogOut aria-hidden />
            {tShell("signOut")}
          </Button>
        </form>
      </div>

      <div className="grid divide-y xl:grid-cols-2 xl:divide-x xl:divide-y-0">
        <section className="grid content-start gap-4 p-4">
          <h2 className="text-sm font-medium">{t("profile.title")}</h2>
          <ProfileForm profile={profile} />
        </section>
        <section className="flex flex-col justify-between gap-4 p-4">
          <h2 className="text-sm font-medium">{t("preferences.title")}</h2>
          <Preferences timeZone={profile.timeZone} />
          <ChangePassword />
        </section>
      </div>

      <div className="grid divide-y xl:grid-cols-2 xl:divide-x xl:divide-y-0">
        <div className="px-4 py-3">
          <SettingsRow
            icon={Sparkles}
            title={<h2>{t(user.isPro ? "plan.pro" : "plan.free")}</h2>}
            detail={t(user.isPro ? "plan.proBody" : "plan.freeBody")}
          >
            <Button asChild variant="outline" className="pointer-coarse:h-11">
              <Link href="/settings/billing">{t("plan.see")}</Link>
            </Button>
          </SettingsRow>
        </div>
        <div className="px-4 py-3">
          <DeleteAccount />
        </div>
      </div>
    </div>
  );
}
