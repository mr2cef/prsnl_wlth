import { getIP } from "@better-auth/core/utils/ip";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError, createAuthMiddleware, getSessionFromCtx } from "better-auth/api";
import { admin } from "better-auth/plugins";

import {
  allowedWithTemporaryPassword,
  changedPasswordUserId,
  isAdminEndpoint,
  signInEmail,
  signInSucceeded,
} from "@/lib/auth-hooks";
import { claimLoginAttempt, clearLoginAttempts, loginThrottleKey } from "@/lib/login-throttle";
import { MIN_PASSWORD_LENGTH } from "@/lib/password-policy";

import { prisma } from "./prisma";

type HookContext = Parameters<Parameters<typeof createAuthMiddleware>[0]>[0];

/** Throttle key of a password sign-in from a client; null for anything else. */
function signInThrottleKey(ctx: HookContext): string | null {
  const email = signInEmail(ctx.path, ctx.body);
  const source = ctx.request ?? ctx.headers;
  // Server-side calls (no request) are not throttled
  if (!email || !source) return null;
  // Same resolution as the rate limiter, including TRUSTED_PROXIES
  return loginThrottleKey(email, getIP(source, ctx.context.options));
}

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "sqlite",
  }),
  // BETTER_AUTH_URL is trusted by default; dev also runs on 127.0.0.1.
  trustedOrigins:
    process.env.NODE_ENV === "development"
      ? ["http://localhost:3000", "http://127.0.0.1:3000"]
      : [],
  emailAndPassword: {
    enabled: true,
    disableSignUp: true, // admin creates users only; no public registration
    minPasswordLength: MIN_PASSWORD_LENGTH,
  },
  user: {
    additionalFields: {
      mustChangePassword: {
        type: "boolean",
        defaultValue: false,
        input: false, // server-only field; not settable by user input
      },
    },
  },
  plugins: [
    admin({
      defaultRole: "user",
    }),
  ],
  advanced: {
    // Behind a reverse proxy: its addresses, so the per-IP rate limit takes the client from
    // X-Forwarded-For instead of trusting a header any client can set (see README)
    ipAddress: {
      trustedProxies: process.env.TRUSTED_PROXIES?.split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    },
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      // Only calls over HTTP have a request
      if (ctx.request && isAdminEndpoint(ctx.path)) throw new APIError("NOT_FOUND");

      const key = signInThrottleKey(ctx);
      if (key && claimLoginAttempt(key) > 0) {
        throw new APIError("TOO_MANY_REQUESTS", {
          message: "Too many failed sign-ins. Try again in 15 minutes.",
        });
      }

      // A temporary password only allows changing it: also no admin plugin endpoints
      if (!allowedWithTemporaryPassword(ctx.path)) {
        const session = await getSessionFromCtx(ctx);
        if (session?.user.mustChangePassword) {
          throw new APIError("FORBIDDEN", { message: "Password change required" });
        }
      }
    }),
    after: createAuthMiddleware(async (ctx) => {
      const key = signInThrottleKey(ctx);
      if (key) {
        if (signInSucceeded(ctx.context.returned)) clearLoginAttempts(key);
        return;
      }

      // A successful password change lifts the must-change flag. Done here, not by the
      // client, so the flag cannot be cleared without actually changing the password.
      const userId = changedPasswordUserId(ctx.path, ctx.context.returned);
      if (!userId) return;
      try {
        await prisma.user.updateMany({
          where: { id: userId, mustChangePassword: true },
          data: { mustChangePassword: false },
        });
      } catch (err) {
        // The password is changed already; failing the request would hide that. The
        // dialog then asks again, and the new password works as the "temporary" one.
        console.error("[auth] could not clear mustChangePassword:", err);
      }
    }),
  },
  // No cookie cache: it kept the user for days, so a cleared or newly set
  // mustChangePassword (and revoked sessions) only took effect after it expired.
  // One indexed query per request is cheap on SQLite.
});

export type Session = typeof auth.$Infer.Session;
