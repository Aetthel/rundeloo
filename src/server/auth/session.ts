import "server-only";

import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";

import { isRecentRecovery } from "@/lib/auth-methods";
import { createClient } from "@/lib/supabase/server";

/** User validated with Supabase, or null. Memoized per request. */
export const getUser = cache(async () => {
  // Supabase checks token expiry with Date.now(), which Cache Components rejects
  // during prerendering. Wait for the real request first.
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  return error ? null : user;
});

/**
 * For pages and Server Actions. Call it inside EVERY action: an action is a
 * public POST and doesn't inherit the check of the page that renders it.
 */
export async function requireUser() {
  const user = await getUser();
  if (!user) redirect("/login");
  return user;
}

/**
 * Whether this session was opened from a recovery email, the only one that may
 * set a password without typing the current one.
 */
export async function isRecoverySession() {
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return isRecentRecovery(data?.claims.amr, new Date());
}
