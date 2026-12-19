"use server";

import "server-only";

import type { User } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { fieldErrorsOf, type FormState } from "@/lib/form-state";
import { createClient } from "@/lib/supabase/server";
import {
  changePasswordSchema,
  deleteAccountSchema,
  profileSchema,
  themeSchema,
  timeZoneSchema,
} from "@/lib/validations/account";
import { authErrorKey } from "@/server/auth/errors";
import { requireUser } from "@/server/auth/session";
import { endNow, expireOpenCheckouts } from "@/server/billing/customers";
import { checkAccountDeletion } from "@/server/billing/queries";
import { servePreviewData } from "@/server/preview";
import type { Database } from "@/types/database";

type Result = { ok: true } | { ok: false; error: string };
type ProfileUpdate = Database["public"]["Tables"]["profiles"]["Update"];

async function updateProfile(userId: string, changes: ProfileUpdate) {
  const supabase = await createClient();
  // select() tells a saved row from a profile that doesn't exist.
  const { data, error } = await supabase
    .from("profiles")
    .update(changes)
    .eq("user_id", userId)
    .select("id");
  if (error || !data.length) {
    console.error("Could not save profile", userId, error?.code);
    return false;
  }
  return true;
}

/**
 * Saves the theme. The switch itself happens in the browser (next-themes);
 * this only remembers it in profiles.theme.
 */
export async function saveThemePreference(input: unknown): Promise<Result> {
  const parsed = themeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "unexpected" };
  if (await servePreviewData()) return { ok: true };

  const user = await requireUser();
  const theme = parsed.data === "system" ? null : parsed.data;
  return (await updateProfile(user.id, { theme }))
    ? { ok: true }
    : { ok: false, error: "saveFailed" };
}

/** The time zone decides what "today" is on every screen. */
export async function saveTimeZone(input: unknown): Promise<Result> {
  const parsed = timeZoneSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "unexpected" };
  if (await servePreviewData()) return { ok: true };

  const user = await requireUser();
  if (!(await updateProfile(user.id, { timezone: parsed.data }))) {
    return { ok: false, error: "saveFailed" };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

const PROFILE_FIELDS = [
  "fullName",
  "targetRole",
  "seniority",
  "searchType",
  "targetLocation",
] as const;

const read = <Name extends string>(
  formData: FormData,
  names: readonly Name[],
) =>
  Object.fromEntries(
    names.map((name) => {
      const value = formData.get(name);
      return [name, typeof value === "string" ? value : ""];
    }),
  ) as Record<Name, string>;

export async function saveProfile(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const values = read(formData, PROFILE_FIELDS);
  const parsed = profileSchema.safeParse(values);
  if (!parsed.success) {
    return {
      status: "error",
      fieldErrors: fieldErrorsOf(parsed.error),
      values,
    };
  }
  if (await servePreviewData()) return { status: "success" };

  const user = await requireUser();
  const saved = await updateProfile(user.id, {
    full_name: parsed.data.fullName,
    target_role: parsed.data.targetRole,
    seniority: parsed.data.seniority,
    search_type: parsed.data.searchType,
    target_location: parsed.data.targetLocation,
  });
  if (!saved) return { status: "error", error: "saveFailed", values };

  // The name also shows in the account menu and the dashboard.
  revalidatePath("/", "layout");
  return { status: "success" };
}

/**
 * Checks the password again before a sensitive change: an open session on a
 * shared computer is not enough. Returns the error state, or null when right.
 */
async function rejectWrongPassword(
  user: User,
  password: string,
): Promise<Extract<FormState, { status: "error" }> | null> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: user.email ?? "",
    password,
  });
  if (!error) return null;

  const key = authErrorKey(error);
  return key === "invalidCredentials"
    ? { status: "error", fieldErrors: { currentPassword: "wrongPassword" } }
    : { status: "error", error: key };
}

export async function changePassword(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = changePasswordSchema.safeParse(
    read(formData, ["currentPassword", "password", "confirmPassword"]),
  );
  if (!parsed.success) {
    return { status: "error", fieldErrors: fieldErrorsOf(parsed.error) };
  }
  if (await servePreviewData()) return { status: "success" };

  const user = await requireUser();
  const rejected = await rejectWrongPassword(user, parsed.data.currentPassword);
  if (rejected) return rejected;

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
    // Checked again by Supabase when the project requires it.
    current_password: parsed.data.currentPassword,
  });
  if (error) return { status: "error", error: authErrorKey(error) };

  // Whoever knew the old password is out of every other device.
  const { error: signOutError } = await supabase.auth.signOut({
    scope: "others",
  });
  if (signOutError) {
    console.error("Could not close sessions", user.id, signOutError.code);
  }
  return { status: "success" };
}

/**
 * Deletes the account of the session and, by cascade, all its data. The
 * database function takes no id, so it can't be pointed at anyone else.
 */
export async function deleteAccount(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const input = read(formData, ["confirmation", "currentPassword"]);
  const values = { confirmation: input.confirmation };
  const parsed = deleteAccountSchema.safeParse(input);
  if (!parsed.success) {
    return {
      status: "error",
      fieldErrors: fieldErrorsOf(parsed.error),
      values,
    };
  }

  if (!(await servePreviewData())) {
    const user = await requireUser();
    const rejected = await rejectWrongPassword(
      user,
      parsed.data.currentPassword,
    );
    if (rejected) return { ...rejected, values };

    // The database only knows what the webhook has saved: a subscription paid
    // seconds ago may not be there yet, so Stripe is asked too.
    const check = await checkAccountDeletion(user);
    if (!check || check.renewing) {
      return {
        status: "error",
        error: check ? "activeSubscription" : "deleteFailed",
        values,
      };
    }
    // A payment page left open could still start a subscription afterwards.
    try {
      await expireOpenCheckouts(check.customers);
    } catch (error) {
      console.error("Could not expire open checkouts", user.id, error);
      return { status: "error", error: "deleteFailed", values };
    }

    const supabase = await createClient();
    const { error } = await supabase.rpc("delete_own_account");
    if (error) {
      console.error("Could not delete account", user.id, error.code);
      return {
        status: "error",
        // Stripe says canceled but the webhook hasn't saved it yet.
        error:
          error.message === "active_subscription"
            ? "subscriptionSyncing"
            : "deleteFailed",
        values,
      };
    }

    // Only once the account is gone: a canceled plan still running ends now,
    // so nothing stays alive in Stripe. If this fails nothing is charged (they
    // don't renew), and the webhook ends any that shows up later.
    try {
      await endNow(check.ending);
    } catch (error) {
      console.error("Could not end the subscription", user.id, error);
    }
    // The account is gone; this only clears the cookies of this browser.
    await supabase.auth.signOut({ scope: "local" });
  }
  redirect("/login?deleted=1");
}
