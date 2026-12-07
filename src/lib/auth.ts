import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import { admin } from "better-auth/plugins";

import { MIN_PASSWORD_LENGTH } from "@/lib/password-policy";

import { prisma } from "./prisma";

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "sqlite",
  }),
  trustedOrigins: ["http://localhost:3000", "http://127.0.0.1:3000"],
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
  hooks: {
    // A successful password change lifts the must-change flag. Done here, not by the
    // client, so the flag cannot be cleared without actually changing the password.
    after: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/change-password") return;
      const returned = ctx.context.returned;
      if (returned instanceof APIError || !hasUser(returned)) return;
      await prisma.user.update({
        where: { id: returned.user.id },
        data: { mustChangePassword: false },
      });
      // The session cookie caches the user for days; refresh it, or the flag stays set
      const current = ctx.context.newSession ?? ctx.context.session;
      if (current) {
        await setSessionCookie(ctx, {
          session: current.session,
          user: Object.assign({}, current.user, { mustChangePassword: false }),
        });
      }
    }),
  },
  session: {
    cookieCache: {
      enabled: true,
      maxAge: 60 * 60 * 24 * 7, // 7 days: persists across browser refresh
    },
  },
});

function hasUser(value: unknown): value is { user: { id: string } } {
  return typeof value === "object" && value !== null && "user" in value;
}

export type Session = typeof auth.$Infer.Session;
