/**
 * The user in an auth response, or null: a failed request (better-auth hands the
 * hook an APIError then) or an unexpected response.
 */
function returnedUserId(returned: unknown): string | null {
  if (typeof returned !== "object" || returned === null || !("user" in returned)) return null;
  const { user } = returned;
  if (typeof user !== "object" || user === null || !("id" in user)) return null;
  return typeof user.id === "string" ? user.id : null;
}

/** The user whose password an auth request changed, or null for anything else. */
export function changedPasswordUserId(path: string, returned: unknown): string | null {
  return path === "/change-password" ? returnedUserId(returned) : null;
}

/** The email of a password sign-in request, or null for other auth requests. */
export function signInEmail(path: string, body: unknown): string | null {
  if (path !== "/sign-in/email" || typeof body !== "object" || body === null) return null;
  return "email" in body && typeof body.email === "string" ? body.email : null;
}

// What the password change dialog needs; every other auth endpoint waits for a real password
const TEMPORARY_PASSWORD_PATHS = new Set([
  "/sign-in/email",
  "/sign-out",
  "/get-session",
  "/change-password",
]);

/** Whether an auth endpoint may be used while the password must still be changed. */
export function allowedWithTemporaryPassword(path: string): boolean {
  return TEMPORARY_PASSWORD_PATHS.has(path);
}

/**
 * Endpoints of better-auth's admin plugin. The app calls them on the server only: over HTTP
 * they could set an admin's password or create an admin without asking for the password.
 */
export const isAdminEndpoint = (path: string): boolean => path.startsWith("/admin/");

/** Whether a sign-in request succeeded. */
export function signInSucceeded(returned: unknown): boolean {
  return returnedUserId(returned) !== null;
}
