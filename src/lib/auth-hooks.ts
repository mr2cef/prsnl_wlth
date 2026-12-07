/**
 * The user whose password an auth request changed, or null: another path, a failed
 * change (better-auth hands the hook an APIError then), or an unexpected response.
 */
export function changedPasswordUserId(path: string, returned: unknown): string | null {
  if (path !== "/change-password") return null;
  if (typeof returned !== "object" || returned === null || !("user" in returned)) return null;
  const { user } = returned;
  if (typeof user !== "object" || user === null || !("id" in user)) return null;
  return typeof user.id === "string" ? user.id : null;
}
