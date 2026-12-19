import "server-only";

import { cache } from "react";

import { isAuthPreview } from "@/lib/dev-preview";
import { createClient } from "@/lib/supabase/server";
import { validTimeZone } from "@/lib/time-zones";
import { getUser, requireUser } from "@/server/auth/session";
import { serverTimeZone } from "@/server/account/clock";
import { hasProAccess } from "@/server/billing/access";
import { servePreviewData } from "@/server/preview";
import type { Database } from "@/types/database";

type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];

export type ShellUser = {
  name: string | null;
  email: string;
  isPro: boolean;
  /** null: follow the device. */
  theme: ProfileRow["theme"];
};

const PREVIEW_USER: ShellUser = {
  name: "Preview",
  email: "preview@localhost",
  isPro: false,
  theme: null,
};

/** What the app shell shows about the signed-in user. Memoized per request. */
export const getShellUser = cache(async (): Promise<ShellUser> => {
  // Dev-only UI preview without a session (see src/lib/dev-preview.ts).
  if (isAuthPreview() && !(await getUser())) return PREVIEW_USER;

  const user = await requireUser();
  const supabase = await createClient();

  const [{ data: profile }, isPro] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name, theme")
      .eq("user_id", user.id)
      .maybeSingle(),
    hasProAccess(user.id),
  ]);

  return {
    name: profile?.full_name ?? null,
    email: user.email ?? "",
    isPro,
    theme: profile?.theme ?? null,
  };
});

export type ProfileSettings = {
  fullName: string;
  targetRole: string;
  seniority: ProfileRow["seniority"];
  searchType: ProfileRow["search_type"];
  targetLocation: string;
  timeZone: string;
};

/** Screen 19: what the user can change about themself. */
export async function getProfileSettings(): Promise<ProfileSettings> {
  if (await servePreviewData()) {
    return {
      fullName: "Preview",
      targetRole: "Frontend developer",
      seniority: "junior",
      searchType: "remote",
      targetLocation: "Madrid",
      timeZone: serverTimeZone(),
    };
  }

  const user = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select(
      "full_name, target_role, seniority, search_type, target_location, timezone",
    )
    .eq("user_id", user.id)
    .maybeSingle();
  // An empty form would overwrite the real profile: show the error screen instead.
  if (error) {
    console.error("Could not read profile", user.id, error.code);
    throw new Error("Could not read profile");
  }

  return {
    fullName: data?.full_name ?? "",
    targetRole: data?.target_role ?? "",
    seniority: data?.seniority ?? null,
    searchType: data?.search_type ?? null,
    targetLocation: data?.target_location ?? "",
    timeZone: validTimeZone(data?.timezone) ?? serverTimeZone(),
  };
}
