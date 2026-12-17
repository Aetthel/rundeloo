/** How long the link of a recovery email lets the user set a new password. */
const RECOVERY_WINDOW_SECONDS = 60 * 60;

/**
 * True when the session comes from a recovery email opened in the last hour.
 * `amr` is the claim of the access token that lists how the user signed in.
 */
export function isRecentRecovery(amr: unknown, now: Date): boolean {
  if (!Array.isArray(amr)) return false;
  const oldest = now.getTime() / 1000 - RECOVERY_WINDOW_SECONDS;
  return amr.some(
    (entry) => entry?.method === "recovery" && entry.timestamp > oldest,
  );
}
