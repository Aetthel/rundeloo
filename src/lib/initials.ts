/** Up to two letters for an avatar, from the name or, without one, the email. */
export function initials(user: { name: string | null; email: string }) {
  const source = user.name?.trim() || user.email;
  const parts = source.split(/[\s@.]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}
