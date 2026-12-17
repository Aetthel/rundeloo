import { redirect } from "next/navigation";

import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { isRecoverySession, requireUser } from "@/server/auth/session";

/** Reached from the recovery email through /auth/callback, which signs the user in. */
export default async function ResetPasswordPage() {
  await requireUser();
  // Any other session changes the password in Settings, with the current one.
  if (!(await isRecoverySession())) redirect("/settings");

  return (
    <div className="w-full max-w-sm md:max-w-3xl">
      <ResetPasswordForm />
    </div>
  );
}
