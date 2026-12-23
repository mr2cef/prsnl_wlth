import { APIError } from "better-auth/api";

import { badRequest, tooManyRequests } from "@/lib/api/errors";
import { apiRoute } from "@/lib/api/handler";
import { ConfirmPasswordSchema } from "@/lib/api/schemas";
import { auth } from "@/lib/auth";
import { claimLoginAttempt, clearLoginAttempts } from "@/lib/login-throttle";
import { confirmSession, isSessionConfirmed } from "@/lib/password-confirmation";

/** Whether the password was entered recently enough for routes with `confirmed: true`. */
export const GET = apiRoute({ admin: true }, async ({ sessionId }) => ({
  confirmed: isSessionConfirmed(sessionId),
}));

export const POST = apiRoute(
  { admin: true, body: ConfirmPasswordSchema },
  async ({ request, user, sessionId, body }) => {
    const key = `confirm:${user.id}`;
    if (claimLoginAttempt(key) > 0) {
      throw tooManyRequests("Too many failed attempts. Try again in 15 minutes.");
    }
    try {
      await auth.api.verifyPassword({ headers: request.headers, body });
    } catch (err) {
      throw err instanceof APIError && err.statusCode === 400 ? badRequest("Wrong password") : err;
    }
    clearLoginAttempts(key);
    confirmSession(sessionId);
  },
);
