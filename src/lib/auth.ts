import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { admin } from "better-auth/plugins";
import { prisma } from "./prisma";

function getTrustedOrigins(): string[] {
  const isDev = process.env.NODE_ENV === "development" || !process.env.NODE_ENV;
  if (isDev) {
    return ["http://localhost:3000", "http://127.0.0.1:3000"];
  }
  const url = process.env.BETTER_AUTH_URL;
  if (!url) {
    throw new Error(
      "BETTER_AUTH_URL environment variable is required in production. Set it to your app's public URL (e.g. http://your-server-ip:3000)"
    );
  }
  return [url];
}

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "sqlite",
  }),
  trustedOrigins: getTrustedOrigins(),
  emailAndPassword: {
    enabled: true,
    disableSignUp: true, // AUTH-04: admin creates users only; no public registration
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
  session: {
    cookieCache: {
      enabled: true,
      maxAge: 60 * 60 * 24 * 7, // 7 days (AUTH-03: persist across browser refresh)
    },
  },
});

export type Session = typeof auth.$Infer.Session;
